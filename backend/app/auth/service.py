from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.security import create_access_token, hash_password, verify_password


class EmailAlreadyRegistered(Exception):
    pass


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
    verify_password(password, user.password_hash)
    return create_access_token(user.id)
