from decimal import Decimal
from typing import Annotated

from pydantic import AliasPath, BaseModel, ConfigDict, Field

from app.bookings.models import BookingStatus
from app.core.types import UtcDatetime
from app.events.models import Category


MAX_TICKETS_PER_BOOKING = 10


class BookingRequest(BaseModel):
    # strict: 2.5, "2" and true are rejected instead of coerced
    tickets: Annotated[int, Field(strict=True, ge=1, le=MAX_TICKETS_PER_BOOKING)]


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    tickets: int
    unit_price: Decimal
    total_price: Decimal
    booked_at: UtcDatetime
    status: BookingStatus
    ticket_code: str
    checked_in_at: UtcDatetime | None


class EventSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: Category
    starts_at: UtcDatetime


class MyBookingOut(BookingOut):
    event: EventSummary
    can_cancel: bool


class TicketCheckInOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ticket_code: str
    holder_email: str = Field(validation_alias=AliasPath("user", "email"))
    tickets: int
    status: BookingStatus
    checked_in_at: UtcDatetime | None
    event: EventSummary


class GuestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    holder_email: str = Field(validation_alias=AliasPath("user", "email"))
    tickets: int
    booked_at: UtcDatetime
    checked_in_at: UtcDatetime | None


class AttendanceOut(BaseModel):
    event_id: int
    sold: int
    checked_in: int
