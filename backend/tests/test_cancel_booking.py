from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

from app.bookings import service
from app.bookings.models import Booking, BookingStatus
from app.core.security import create_access_token
from app.events.models import Event
from tests.conftest import NOW, TestSession, make_user


def cancel(client, headers, booking_id):
    return client.post(f"/api/bookings/{booking_id}/cancel", headers=headers)


def booked(client, headers, event, tickets=2):
    response = client.post(f"/api/events/{event.id}/book", json={"tickets": tickets}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_owner_cancels_booking_and_seats_are_returned(client, db, user_headers, frozen_now, make_event):
    event = make_event(seats_available=10)
    booking_id = booked(client, user_headers, event, tickets=2)

    response = cancel(client, user_headers, booking_id)

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"
    db.refresh(event)
    assert event.seats_available == 10


def test_only_the_owner_can_cancel(client, db, user_headers, frozen_now, make_event):
    event = make_event(seats_available=10)
    booking_id = booked(client, user_headers, event)
    intruder = make_user(db, "intruder@example.com", is_admin=False)
    intruder_headers = {"Authorization": f"Bearer {create_access_token(intruder.id)}"}

    response = cancel(client, intruder_headers, booking_id)

    assert response.status_code == 403
    assert db.get(Booking, booking_id).status == BookingStatus.confirmed


def test_cannot_cancel_after_event_has_started(client, db, user_headers, frozen_now, make_event):
    event = make_event(starts_at=frozen_now + timedelta(hours=1), seats_available=10)
    booking_id = booked(client, user_headers, event)
    event.starts_at = frozen_now  # time passes: the event is now starting
    db.commit()

    response = cancel(client, user_headers, booking_id)

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    db.refresh(event)
    assert event.seats_available == 8


def test_cannot_cancel_twice(client, db, user_headers, frozen_now, make_event):
    event = make_event(seats_available=10)
    booking_id = booked(client, user_headers, event, tickets=2)
    cancel(client, user_headers, booking_id)

    response = cancel(client, user_headers, booking_id)

    assert response.status_code == 409
    assert response.json()["detail"] == "Booking is already cancelled"
    db.refresh(event)
    assert event.seats_available == 10  # seats returned once, not twice


def test_cancel_unknown_booking_returns_404(client, user_headers, frozen_now):
    assert cancel(client, user_headers, 999).status_code == 404


def test_cancel_requires_login(client):
    assert cancel(client, {}, 1).status_code == 401


def test_concurrent_cancels_return_seats_exactly_once(user, make_event):
    event = make_event(seats_available=10)
    with TestSession() as db:
        booking = service.book(db, user, event.id, 4, NOW)
    attempts = 10
    start_together = Barrier(attempts)

    def try_to_cancel() -> bool:
        with TestSession() as db:
            start_together.wait()
            try:
                service.cancel(db, user, booking.id, NOW)
                return True
            except service.BookingAlreadyCancelled:
                return False

    with ThreadPoolExecutor(max_workers=attempts) as pool:
        results = list(pool.map(lambda _: try_to_cancel(), range(attempts)))

    assert results.count(True) == 1
    with TestSession() as db:
        assert db.get(Event, event.id).seats_available == 10


def test_cannot_cancel_a_ticket_that_has_been_checked_in(client, db, user_headers, admin_headers, frozen_now, make_event):
    event = make_event(seats_available=10)
    booking_id = booked(client, user_headers, event, tickets=2)
    code = db.get(Booking, booking_id).ticket_code
    client.post(f"/api/admin/check-in/{code}", headers=admin_headers)

    response = cancel(client, user_headers, booking_id)

    assert response.status_code == 409
    assert response.json()["detail"] == "This ticket has already been used"
    db.expire_all()
    assert db.get(Booking, booking_id).status == BookingStatus.confirmed
    assert db.get(Event, event.id).seats_available == 8


def test_my_bookings_offer_no_cancel_for_a_checked_in_ticket(client, db, user_headers, admin_headers, frozen_now, make_event):
    booking_id = booked(client, user_headers, make_event(seats_available=10))
    client.post(f"/api/admin/check-in/{db.get(Booking, booking_id).ticket_code}", headers=admin_headers)

    [mine] = client.get("/api/bookings/me", headers=user_headers).json()

    assert mine["can_cancel"] is False
    assert mine["checked_in_at"] == "2030-01-01T12:00:00Z"
