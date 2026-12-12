import pytest
from sqlalchemy import select

from app.auth.models import User
from app.core.security import verify_password
from app.create_admin import create_admin


def test_create_admin_creates_new_admin_user(db):
    user = create_admin(db, "Admin@Example.com", "admin-pass-123")

    assert user.is_admin is True
    assert user.email == "admin@example.com"
    assert verify_password("admin-pass-123", user.password_hash)


def test_create_admin_promotes_existing_user_and_keeps_password(client, db):
    client.post("/api/auth/register", json={"email": "asha@example.com", "password": "s3cret-pass"})

    user = create_admin(db, "asha@example.com", "ignored-new-pass")

    assert user.is_admin is True
    assert verify_password("s3cret-pass", user.password_hash)


@pytest.mark.parametrize("weak", ["short1!", "no-digits-here", "12345678!", "letters1234"])
def test_create_admin_rejects_weak_password_for_new_user(db, weak):
    with pytest.raises(ValueError):
        create_admin(db, "new-admin@example.com", weak)

    assert db.scalar(select(User)) is None
