from sqlalchemy.orm import Session

from app.auth.models import User
from app.core.security import hash_password


def register_user(db: Session, email: str, password: str) -> User:
    user = User(email=email, password_hash=hash_password(password))
    db.add(user)
    db.commit()
    return user
