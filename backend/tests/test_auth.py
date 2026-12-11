from datetime import UTC, datetime, timedelta

import jwt
import pytest
from sqlalchemy import delete, select

from app.auth.models import User
from app.core.config import settings


def register(client, email="asha@example.com", password="s3cret-pass"):
    return client.post("/api/auth/register", json={"email": email, "password": password})


def test_register_creates_user_without_exposing_password(client):
    response = register(client)

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "asha@example.com"
    assert body["is_admin"] is False
    assert "password" not in body and "password_hash" not in body


def test_register_stores_password_hashed(client, db):
    register(client, password="s3cret-pass")

    user = db.scalar(select(User).where(User.email == "asha@example.com"))
    assert user.password_hash != "s3cret-pass"
    assert user.password_hash.startswith("$2b$")


def test_register_rejects_duplicate_email(client):
    register(client, email="asha@example.com")

    response = register(client, email="asha@example.com")

    assert response.status_code == 409
    assert response.json()["detail"] == "Email is already registered"


def test_register_rejects_invalid_email(client):
    response = register(client, email="not-an-email")

    assert response.status_code == 422


def test_register_rejects_password_shorter_than_8_characters(client):
    response = register(client, password="short")

    assert response.status_code == 422


def test_register_treats_email_case_insensitively(client):
    register(client, email="Asha@Example.com")

    response = register(client, email="asha@example.com")

    assert response.status_code == 409


def test_register_rejects_password_longer_than_bcrypt_limit(client):
    response = register(client, password="Aa1!" + "x" * 69)  # strong, but 73 bytes

    assert response.status_code == 422


def test_register_measures_password_limit_in_bytes_not_characters(client):
    response = register(client, password="Aa1!" + "é" * 36)  # 40 characters, 76 bytes in UTF-8

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("password", "missing"),
    [("12345678!", "a letter"), ("password!", "a number"), ("password1", "a special character")],
)
def test_register_rejects_password_missing_a_character_class(client, password, missing):
    response = register(client, password=password)

    assert response.status_code == 422
    assert f"Password must contain {missing}" in response.json()["detail"][0]["msg"]


def login(client, email="asha@example.com", password="s3cret-pass"):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_login_returns_bearer_token_for_valid_credentials(client):
    user_id = register(client).json()["id"]

    response = login(client)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    claims = jwt.decode(body["access_token"], settings.jwt_secret, algorithms=["HS256"])
    assert claims["sub"] == str(user_id)


def test_login_rejects_wrong_password(client):
    register(client)

    response = login(client, password="wrong-password")

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_login_rejects_unknown_email_with_same_message(client):
    response = login(client, email="nobody@example.com")

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_me_returns_current_user_for_valid_token(client):
    register(client)
    token = login(client).json()["access_token"]

    response = client.get("/api/auth/me", headers=bearer(token))

    assert response.status_code == 200
    assert response.json()["email"] == "asha@example.com"


def test_me_rejects_missing_token(client):
    assert client.get("/api/auth/me").status_code == 401


def test_me_rejects_tampered_token(client):
    forged = jwt.encode({"sub": "1"}, "an-attacker-guessed-secret-of-32-plus-bytes", algorithm="HS256")

    assert client.get("/api/auth/me", headers=bearer(forged)).status_code == 401


def test_me_rejects_expired_token(client):
    user_id = register(client).json()["id"]
    expired = jwt.encode(
        {"sub": str(user_id), "exp": datetime.now(UTC) - timedelta(minutes=1)},
        settings.jwt_secret,
        algorithm="HS256",
    )

    assert client.get("/api/auth/me", headers=bearer(expired)).status_code == 401


def test_me_rejects_token_for_deleted_user(client, db):
    register(client)
    token = login(client).json()["access_token"]
    db.execute(delete(User))
    db.commit()

    assert client.get("/api/auth/me", headers=bearer(token)).status_code == 401
