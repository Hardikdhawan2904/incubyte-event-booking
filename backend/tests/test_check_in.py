from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from app.bookings import service
from app.bookings.models import Booking, BookingStatus
from tests.conftest import NOW, TestSession


def lookup(client, headers, code):
    return client.get(f"/api/admin/check-in/{code}", headers=headers)


def check_in(client, headers, code):
    return client.post(f"/api/admin/check-in/{code}", headers=headers)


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


def test_admin_checks_in_a_ticket(client, db, user_headers, admin_headers, frozen_now, make_event):
    booking = booked(client, user_headers, make_event(seats_available=10))

    response = check_in(client, admin_headers, booking["ticket_code"])

    assert response.status_code == 200
    assert response.json()["checked_in_at"] == "2030-01-01T12:00:00Z"
    assert db.get(Booking, booking["id"]).checked_in_at == frozen_now


def test_second_scan_says_when_it_was_already_checked_in(client, user_headers, admin_headers, frozen_now, make_event):
    booking = booked(client, user_headers, make_event(seats_available=10))
    check_in(client, admin_headers, booking["ticket_code"])

    response = check_in(client, admin_headers, booking["ticket_code"])

    assert response.status_code == 409
    assert response.json()["detail"] == "Already checked in at 5:30 PM IST, 1 Jan 2030"


def test_a_cancelled_ticket_cannot_be_checked_in(client, db, user_headers, admin_headers, frozen_now, make_event):
    booking = booked(client, user_headers, make_event(seats_available=10))
    client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)

    response = check_in(client, admin_headers, booking["ticket_code"])

    assert response.status_code == 409
    assert response.json()["detail"] == "This ticket was cancelled"
    assert db.get(Booking, booking["id"]).checked_in_at is None


def test_checking_in_an_unknown_code_is_404(client, admin_headers, frozen_now):
    assert check_in(client, admin_headers, "no-such-code").status_code == 404


def test_only_admins_can_check_in(client, db, user_headers, frozen_now, make_event):
    booking = booked(client, user_headers, make_event(seats_available=10))

    assert check_in(client, user_headers, booking["ticket_code"]).status_code == 403
    assert db.get(Booking, booking["id"]).checked_in_at is None


def test_simultaneous_scans_check_in_exactly_once(user, make_event):
    event = make_event(seats_available=10)
    with TestSession() as db:
        code = service.book(db, user, event.id, 1, NOW).ticket_code
    scans = 10
    start_together = Barrier(scans)

    def scan() -> bool:
        with TestSession() as db:
            start_together.wait()
            try:
                service.check_in(db, code, NOW)
                return True
            except service.AlreadyCheckedIn:
                return False

    with ThreadPoolExecutor(max_workers=scans) as pool:
        results = list(pool.map(lambda _: scan(), range(scans)))

    assert results.count(True) == 1
