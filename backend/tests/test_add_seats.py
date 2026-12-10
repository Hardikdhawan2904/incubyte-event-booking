import pytest


def add_seats(client, headers, event_id, seats):
    return client.post(f"/api/events/{event_id}/add-seats", json={"seats": seats}, headers=headers)


def test_admin_adds_seats_to_event(client, admin_headers, make_event):
    event = make_event(seats_available=10)

    response = add_seats(client, admin_headers, event.id, 50)

    assert response.status_code == 200
    assert response.json()["seats_available"] == 60


@pytest.mark.parametrize("seats", [0, -5, 2.5, "50", True])
def test_add_seats_rejects_non_positive_or_non_integer(client, db, admin_headers, make_event, seats):
    event = make_event(seats_available=10)

    assert add_seats(client, admin_headers, event.id, seats).status_code == 422
    db.refresh(event)
    assert event.seats_available == 10


def test_add_seats_unknown_event_returns_404(client, admin_headers):
    assert add_seats(client, admin_headers, 999, 5).status_code == 404


def test_non_admin_cannot_add_seats(client, user_headers, make_event):
    assert add_seats(client, user_headers, make_event().id, 5).status_code == 403
