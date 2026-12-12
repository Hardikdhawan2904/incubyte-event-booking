from app.bookings.models import BookingStatus


def lookup(client, headers, code):
    return client.get(f"/api/admin/check-in/{code}", headers=headers)


def booked(client, headers, event, tickets=2) -> dict:
    response = client.post(f"/api/events/{event.id}/book", json={"tickets": tickets}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_admin_looks_up_a_ticket_by_its_code(client, user, user_headers, admin_headers, frozen_now, make_event):
    event = make_event(name="Gig", venue="Hall", seats_available=10)
    booking = booked(client, user_headers, event, tickets=3)

    response = lookup(client, admin_headers, booking["ticket_code"])

    assert response.status_code == 200
    body = response.json()
    assert body["ticket_code"] == booking["ticket_code"]
    assert body["holder_email"] == user.email
    assert body["tickets"] == 3
    assert body["status"] == "confirmed"
    assert body["checked_in_at"] is None
    assert body["event"]["name"] == "Gig"
    assert body["event"]["venue"] == "Hall"


def test_lookup_shows_a_cancelled_ticket_as_cancelled(client, user_headers, admin_headers, frozen_now, make_event):
    booking = booked(client, user_headers, make_event(seats_available=10))
    client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)

    assert lookup(client, admin_headers, booking["ticket_code"]).json()["status"] == BookingStatus.cancelled


def test_lookup_of_an_unknown_code_is_404(client, admin_headers):
    response = lookup(client, admin_headers, "no-such-code")

    assert response.status_code == 404
    assert response.json()["detail"] == "No ticket with that code"


def test_only_admins_can_look_up_tickets(client, user_headers, frozen_now, make_event):
    booking = booked(client, user_headers, make_event(seats_available=10))

    assert lookup(client, user_headers, booking["ticket_code"]).status_code == 403
    assert lookup(client, {}, booking["ticket_code"]).status_code == 401
