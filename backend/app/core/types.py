from datetime import UTC, datetime
from typing import Annotated

from pydantic import PlainSerializer

# Timestamps are always returned in UTC ("...Z"), whatever offset they came in with.
UtcDatetime = Annotated[datetime, PlainSerializer(lambda d: d.astimezone(UTC), return_type=datetime)]
