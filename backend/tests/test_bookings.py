from decimal import Decimal

from sqlalchemy import select

from app.bookings.models import Booking


def book(client, headers, event_id, tickets):
    return client.post(f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers)


def test_booking_records_tickets_price_and_decrements_seats(client, db, user, user_headers, frozen_now, make_event):
    event = make_event(price=Decimal("4500.00"), seats_available=10)

    response = book(client, user_headers, event.id, 2)

    assert response.status_code == 201
    body = response.json()
    assert body["event_id"] == event.id
    assert body["tickets"] == 2
    assert body["unit_price"] == "4500.00"
    assert body["total_price"] == "9000.00"
    assert body["status"] == "confirmed"
    assert body["booked_at"] == "2030-01-01T12:00:00Z"

    booking = db.scalar(select(Booking))
    assert booking.user_id == user.id
    db.refresh(event)
    assert event.seats_available == 8
