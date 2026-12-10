from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_serializer

from app.bookings.models import BookingStatus
from app.events.models import Category


class BookingRequest(BaseModel):
    # strict: 2.5, "2" and true are rejected instead of coerced
    tickets: Annotated[int, Field(strict=True, ge=1)]


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    tickets: int
    unit_price: Decimal
    total_price: Decimal
    booked_at: datetime
    status: BookingStatus

    @field_serializer("booked_at")
    def as_utc(self, booked_at: datetime) -> datetime:
        return booked_at.astimezone(UTC)


class EventSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime

    @field_serializer("starts_at")
    def as_utc(self, starts_at: datetime) -> datetime:
        return starts_at.astimezone(UTC)


class MyBookingOut(BookingOut):
    event: EventSummary
    can_cancel: bool
