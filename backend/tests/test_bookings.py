from datetime import timedelta
from decimal import Decimal

import pytest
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


@pytest.mark.parametrize("tickets", [0, -1, 11, 2.5, "2", True, None])
def test_booking_rejects_invalid_ticket_count_and_keeps_seats(client, db, user_headers, frozen_now, make_event, tickets):
    event = make_event(seats_available=10)

    response = book(client, user_headers, event.id, tickets)

    assert response.status_code == 422
    db.refresh(event)
    assert event.seats_available == 10
    assert db.scalar(select(Booking)) is None


def test_booking_allows_up_to_10_tickets_at_a_time(client, db, user_headers, frozen_now, make_event):
    event = make_event(seats_available=50)

    assert book(client, user_headers, event.id, 10).status_code == 201

    response = book(client, user_headers, event.id, 11)

    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == "Input should be less than or equal to 10"
    db.refresh(event)
    assert event.seats_available == 40


def test_booking_more_tickets_than_available_is_rejected(client, db, user_headers, frozen_now, make_event):
    event = make_event(seats_available=3)

    response = book(client, user_headers, event.id, 4)

    assert response.status_code == 409
    assert response.json()["detail"] == "Only 3 seats available"
    db.refresh(event)
    assert event.seats_available == 3


def test_booking_sold_out_event_says_sold_out(client, db, user_headers, frozen_now, make_event):
    event = make_event(seats_available=0)

    response = book(client, user_headers, event.id, 1)

    assert response.status_code == 409
    assert response.json()["detail"] == "Sold out."
    db.refresh(event)
    assert event.seats_available == 0


def test_booking_all_remaining_seats_is_allowed(client, db, user_headers, frozen_now, make_event):
    event = make_event(seats_available=3)

    assert book(client, user_headers, event.id, 3).status_code == 201
    db.refresh(event)
    assert event.seats_available == 0


@pytest.mark.parametrize("starts_in", [timedelta(0), timedelta(hours=-1)])
def test_booking_started_or_past_event_is_rejected(client, db, user_headers, frozen_now, make_event, starts_in):
    event = make_event(starts_at=frozen_now + starts_in, seats_available=10)

    response = book(client, user_headers, event.id, 1)

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    db.refresh(event)
    assert event.seats_available == 10


def test_booking_unknown_event_returns_404(client, user_headers, frozen_now):
    assert book(client, user_headers, 999, 1).status_code == 404


def test_booking_requires_login(client, frozen_now, make_event):
    assert book(client, {}, make_event().id, 1).status_code == 401


def test_not_enough_seats_message_uses_singular_for_one_seat(client, user_headers, frozen_now, make_event):
    event = make_event(seats_available=1)

    response = book(client, user_headers, event.id, 2)

    assert response.json()["detail"] == "Only 1 seat available"


def test_each_booking_gets_its_own_ticket_code(client, user_headers, frozen_now, make_event):
    event = make_event(seats_available=10)

    first = client.post(f"/api/events/{event.id}/book", json={"tickets": 1}, headers=user_headers).json()
    second = client.post(f"/api/events/{event.id}/book", json={"tickets": 1}, headers=user_headers).json()

    assert len(first["ticket_code"]) >= 20
    assert first["ticket_code"] != second["ticket_code"]
    assert first["checked_in_at"] is None
