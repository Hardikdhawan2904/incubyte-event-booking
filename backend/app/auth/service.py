from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.security import create_access_token, hash_password, verify_password


class EmailAlreadyRegistered(Exception):
    def __init__(self):
        super().__init__("Email is already registered")


class InvalidCredentials(Exception):
    def __init__(self):
        super().__init__("Invalid email or password")


class WrongCurrentPassword(Exception):
    def __init__(self):
        super().__init__("Current password is incorrect")


# Checked when the email is unknown, so both failure paths cost one bcrypt call
# and response time doesn't reveal whether an email is registered.
_DUMMY_HASH = hash_password("timing-equaliser")


def register_user(db: Session, email: str, password: str) -> User:
    user = User(email=email, password_hash=hash_password(password))
    db.add(user)
    try:
        # Rely on the unique constraint instead of check-then-insert: it is race-free.
        db.commit()
    except IntegrityError as error:
        db.rollback()
        if getattr(error.orig.diag, "constraint_name", None) == "users_email_key":
            raise EmailAlreadyRegistered from error
        raise
    return user


def login(db: Session, email: str, password: str) -> str:
    user = db.scalar(select(User).where(User.email == email.lower()))
    password_ok = verify_password(password, user.password_hash if user else _DUMMY_HASH)
    if user is None or not password_ok:
        raise InvalidCredentials
    return create_access_token(user.id)


def change_password(db: Session, user: User, current_password: str, new_password: str) -> None:
    if not verify_password(current_password, user.password_hash):
        raise WrongCurrentPassword
    user.password_hash = hash_password(new_password)
    db.commit()
