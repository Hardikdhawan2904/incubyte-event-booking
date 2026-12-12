from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=REPO_ROOT / ".env", extra="ignore")

    database_url: str
    test_database_url: str = ""
    jwt_secret: str
    jwt_expiry_minutes: int = 60
    # Demo logins created by `python -m app.seed`. Local demo only: change them anywhere public.
    demo_admin_email: str = "admin@example.com"
    demo_admin_password: str = "Admin123!"
    demo_user_email: str = "user@example.com"
    demo_user_password: str = "User1234!"


settings = Settings()
