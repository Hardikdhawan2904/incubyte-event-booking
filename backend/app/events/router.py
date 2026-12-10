from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.dependencies import require_admin
from app.core.db import get_db
from app.events import service
from app.events.schemas import EventIn, EventOut

router = APIRouter(prefix="/api/events", tags=["events"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=EventOut,
    dependencies=[Depends(require_admin)],
)
def create_event(body: EventIn, db: DbSession):
    try:
        return service.create_event(db, body)
    except service.DuplicateEventCode as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error))


@router.put("/{event_id}", response_model=EventOut, dependencies=[Depends(require_admin)])
def update_event(event_id: int, body: EventIn, db: DbSession):
    try:
        return service.update_event(db, event_id, body)
    except service.EventNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
    except service.DuplicateEventCode as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error))


@router.delete(
    "/{event_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_admin)]
)
def delete_event(event_id: int, db: DbSession) -> None:
    try:
        service.delete_event(db, event_id)
    except service.EventNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
