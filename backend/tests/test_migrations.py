from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.pool import NullPool

from app.core.config import settings

BEFORE_TICKET_CODES = "e0fddf9d5335"
SCHEMA = "migration_check"  # a scratch schema, so the app's own tables are untouched


@pytest.fixture
def migrate():
    # Unpooled, so the scratch search_path never leaks into the other tests' connections.
    with create_engine(settings.test_database_url, poolclass=NullPool).connect() as conn:
        conn.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
        conn.execute(text(f"CREATE SCHEMA {SCHEMA}"))
        conn.execute(text(f"SET search_path TO {SCHEMA}"))
        conn.commit()
        config = Config(Path(__file__).parents[1] / "alembic.ini")
        config.attributes["connection"] = conn

        def to(revision):
            command.upgrade(config, revision)
            conn.commit()

        try:
            yield conn, to
        finally:
            conn.rollback()
            conn.execute(text(f"DROP SCHEMA {SCHEMA} CASCADE"))
            conn.commit()


def test_ticket_code_migration_backfills_existing_bookings(migrate):
    conn, to = migrate
    to(BEFORE_TICKET_CODES)
    conn.execute(text("INSERT INTO users (id, email, password_hash, is_admin) VALUES (1, 'a@example.com', 'x', false)"))
    conn.execute(text(
        "INSERT INTO events (id, code, name, venue, category, starts_at, price, seats_available) "
        "VALUES (1, 'E1', 'Gig', 'Hall', 'concert', now(), 100, 10)"
    ))
    for booking_id in (1, 2):
        conn.execute(text(
            "INSERT INTO bookings (id, user_id, event_id, tickets, unit_price, total_price, booked_at, status) "
            f"VALUES ({booking_id}, 1, 1, 1, 100, 100, now(), 'confirmed')"
        ))
    conn.commit()

    to("head")

    rows = conn.execute(text("SELECT ticket_code, checked_in_at FROM bookings")).all()
    codes = [code for code, _ in rows]
    assert all(code and len(code) >= 20 for code in codes)  # token_urlsafe(16) gives 22 characters
    assert len(set(codes)) == 2
    assert all(checked_in_at is None for _, checked_in_at in rows)


def test_ticket_codes_are_unique_and_required_after_migration(migrate):
    conn, to = migrate
    to("head")
    conn.execute(text("INSERT INTO users (id, email, password_hash, is_admin) VALUES (1, 'a@example.com', 'x', false)"))
    conn.execute(text(
        "INSERT INTO events (id, code, name, venue, category, starts_at, price, seats_available) "
        "VALUES (1, 'E1', 'Gig', 'Hall', 'concert', now(), 100, 10)"
    ))
    insert = ("INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, booked_at, status, ticket_code) "
              "VALUES (1, 1, 1, 100, 100, now(), 'confirmed', :code)")
    conn.execute(text(insert), {"code": "same-code"})

    with pytest.raises(IntegrityError):
        conn.execute(text(insert), {"code": "same-code"})
    conn.rollback()
    with pytest.raises(IntegrityError):
        conn.execute(text(insert), {"code": None})
