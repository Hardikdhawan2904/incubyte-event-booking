from datetime import UTC, datetime
from decimal import Decimal

from pydantic import AwareDatetime, BaseModel, ConfigDict, field_serializer

from app.events.models import Category


class EventIn(BaseModel):
    code: str
    name: str
    venue: str
    category: Category
    starts_at: AwareDatetime
    price: Decimal
    seats_available: int


class EventOut(EventIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    starts_at: datetime

    @field_serializer("starts_at")
    def as_utc(self, starts_at: datetime) -> datetime:
        return starts_at.astimezone(UTC)
