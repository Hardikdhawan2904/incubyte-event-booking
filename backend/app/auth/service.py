from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.security import hash_password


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
