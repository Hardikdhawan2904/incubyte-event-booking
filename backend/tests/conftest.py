from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.auth.models import User
from app.core.clock import get_now
from app.core.config import settings
from app.core.db import Base, get_db
from app.core.security import create_access_token
from app.events.models import Category, Event
from app.main import app

test_engine = create_engine(settings.test_database_url)
TestSession = sessionmaker(bind=test_engine, expire_on_commit=False)


@pytest.fixture(scope="session", autouse=True)
def schema():
    Base.metadata.drop_all(test_engine)
    Base.metadata.create_all(test_engine)
    yield
    Base.metadata.drop_all(test_engine)


@pytest.fixture(autouse=True)
def clean_tables():
    yield
    tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
    if tables:
        with test_engine.begin() as conn:
            conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


@pytest.fixture
def db():
    with TestSession() as session:
        yield session


@pytest.fixture
def client():
    def override_get_db():
        with TestSession() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def _make_user(db, email, is_admin):
    # Insert directly with a dummy hash: auth itself is covered in test_auth.py,
    # and skipping bcrypt keeps every other test fast.
    user = User(email=email, password_hash="not-a-real-hash", is_admin=is_admin)
    db.add(user)
    db.commit()
    return user


@pytest.fixture
def user(db):
    return _make_user(db, "user@example.com", is_admin=False)


@pytest.fixture
def admin(db):
    return _make_user(db, "admin@example.com", is_admin=True)


@pytest.fixture
def user_headers(user):
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


@pytest.fixture
def admin_headers(admin):
    return {"Authorization": f"Bearer {create_access_token(admin.id)}"}


NOW = datetime(2030, 1, 1, 12, 0, tzinfo=UTC)


@pytest.fixture
def frozen_now():
    """Pin the app's clock so 'upcoming' and 'past' are deterministic."""
    app.dependency_overrides[get_now] = lambda: NOW
    return NOW


@pytest.fixture
def make_event(db):
    counter = iter(range(1, 10_000))

    def make(**fields):
        n = next(counter)
        values = {
            "code": f"EVT-{n}",
            "name": f"Event {n}",
            "venue": "Town Hall",
            "category": Category.concert,
            "starts_at": NOW + timedelta(days=n),
            "price": Decimal("100.00"),
            "seats_available": 50,
        } | fields
        event = Event(**values)
        db.add(event)
        db.commit()
        return event

    return make
