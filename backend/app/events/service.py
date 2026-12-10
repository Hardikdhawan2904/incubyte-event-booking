from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.events.models import Event
from app.events.schemas import EventIn


class DuplicateEventCode(Exception):
    def __init__(self, code: str):
        super().__init__(f"Event code {code} already exists")


def create_event(db: Session, data: EventIn) -> Event:
    event = Event(**data.model_dump())
    db.add(event)
    try:
        db.commit()  # the unique index on code is the source of truth (race-free)
    except IntegrityError:
        db.rollback()
        raise DuplicateEventCode(data.code)
    return event
