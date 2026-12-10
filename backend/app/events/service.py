from sqlalchemy.orm import Session

from app.events.models import Event
from app.events.schemas import EventIn


def create_event(db: Session, data: EventIn) -> Event:
    event = Event(**data.model_dump())
    db.add(event)
    db.commit()
    return event
