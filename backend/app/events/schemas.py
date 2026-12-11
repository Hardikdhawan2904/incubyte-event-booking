from decimal import Decimal
from typing import Annotated

from pydantic import (
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from app.core.types import UtcDatetime
from app.events.models import Category


def _normalise_code(value: object) -> object:
    return value.strip().upper() if isinstance(value, str) else value


# Normalised before matching (pydantic checks `pattern` before its own strip/upper),
# so "coldplay-mum " and "COLDPLAY-MUM" are the same code and collide on the unique index.
EventCode = Annotated[
    str, BeforeValidator(_normalise_code), StringConstraints(pattern=r"^[A-Z0-9-]{3,20}$")
]
NonBlank = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class EventDetails(BaseModel):
    code: EventCode
    name: NonBlank
    venue: NonBlank
    category: Category
    starts_at: AwareDatetime
    price: Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=2)]


class EventIn(EventDetails):
    seats_available: Annotated[int, Field(ge=0)]


class EventUpdate(EventDetails):
    """PUT body. Seats are left out on purpose: an admin's form can be stale, and
    saving it would overwrite seats taken by bookings since it was loaded."""

    @model_validator(mode="before")
    @classmethod
    def reject_seats(cls, data: object) -> object:
        if isinstance(data, dict) and "seats_available" in data:
            raise ValueError("seats_available can't be edited here; use POST /api/events/{id}/add-seats")
        return data


class EventOut(EventIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    starts_at: UtcDatetime


class EventSearch(BaseModel):
    """Search filters; all optional, combined with AND. Ranges are inclusive."""

    name: str | None = None
    venue: str | None = None
    category: Category | None = None
    date_from: AwareDatetime | None = None
    date_to: AwareDatetime | None = None
    min_price: Annotated[Decimal, Field(ge=0)] | None = None
    max_price: Annotated[Decimal, Field(ge=0)] | None = None

    @model_validator(mode="after")
    def ranges_are_ordered(self) -> "EventSearch":
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("date_from must be on or before date_to")
        if self.min_price is not None and self.max_price is not None and self.min_price > self.max_price:
            raise ValueError("min_price must not exceed max_price")
        return self


class AddSeatsRequest(BaseModel):
    seats: Annotated[int, Field(strict=True, ge=1)]
