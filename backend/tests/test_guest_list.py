from app.auth.models import User
from app.core.security import create_access_token
from tests.conftest import make_user


def guest_list(client, headers, event_id):
    return client.get(f"/api/admin/events/{event_id}/bookings", headers=headers)


def book(client, headers, event, tickets) -> dict:
    response = client.post(f"/api/events/{event.id}/book", json={"tickets": tickets}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def headers_for(user: User) -> dict:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def test_guest_list_shows_each_confirmed_booking_oldest_first(
    client, db, user, user_headers, admin_headers, frozen_now, make_event
):
    event = make_event(seats_available=20)
    other = make_user(db, "second@example.com", is_admin=False)
    first = book(client, user_headers, event, tickets=2)
    second = book(client, headers_for(other), event, tickets=3)
    client.post(f"/api/admin/check-in/{first['ticket_code']}", headers=admin_headers)

    response = guest_list(client, admin_headers, event.id)

    assert response.status_code == 200
    assert response.json() == [
        {"id": first["id"], "holder_email": user.email, "tickets": 2,
         "booked_at": first["booked_at"], "checked_in_at": "2030-01-01T12:00:00Z"},
        {"id": second["id"], "holder_email": other.email, "tickets": 3,
         "booked_at": second["booked_at"], "checked_in_at": None},
    ]


def test_guest_list_leaves_out_cancelled_bookings_and_other_events(
    client, user_headers, admin_headers, frozen_now, make_event
):
    event, elsewhere = make_event(seats_available=20), make_event(seats_available=20)
    kept = book(client, user_headers, event, tickets=1)
    cancelled = book(client, user_headers, event, tickets=1)
    client.post(f"/api/bookings/{cancelled['id']}/cancel", headers=user_headers)
    book(client, user_headers, elsewhere, tickets=1)

    assert [b["id"] for b in guest_list(client, admin_headers, event.id).json()] == [kept["id"]]


def test_an_event_with_no_bookings_has_an_empty_guest_list(client, admin_headers, make_event):
    assert guest_list(client, admin_headers, make_event().id).json() == []


def test_guest_list_of_an_unknown_event_is_404(client, admin_headers):
    response = guest_list(client, admin_headers, 999_999)

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_only_admins_see_a_guest_list(client, user_headers, make_event):
    event = make_event()

    assert guest_list(client, user_headers, event.id).status_code == 403
    assert guest_list(client, {}, event.id).status_code == 401


def attendance(client, headers):
    return client.get("/api/admin/events/attendance", headers=headers)


def test_attendance_counts_tickets_sold_and_checked_in_per_event(
    client, db, user_headers, admin_headers, frozen_now, make_event
):
    gig, play, empty = make_event(seats_available=20), make_event(seats_available=20), make_event()
    other_headers = headers_for(make_user(db, "second@example.com", is_admin=False))
    at_the_door = book(client, user_headers, gig, tickets=2)
    book(client, other_headers, gig, tickets=3)
    cancelled = book(client, user_headers, gig, tickets=4)
    client.post(f"/api/bookings/{cancelled['id']}/cancel", headers=user_headers)
    book(client, user_headers, play, tickets=1)
    client.post(f"/api/admin/check-in/{at_the_door['ticket_code']}", headers=admin_headers)

    response = attendance(client, admin_headers)

    assert response.status_code == 200
    counts = {row["event_id"]: row for row in response.json()}
    assert counts[gig.id] == {"event_id": gig.id, "sold": 5, "checked_in": 2}
    assert counts[play.id] == {"event_id": play.id, "sold": 1, "checked_in": 0}
    assert empty.id not in counts  # no confirmed bookings: the client shows 0 sold


def test_only_admins_see_attendance(client, user_headers):
    assert attendance(client, user_headers).status_code == 403
    assert attendance(client, {}).status_code == 401
