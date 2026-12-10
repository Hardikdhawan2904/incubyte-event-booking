import pytest
from sqlalchemy.exc import IntegrityError


def test_database_refuses_negative_seats_even_if_app_code_has_a_bug(db, make_event):
    event = make_event(seats_available=1)

    event.seats_available = -1
    with pytest.raises(IntegrityError, match="seats_available_non_negative"):
        db.commit()
