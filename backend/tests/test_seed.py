from datetime import timedelta

import pytest
from sqlalchemy import func, select

from app.auth.models import User
from app.core.security import verify_password
from app.events.models import Category, Event
from app.events.schemas import EventIn
from app.seed import SEED_EVENTS, seed_demo_users, seed_events
from tests.conftest import NOW


def seeded(db):
    seed_events(db, NOW)
    return list(db.scalars(select(Event)))


def test_seed_creates_a_realistic_mix_of_events(db):
    events = seeded(db)

    assert 12 <= len(events) <= 20
    assert {e.category for e in events} == set(Category)
    assert len({e.price for e in events}) >= 8


def test_seed_includes_sold_out_nearly_sold_out_and_started_events(db):
    events = seeded(db)
    upcoming = [e for e in events if e.starts_at > NOW]

    assert sum(e.seats_available == 0 for e in upcoming) == 1
    assert sum(0 < e.seats_available <= 5 for e in upcoming) >= 2
    assert sum(e.starts_at <= NOW for e in events) == 1


def test_seed_includes_events_months_ahead_so_the_live_demo_stays_bookable(db):
    events = seeded(db)

    assert sum(e.starts_at > NOW + timedelta(days=90) for e in events) >= 3
    assert max(e.starts_at for e in events) > NOW + timedelta(days=180)


def test_seed_events_pass_the_same_validation_as_the_api():
    for fields in SEED_EVENTS:
        EventIn(**{**fields, "starts_at": NOW})  # raises if a seed row would be rejected by the API


def test_seed_is_idempotent(db):
    seed_events(db, NOW)
    seed_events(db, NOW)

    assert db.scalar(select(func.count()).select_from(Event)) == len(SEED_EVENTS)


DEMO = dict(admin_email="admin@demo.test", admin_password="Admin123!",
            user_email="user@demo.test", user_password="User1234!")


def test_seed_creates_a_demo_admin_and_a_demo_user_who_can_log_in(client, db):
    seed_demo_users(db, **DEMO)

    admin = client.post("/api/auth/login", json={"email": "admin@demo.test", "password": "Admin123!"})
    user = client.post("/api/auth/login", json={"email": "user@demo.test", "password": "User1234!"})
    assert admin.status_code == user.status_code == 200
    assert db.scalar(select(User).where(User.email == "admin@demo.test")).is_admin
    assert not db.scalar(select(User).where(User.email == "user@demo.test")).is_admin


def test_seeding_demo_users_twice_leaves_existing_accounts_alone(db):
    seed_demo_users(db, **DEMO)
    seed_demo_users(db, **{**DEMO, "user_password": "Changed99!"})

    assert db.scalar(select(func.count()).select_from(User)) == 2
    user = db.scalar(select(User).where(User.email == "user@demo.test"))
    assert verify_password("User1234!", user.password_hash)


def test_demo_passwords_follow_the_register_rules(db):
    with pytest.raises(ValueError):
        seed_demo_users(db, **{**DEMO, "admin_password": "admin"})
    assert db.scalar(select(User)) is None
