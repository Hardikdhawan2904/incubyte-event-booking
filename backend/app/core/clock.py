from datetime import UTC, datetime
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")  # the app shows every time in IST


def get_now() -> datetime:
    """Current time as a FastAPI dependency, so tests can pin it via dependency_overrides."""
    return datetime.now(UTC)
