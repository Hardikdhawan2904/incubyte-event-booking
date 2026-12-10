from datetime import datetime

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.auth.models import User
from app.bookings.models import Booking
from app.events.models import Event


def book(db: Session, user: User, event_id: int, tickets: int, now: datetime) -> Booking:
    # Check and decrement in one atomic statement: concurrent bookings can't oversell.
    unit_price = db.scalar(
        update(Event)
        .where(Event.id == event_id, Event.seats_available >= tickets, Event.starts_at > now)
        .values(seats_available=Event.seats_available - tickets)
        .returning(Event.price)
    )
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
