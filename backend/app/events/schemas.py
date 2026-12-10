from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    field_serializer,
    model_validator,
)

from app.events.models import Category


def _normalise_code(value: object) -> object:
    return value.strip().upper() if isinstance(value, str) else value


# Normalised before matching (pydantic checks `pattern` before its own strip/upper),
# so "coldplay-mum " and "COLDPLAY-MUM" are the same code and collide on the unique index.
EventCode = Annotated[
    str, BeforeValidator(_normalise_code), StringConstraints(pattern=r"^[A-Z0-9-]{3,20}$")
]
NonBlank = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class EventIn(BaseModel):
    code: EventCode
    name: NonBlank
    venue: NonBlank
    category: Category
    starts_at: AwareDatetime
    price: Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=2)]
    seats_available: Annotated[int, Field(ge=0)]


class EventOut(EventIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    starts_at: datetime

    @field_serializer("starts_at")
    def as_utc(self, starts_at: datetime) -> datetime:
        return starts_at.astimezone(UTC)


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
