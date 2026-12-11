from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user, require_admin
from app.core.clock import get_now
from app.core.db import get_db
from app.events import service
from app.events.schemas import AddSeatsRequest, EventIn, EventOut, EventSearch, EventUpdate

router = APIRouter(prefix="/api/events", tags=["events"])

DbSession = Annotated[Session, Depends(get_db)]
Now = Annotated[datetime, Depends(get_now)]


@router.get("", response_model=list[EventOut], dependencies=[Depends(get_current_user)])
def list_upcoming_events(db: DbSession, now: Now):
    return service.list_upcoming(db, now)


@router.get("/search", response_model=list[EventOut], dependencies=[Depends(get_current_user)])
def search_events(filters: Annotated[EventSearch, Query()], db: DbSession, now: Now):
    return service.search(db, now, filters)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=EventOut,
    dependencies=[Depends(require_admin)],
)
def create_event(body: EventIn, db: DbSession):
    return service.create_event(db, body)


@router.put("/{event_id}", response_model=EventOut, dependencies=[Depends(require_admin)])
def update_event(event_id: int, body: EventUpdate, db: DbSession):
    return service.update_event(db, event_id, body)


@router.delete(
    "/{event_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_admin)]
)
def delete_event(event_id: int, db: DbSession) -> None:
    service.delete_event(db, event_id)


@router.post("/{event_id}/add-seats", response_model=EventOut, dependencies=[Depends(require_admin)])
def add_seats(event_id: int, body: AddSeatsRequest, db: DbSession):
    return service.add_seats(db, event_id, body.seats)
