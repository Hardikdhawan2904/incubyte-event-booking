from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import service
from app.auth.dependencies import CurrentUser
from app.auth.schemas import LoginRequest, RegisterRequest, TokenOut, UserOut
from app.core.db import get_db

router = APIRouter(prefix="/api/auth", tags=["auth"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=UserOut)
def register(body: RegisterRequest, db: DbSession):
    try:
        return service.register_user(db, body.email, body.password)
    except service.EmailAlreadyRegistered:
        raise HTTPException(status.HTTP_409_CONFLICT, "Email is already registered")


@router.post("/login", response_model=TokenOut)
def login(body: LoginRequest, db: DbSession):
    try:
        return TokenOut(access_token=service.login(db, body.email, body.password))
    except service.InvalidCredentials:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user
