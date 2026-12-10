from datetime import timedelta
from decimal import Decimal

import pytest
from sqlalchemy import event as sa_event

from app.bookings.models import Booking, BookingStatus
from tests.conftest import make_user, test_engine


@pytest.fixture
def make_booking(db):
    def make(user, event, booked_minutes_ago, status=BookingStatus.confirmed, tickets=1):
        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=tickets,
            unit_price=event.price,
            total_price=event.price * tickets,
            booked_at=event.starts_at - timedelta(days=30, minutes=booked_minutes_ago),
            status=status,
        )
        db.add(booking)
        db.commit()
        return booking

    return make


def my_bookings(client, headers):
    response = client.get("/api/bookings/me", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_my_bookings_lists_only_mine_newest_first_including_cancelled(
    client, db, user, user_headers, frozen_now, make_event, make_booking
):
    someone_else = make_user(db, "other@example.com", is_admin=False)
    gig = make_event(code="GIG")
    older = make_booking(user, gig, booked_minutes_ago=60)
    newer = make_booking(user, gig, booked_minutes_ago=5, status=BookingStatus.cancelled)
    make_booking(someone_else, gig, booked_minutes_ago=1)

    bookings = my_bookings(client, user_headers)

    assert [b["id"] for b in bookings] == [newer.id, older.id]
    assert bookings[0]["status"] == "cancelled"


def test_my_bookings_embed_event_summary(client, user, user_headers, frozen_now, make_event, make_booking):
    gig = make_event(code="GIG", name="Coldplay Live", venue="DY Patil", price=Decimal("4500.00"))
    make_booking(user, gig, booked_minutes_ago=5, tickets=2)

    [booking] = my_bookings(client, user_headers)

    assert booking["event"]["code"] == "GIG"
    assert booking["event"]["name"] == "Coldplay Live"
    assert booking["event"]["venue"] == "DY Patil"
    assert booking["event"]["starts_at"].endswith("Z")
    assert booking["total_price"] == "9000.00"


def test_can_cancel_only_confirmed_bookings_for_events_not_started(
    client, user, user_headers, frozen_now, make_event, make_booking
):
    future = make_event(code="FUTURE", starts_at=frozen_now + timedelta(days=1))
    past = make_event(code="PAST", starts_at=frozen_now - timedelta(days=1))
    make_booking(user, future, booked_minutes_ago=3)
    make_booking(user, future, booked_minutes_ago=2, status=BookingStatus.cancelled)
    make_booking(user, past, booked_minutes_ago=1)

    can_cancel = {(b["event"]["code"], b["status"]): b["can_cancel"] for b in my_bookings(client, user_headers)}

    assert can_cancel == {
        ("FUTURE", "confirmed"): True,
        ("FUTURE", "cancelled"): False,
        ("PAST", "confirmed"): False,
    }


def test_my_bookings_loads_events_without_n_plus_one_queries(
    client, user, user_headers, frozen_now, make_event, make_booking
):
    for n in range(5):
        make_booking(user, make_event(), booked_minutes_ago=n)
    statements = []
    listener = lambda *args: statements.append(args[2])  # noqa: E731
    sa_event.listen(test_engine, "before_cursor_execute", listener)
    try:
        assert len(my_bookings(client, user_headers)) == 5
    finally:
        sa_event.remove(test_engine, "before_cursor_execute", listener)

    # one query for the current user + one for bookings with their events, however many bookings
    assert len(statements) <= 2, statements


def test_my_bookings_requires_login(client):
    assert client.get("/api/bookings/me").status_code == 401
