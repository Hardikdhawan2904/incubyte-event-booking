from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, joinedload

from app.auth.models import User
from app.core.clock import IST
from app.bookings.models import Booking, BookingStatus
from app.events.models import Event
from app.events.service import get_event


class EventAlreadyStarted(Exception):
    def __init__(self):
        super().__init__("Event has already started")


class NotEnoughSeats(Exception):
    def __init__(self, available: int):
        if available == 0:
            super().__init__("Sold out.")
        else:
            super().__init__(f"Only {available} seat{'' if available == 1 else 's'} available")


class BookingNotFound(Exception):
    def __init__(self):
        super().__init__("Booking not found")


class NotYourBooking(Exception):
    def __init__(self):
        super().__init__("You can only cancel your own bookings")


class BookingAlreadyCancelled(Exception):
    def __init__(self):
        super().__init__("Booking is already cancelled")


class TicketNotFound(Exception):
    def __init__(self):
        super().__init__("No ticket with that code")


class AlreadyCheckedIn(Exception):
    def __init__(self, at: datetime):
        local = at.astimezone(IST)
        super().__init__(f"Already checked in at {local.hour % 12 or 12}:{local:%M %p} IST, {local.day} {local:%b %Y}")


class TicketAlreadyUsed(Exception):
    def __init__(self):
        super().__init__("This ticket has already been used")


class TicketCancelled(Exception):
    def __init__(self):
        super().__init__("This ticket was cancelled")


def book(db: Session, user: User, event_id: int, tickets: int, now: datetime) -> Booking:
    # Check and decrement in one atomic statement: concurrent bookings can't oversell.
    unit_price = db.scalar(
        update(Event)
        .where(Event.id == event_id, Event.seats_available >= tickets, Event.starts_at > now)
        .values(seats_available=Event.seats_available - tickets)
        .returning(Event.price)
    )
    if unit_price is None:
        _raise_booking_refusal(db, event_id, now)
    booking = Booking(
        user_id=user.id,
        event_id=event_id,
        tickets=tickets,
        unit_price=unit_price,
        total_price=unit_price * tickets,
        booked_at=now,
    )
    db.add(booking)
    db.commit()  # seat decrement and booking row commit together, or not at all
    return booking


def cancel(db: Session, user: User, booking_id: int, now: datetime) -> Booking:
    booking = db.get(Booking, booking_id)
    if booking is None:
        raise BookingNotFound
    if booking.user_id != user.id:
        raise NotYourBooking
    if booking.event.starts_at <= now:
        raise EventAlreadyStarted
    # Conditional UPDATE: if two cancels race, only one matches the confirmed row,
    # so seats are returned exactly once; a ticket checked in meanwhile doesn't match either.
    cancelled = db.execute(
        update(Booking)
        .where(Booking.id == booking_id, Booking.status == BookingStatus.confirmed, Booking.checked_in_at.is_(None))
        .values(status=BookingStatus.cancelled)
    )
    if cancelled.rowcount == 0:
        db.rollback()  # also expires booking, so the checks below see the current row
        if booking.checked_in_at is not None:
            raise TicketAlreadyUsed
        raise BookingAlreadyCancelled
    db.execute(
        update(Event)
        .where(Event.id == booking.event_id)
        .values(seats_available=Event.seats_available + booking.tickets)
    )
    db.commit()  # status change and seat return commit together
    return booking


def my_bookings(db: Session, user: User) -> list[Booking]:
    return list(
        db.scalars(
            select(Booking)
            .options(joinedload(Booking.event))  # one query, not one per booking
            .where(Booking.user_id == user.id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
    )


def find_ticket(db: Session, code: str) -> Booking:
    booking = db.scalar(
        select(Booking).options(joinedload(Booking.event), joinedload(Booking.user)).where(Booking.ticket_code == code)
    )
    if booking is None:
        raise TicketNotFound
    return booking


def check_in(db: Session, code: str, now: datetime) -> Booking:
    # Check and mark in one conditional UPDATE: two scans of the same ticket can't both pass.
    checked = db.scalar(
        update(Booking)
        .where(Booking.ticket_code == code, Booking.status == BookingStatus.confirmed, Booking.checked_in_at.is_(None))
        .values(checked_in_at=now)
        .returning(Booking.id)
    )
    if checked is None:
        db.rollback()
        booking = find_ticket(db, code)  # raises TicketNotFound; otherwise explain the refusal
        if booking.status == BookingStatus.cancelled:
            raise TicketCancelled
        raise AlreadyCheckedIn(booking.checked_in_at)
    db.commit()
    return find_ticket(db, code)


def guest_list(db: Session, event_id: int) -> list[Booking]:
    get_event(db, event_id)  # raises EventNotFound
    return list(db.scalars(
        select(Booking)
        .options(joinedload(Booking.user))
        .where(Booking.event_id == event_id, Booking.status == BookingStatus.confirmed)
        .order_by(Booking.booked_at, Booking.id)
    ))


def attendance(db: Session) -> list[dict]:
    """Tickets sold and tickets checked in per event, in one query (events with no bookings are left out)."""
    sold = func.sum(Booking.tickets)
    checked_in = func.coalesce(func.sum(Booking.tickets).filter(Booking.checked_in_at.is_not(None)), 0)
    rows = db.execute(
        select(Booking.event_id, sold, checked_in)
        .where(Booking.status == BookingStatus.confirmed)
        .group_by(Booking.event_id)
    )
    return [{"event_id": e, "sold": s, "checked_in": c} for e, s, c in rows]


def _raise_booking_refusal(db: Session, event_id: int, now: datetime) -> None:
    """The UPDATE matched nothing; read the event only to explain why."""
    event = get_event(db, event_id)  # raises EventNotFound
    if event.starts_at <= now:
        raise EventAlreadyStarted
    raise NotEnoughSeats(event.seats_available)
