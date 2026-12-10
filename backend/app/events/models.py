from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import CheckConstraint, DateTime, Enum, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class Category(StrEnum):
    # Lowercase member names: SQLAlchemy stores the member name, so it matches the API value.
    concert = "concert"
    conference = "conference"
    sports = "sports"
    theatre = "theatre"


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        # Last line of defence: even a bug in app code can never oversell.
        CheckConstraint("seats_available >= 0", name="seats_available_non_negative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    venue: Mapped[str] = mapped_column(String(200))
    category: Mapped[Category] = mapped_column(
        Enum(Category, native_enum=False, create_constraint=True, length=20)
    )
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    seats_available: Mapped[int]
