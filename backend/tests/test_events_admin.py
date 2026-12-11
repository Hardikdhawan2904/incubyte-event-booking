import pytest
from sqlalchemy import select

from app.bookings.models import Booking
from app.events.models import Event
from app.core.security import create_access_token
from tests.conftest import make_user

EVENT = {
    "code": "COLDPLAY-MUM",
    "name": "Coldplay Live",
    "venue": "DY Patil Stadium, Mumbai",
    "category": "concert",
    "starts_at": "2030-01-18T19:30:00+05:30",
    "price": "4500.00",
    "seats_available": 100,
}


def create_event(client, headers, **overrides):
    return client.post("/api/events", json={**EVENT, **overrides}, headers=headers)


def test_admin_creates_event(client, admin_headers):
    response = create_event(client, admin_headers)

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body["id"], int)
    assert body["code"] == "COLDPLAY-MUM"
    assert body["category"] == "concert"
    assert body["price"] == "4500.00"
    assert body["seats_available"] == 100
    assert body["starts_at"] == "2030-01-18T14:00:00Z"  # stored and returned in UTC


def test_non_admin_cannot_create_event(client, user_headers):
    assert create_event(client, user_headers).status_code == 403


def test_anonymous_cannot_create_event(client):
    assert create_event(client, headers={}).status_code == 401


def test_event_code_is_trimmed_and_uppercased(client, admin_headers):
    response = create_event(client, admin_headers, code="  coldplay-mum ")

    assert response.json()["code"] == "COLDPLAY-MUM"


@pytest.mark.parametrize(
    "field, value",
    [
        ("code", "AB"),  # too short
        ("code", "A" * 21),  # too long
        ("code", "BAD CODE!"),  # only A-Z, 0-9 and hyphen
        ("name", "   "),
        ("venue", ""),
        ("category", "opera"),
        ("starts_at", "2030-01-18T19:30:00"),  # no timezone: ambiguous
        ("price", "-1.00"),
        ("price", "10.005"),  # more than 2 decimal places
        ("seats_available", -1),
        ("seats_available", 2.5),
    ],
)
def test_create_event_rejects_invalid_field(client, admin_headers, field, value):
    response = create_event(client, admin_headers, **{field: value})

    assert response.status_code == 422


def test_create_event_rejects_duplicate_code_case_insensitively(client, admin_headers):
    create_event(client, admin_headers, code="COLDPLAY-MUM")

    response = create_event(client, admin_headers, code="coldplay-mum")

    assert response.status_code == 409
    assert response.json()["detail"] == "Event code COLDPLAY-MUM already exists"


def update_event(client, headers, event_id, **overrides):
    details = {k: v for k, v in EVENT.items() if k != "seats_available"}  # PUT doesn't take seats
    return client.put(f"/api/events/{event_id}", json={**details, **overrides}, headers=headers)


def test_admin_updates_event(client, admin_headers):
    event_id = create_event(client, admin_headers).json()["id"]

    response = update_event(client, admin_headers, event_id, name="Coldplay: Encore", price="5000.50")

    assert response.status_code == 200
    assert response.json()["name"] == "Coldplay: Encore"
    assert response.json()["price"] == "5000.50"


def test_update_can_keep_the_events_own_code(client, admin_headers):
    event_id = create_event(client, admin_headers).json()["id"]

    assert update_event(client, admin_headers, event_id, code="COLDPLAY-MUM").status_code == 200


def test_update_rejects_code_used_by_another_event(client, admin_headers):
    create_event(client, admin_headers, code="TAKEN")
    event_id = create_event(client, admin_headers, code="MINE").json()["id"]

    response = update_event(client, admin_headers, event_id, code="taken")

    assert response.status_code == 409
    assert response.json()["detail"] == "Event code TAKEN already exists"


def test_update_unknown_event_returns_404(client, admin_headers):
    assert update_event(client, admin_headers, 999).status_code == 404


def test_update_rejects_seats_available(client, admin_headers, db):
    event_id = create_event(client, admin_headers).json()["id"]

    response = update_event(client, admin_headers, event_id, seats_available=5)

    assert response.status_code == 422
    assert db.get(Event, event_id).seats_available == 100


def test_non_admin_cannot_update_event(client, admin_headers, user_headers):
    event_id = create_event(client, admin_headers).json()["id"]

    assert update_event(client, user_headers, event_id).status_code == 403


def test_admin_deletes_event(client, admin_headers, db):
    event_id = create_event(client, admin_headers).json()["id"]

    response = client.delete(f"/api/events/{event_id}", headers=admin_headers)

    assert response.status_code == 204
    assert db.get(Event, event_id) is None


def test_delete_unknown_event_returns_404(client, admin_headers):
    assert client.delete("/api/events/999", headers=admin_headers).status_code == 404


def test_non_admin_cannot_delete_event(client, admin_headers, user_headers):
    event_id = create_event(client, admin_headers).json()["id"]

    assert client.delete(f"/api/events/{event_id}", headers=user_headers).status_code == 403


def test_cannot_delete_event_with_confirmed_bookings(client, db, admin_headers, user_headers, frozen_now, make_event):
    event = make_event(seats_available=10)
    client.post(f"/api/events/{event.id}/book", json={"tickets": 1}, headers=user_headers)

    response = client.delete(f"/api/events/{event.id}", headers=admin_headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Can't delete: 1 person holds tickets for this event."
    assert db.get(Event, event.id) is not None


def test_blocked_delete_counts_people_not_bookings(client, db, admin_headers, user_headers, frozen_now, make_event):
    event = make_event(seats_available=10)
    other = make_user(db, "ravi@example.com", is_admin=False)
    other_headers = {"Authorization": f"Bearer {create_access_token(other.id)}"}
    for headers in (user_headers, user_headers, other_headers):  # 3 bookings, 2 people
        client.post(f"/api/events/{event.id}/book", json={"tickets": 1}, headers=headers)

    response = client.delete(f"/api/events/{event.id}", headers=admin_headers)

    assert response.json()["detail"] == "Can't delete: 2 people hold tickets for this event."


def test_can_delete_event_whose_bookings_are_all_cancelled(client, db, admin_headers, user_headers, frozen_now, make_event):
    event = make_event(seats_available=10)
    booking_id = client.post(f"/api/events/{event.id}/book", json={"tickets": 1}, headers=user_headers).json()["id"]
    client.post(f"/api/bookings/{booking_id}/cancel", headers=user_headers)

    assert client.delete(f"/api/events/{event.id}", headers=admin_headers).status_code == 204
    assert db.scalar(select(Booking)) is None  # cancelled bookings go with the event
