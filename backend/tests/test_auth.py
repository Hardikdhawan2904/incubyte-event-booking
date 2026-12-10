import jwt
from sqlalchemy import select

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
    response = register(client, password="x" * 73)

    assert response.status_code == 422


def test_register_measures_password_limit_in_bytes_not_characters(client):
    response = register(client, password="é" * 40)  # 40 characters, 80 bytes in UTF-8

    assert response.status_code == 422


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
