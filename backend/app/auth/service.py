from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.security import create_access_token, hash_password, verify_password


class EmailAlreadyRegistered(Exception):
    pass


class InvalidCredentials(Exception):
    pass


# Checked when the email is unknown, so both failure paths cost one bcrypt call
# and response time doesn't reveal whether an email is registered.
_DUMMY_HASH = hash_password("timing-equaliser")


def register_user(db: Session, email: str, password: str) -> User:
    user = User(email=email, password_hash=hash_password(password))
    db.add(user)
    try:
        # Rely on the unique constraint instead of check-then-insert: it is race-free.
        db.commit()
    except IntegrityError:
        db.rollback()
        raise EmailAlreadyRegistered
    return user


def login(db: Session, email: str, password: str) -> str:
    user = db.scalar(select(User).where(User.email == email.lower()))
    password_ok = verify_password(password, user.password_hash if user else _DUMMY_HASH)
    if user is None or not password_ok:
        raise InvalidCredentials
    return create_access_token(user.id)
