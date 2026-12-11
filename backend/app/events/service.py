from datetime import datetime

from sqlalchemy import distinct, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.bookings.models import Booking, BookingStatus
from app.events.models import Event
from app.events.schemas import EventIn, EventSearch, EventUpdate


class DuplicateEventCode(Exception):
    def __init__(self, code: str):
        super().__init__(f"Event code {code} already exists")


class EventNotFound(Exception):
    def __init__(self):
        super().__init__("Event not found")


class EventHasBookings(Exception):
    def __init__(self, people: int):
        holds = "1 person holds" if people == 1 else f"{people} people hold"
        super().__init__(f"Can't delete: {holds} tickets for this event.")


def create_event(db: Session, data: EventIn) -> Event:
    event = Event(**data.model_dump())
    db.add(event)
    _commit_unique_code(db, data.code)
    return event


def update_event(db: Session, event_id: int, data: EventUpdate) -> Event:
    event = get_event(db, event_id)
    for field, value in data.model_dump().items():
        setattr(event, field, value)
    _commit_unique_code(db, data.code)
    return event


def get_event(db: Session, event_id: int) -> Event:
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFound
    return event


def delete_event(db: Session, event_id: int) -> None:
    # Lock the event row first: a booking must UPDATE this row, so none can slip in
    # between the check and the delete (the FK cascade would silently remove it).
    event = db.get(Event, event_id, with_for_update=True)
    if event is None:
        raise EventNotFound
    people = db.scalar(
        select(func.count(distinct(Booking.user_id))).where(
            Booking.event_id == event_id, Booking.status == BookingStatus.confirmed
        )
    )
    if people:
        db.rollback()
        raise EventHasBookings(people)
    db.delete(event)
    db.commit()


def add_seats(db: Session, event_id: int, seats: int) -> Event:
    # Increment in SQL, not Python, so a booking committed meanwhile isn't overwritten.
    updated = db.execute(
        update(Event).where(Event.id == event_id).values(seats_available=Event.seats_available + seats)
    )
    if updated.rowcount == 0:
        raise EventNotFound
    db.commit()
    return get_event(db, event_id)


def list_upcoming(db: Session, now: datetime) -> list[Event]:
    return search(db, now, EventSearch())


def search(db: Session, now: datetime, filters: EventSearch) -> list[Event]:
    query = select(Event).where(Event.starts_at > now).order_by(Event.starts_at)
    if filters.name:
        # autoescape: a user typing "%" or "_" searches for that character, not a wildcard
        query = query.where(Event.name.icontains(filters.name, autoescape=True))
    if filters.venue:
        query = query.where(Event.venue.icontains(filters.venue, autoescape=True))
    if filters.category:
        query = query.where(Event.category == filters.category)
    if filters.date_from:
        query = query.where(Event.starts_at >= filters.date_from)
    if filters.date_to:
        query = query.where(Event.starts_at <= filters.date_to)
    if filters.min_price is not None:
        query = query.where(Event.price >= filters.min_price)
    if filters.max_price is not None:
        query = query.where(Event.price <= filters.max_price)
    return list(db.scalars(query))


def _commit_unique_code(db: Session, code: str) -> None:
    """Commit, turning a clash on the unique code index into DuplicateEventCode.

    The index, not a SELECT beforehand, is the source of truth: two admins saving the
    same code at once can't both pass. Any other integrity error is re-raised untouched.
    """
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if getattr(error.orig.diag, "constraint_name", None) == "events_code_key":
            raise DuplicateEventCode(code) from error
        raise
