import pytest

from app.core.config import Settings


@pytest.mark.parametrize("given", ["postgres://u:p@host:5432/db", "postgresql://u:p@host:5432/db"])
def test_plain_postgres_urls_use_the_psycopg_driver(given):
    # Hosts like Render hand out postgres:// URLs; SQLAlchemy would then look for psycopg2.
    settings = Settings(database_url=given, jwt_secret="x")

    assert settings.database_url == "postgresql+psycopg://u:p@host:5432/db"


def test_a_url_that_names_its_driver_is_left_alone():
    url = "postgresql+psycopg://u:p@host:5432/db"

    assert Settings(database_url=url, jwt_secret="x").database_url == url
