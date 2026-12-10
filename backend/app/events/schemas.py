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
