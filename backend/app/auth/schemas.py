from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, field_validator


def check_password_strength(password: str) -> str:
    # bcrypt only uses the first 72 bytes; reject longer instead of silently truncating.
    if len(password.encode()) > 72:
        raise ValueError("Password must be at most 72 bytes")
    if not any(c.isalpha() for c in password):
        raise ValueError("Password must contain a letter")
    if not any(c.isdigit() for c in password):
        raise ValueError("Password must contain a number")
    if all(c.isalnum() for c in password):
        raise ValueError("Password must contain a special character")
    return password


StrongPassword = Annotated[str, Field(min_length=8), AfterValidator(check_password_strength)]


class RegisterRequest(BaseModel):
    email: EmailStr
    password: StrongPassword

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, email: str) -> str:
        return email.lower()


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: StrongPassword


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    is_admin: bool
