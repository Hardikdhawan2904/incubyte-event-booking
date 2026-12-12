"""Create an admin, or promote an existing user: python -m app.create_admin <email>

Admins can't be created through the API, so nobody can make themselves admin.
"""

import sys
from getpass import getpass

from pydantic import TypeAdapter
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.schemas import StrongPassword
from app.core.db import SessionLocal
from app.core.security import hash_password


def create_admin(db: Session, email: str, password: str) -> User:
    email = email.lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        TypeAdapter(StrongPassword).validate_python(password)  # same rules as register
        user = User(email=email, password_hash=hash_password(password))
        db.add(user)
    user.is_admin = True  # an existing user keeps their password
    db.commit()
    return user


if __name__ == "__main__":  # pragma: no cover
    if len(sys.argv) != 2:
        sys.exit("usage: python -m app.create_admin <email>")
    with SessionLocal() as session:
        try:
            admin = create_admin(session, sys.argv[1], getpass("Password (used only if the user is new): "))
        except ValueError as error:
            sys.exit(str(error))
        print(f"{admin.email} is now an admin")
