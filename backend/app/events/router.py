from typing import Annotated

from fastapi import APIRouter, Depends, status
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
    return service.create_event(db, body)
