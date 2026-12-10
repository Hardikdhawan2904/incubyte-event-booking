"""Load demo events: python -m app.seed

Dates are relative to now, so the demo always has upcoming events whenever it's run.
Safe to run twice: events whose code already exists are skipped.
"""

from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.events.models import Event

IST = ZoneInfo("Asia/Kolkata")
STARTED = "started"  # schedule marker: began an hour ago, so it shows as not bookable

# (days from today, local start time in IST) or STARTED
SEED_EVENTS = [
    dict(code="KUHAD-DEL", name="Prateek Kuhad: Silhouettes Tour", venue="JLN Indoor Stadium, Delhi",
         category="concert", price=Decimal("2499.00"), seats_available=340, schedule=(9, "19:30")),
    dict(code="PYCON-IN-26", name="PyCon India 2026", venue="NIMHANS Convention Centre, Bengaluru",
         category="conference", price=Decimal("1800.00"), seats_available=3, schedule=(21, "09:30")),
    dict(code="MI-CSK", name="Mumbai Indians vs CSK", venue="Wankhede Stadium, Mumbai",
         category="sports", price=Decimal("1200.00"), seats_available=0, schedule=(5, "19:30")),
    dict(code="GHASHIRAM", name="Ghashiram Kotwal", venue="Prithvi Theatre, Mumbai",
         category="theatre", price=Decimal("600.00"), seats_available=46, schedule=(3, "20:00")),
    dict(code="ANUV-PUNE", name="Anuv Jain: Dastakhat Tour", venue="Amanora Park Town, Pune",
         category="concert", price=Decimal("1999.00"), seats_available=2, schedule=(12, "20:00")),
    dict(code="REACT-IN-26", name="React India 2026", venue="Bambolim Convention Centre, Goa",
         category="conference", price=Decimal("3200.00"), seats_available=180, schedule=(34, "10:00")),
    dict(code="KBFC-BFC", name="Kerala Blasters vs Bengaluru FC", venue="JLN Stadium, Kochi",
         category="sports", price=Decimal("450.00"), seats_available=812, schedule=(7, "19:30")),
    dict(code="EK-RUKA", name="Ek Ruka Hua Faisla", venue="Ranga Shankara, Bengaluru",
         category="theatre", price=Decimal("400.00"), seats_available=28, schedule=STARTED),
    dict(code="PKL-PUN-MUM", name="Pro Kabaddi: Puneri Paltan vs U Mumba", venue="Balewadi Sports Complex, Pune",
         category="sports", price=Decimal("350.00"), seats_available=150, schedule=(2, "20:00")),
    dict(code="LOLLA-IN", name="Lollapalooza India", venue="Mahalaxmi Racecourse, Mumbai",
         category="concert", price=Decimal("6500.00"), seats_available=1200, schedule=(58, "14:00")),
    dict(code="PRODUCT-CONF", name="Product Conclave Bengaluru", venue="BIEC, Bengaluru",
         category="conference", price=Decimal("3500.00"), seats_available=220, schedule=(40, "09:00")),
    dict(code="TUMHARI-AMRITA", name="Tumhari Amrita", venue="NCPA Experimental Theatre, Mumbai",
         category="theatre", price=Decimal("800.00"), seats_available=64, schedule=(15, "19:00")),
    dict(code="HORNBILL-26", name="Hornbill Music Festival", venue="Naga Heritage Village, Kisama",
         category="concert", price=Decimal("999.00"), seats_available=500, schedule=(18, "17:00")),
    dict(code="IND-AUS-T20", name="India vs Australia, 3rd T20I", venue="Eden Gardens, Kolkata",
         category="sports", price=Decimal("2200.00"), seats_available=4, schedule=(26, "19:00")),
]


def _starts_at(schedule, now: datetime) -> datetime:
    if schedule == STARTED:
        an_hour_ago = now - timedelta(hours=1)
        # Real shows start on the hour or half hour, not at 03:23.
        return an_hour_ago.replace(minute=an_hour_ago.minute // 30 * 30, second=0, microsecond=0)
    days, at = schedule
    local_day = now.astimezone(IST).date() + timedelta(days=days)
    return datetime.combine(local_day, time.fromisoformat(at), tzinfo=IST)


def seed_events(db: Session, now: datetime) -> int:
    existing = set(db.scalars(select(Event.code)))
    new = [
        Event(**{k: v for k, v in row.items() if k != "schedule"}, starts_at=_starts_at(row["schedule"], now))
        for row in SEED_EVENTS
        if row["code"] not in existing
    ]
    db.add_all(new)
    db.commit()
    return len(new)


if __name__ == "__main__":  # pragma: no cover
    from app.core.clock import get_now
    from app.core.db import SessionLocal

    with SessionLocal() as session:
        added = seed_events(session, get_now())
        print(f"Added {added} event{'' if added == 1 else 's'}")
