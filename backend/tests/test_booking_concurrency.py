from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from sqlalchemy import func, select

from app.bookings import service
from app.bookings.models import Booking
from tests.conftest import NOW, TestSession

BUYERS = 20
SEATS = 5


def test_concurrent_bookings_never_oversell(user, make_event):
    event = make_event(seats_available=SEATS)
    start_together = Barrier(BUYERS)

    def try_to_book_one_seat() -> bool:
        with TestSession() as db:  # each buyer has its own connection, like separate requests
            start_together.wait()
            try:
                service.book(db, user, event.id, 1, NOW)
                return True
            except service.NotEnoughSeats:
                return False

    with ThreadPoolExecutor(max_workers=BUYERS) as pool:
        results = list(pool.map(lambda _: try_to_book_one_seat(), range(BUYERS)))

    with TestSession() as db:
        assert results.count(True) == SEATS
        assert db.scalar(select(func.sum(Booking.tickets))) == SEATS
        assert db.get(type(event), event.id).seats_available == 0
