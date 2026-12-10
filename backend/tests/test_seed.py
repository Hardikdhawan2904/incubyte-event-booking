from sqlalchemy import func, select

from app.events.models import Category, Event
from app.events.schemas import EventIn
from app.seed import SEED_EVENTS, seed_events
from tests.conftest import NOW


def seeded(db):
    seed_events(db, NOW)
    return list(db.scalars(select(Event)))


def test_seed_creates_a_realistic_mix_of_events(db):
    events = seeded(db)

    assert 12 <= len(events) <= 15
    assert {e.category for e in events} == set(Category)
    assert len({e.price for e in events}) >= 8


def test_seed_includes_sold_out_nearly_sold_out_and_started_events(db):
    events = seeded(db)
    upcoming = [e for e in events if e.starts_at > NOW]

    assert sum(e.seats_available == 0 for e in upcoming) == 1
    assert sum(0 < e.seats_available <= 5 for e in upcoming) >= 2
    assert sum(e.starts_at <= NOW for e in events) == 1


def test_seed_events_pass_the_same_validation_as_the_api():
    for fields in SEED_EVENTS:
        EventIn(**{**fields, "starts_at": NOW})  # raises if a seed row would be rejected by the API


def test_seed_is_idempotent(db):
    seed_events(db, NOW)
    seed_events(db, NOW)

    assert db.scalar(select(func.count()).select_from(Event)) == len(SEED_EVENTS)
