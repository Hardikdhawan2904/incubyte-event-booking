from datetime import UTC, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, field_serializer

from app.bookings.models import BookingStatus


class BookingRequest(BaseModel):
    tickets: int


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
