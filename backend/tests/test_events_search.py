from datetime import timedelta
from decimal import Decimal

import pytest

from app.events.models import Category


def search(client, headers, **params):
    response = client.get("/api/events/search", params=params, headers=headers)
    assert response.status_code == 200, response.text
    return sorted(e["code"] for e in response.json())


def test_search_by_partial_name_case_insensitive(client, user_headers, frozen_now, make_event):
    make_event(code="COLDPLAY", name="Coldplay Live")
    make_event(code="TEDX", name="TEDx Pune")

    assert search(client, user_headers, name="coldPLAY") == ["COLDPLAY"]


def test_search_by_partial_venue(client, user_headers, frozen_now, make_event):
    make_event(code="MUM", venue="Wankhede Stadium, Mumbai")
    make_event(code="PUNE", venue="Balewadi, Pune")

    assert search(client, user_headers, venue="mumbai") == ["MUM"]


def test_search_by_category(client, user_headers, frozen_now, make_event):
    make_event(code="GIG", category=Category.concert)
    make_event(code="MATCH", category=Category.sports)

    assert search(client, user_headers, category="sports") == ["MATCH"]


def test_search_by_inclusive_date_range(client, user_headers, frozen_now, make_event):
    make_event(code="DAY-1", starts_at=frozen_now + timedelta(days=1))
    make_event(code="DAY-5", starts_at=frozen_now + timedelta(days=5))
    make_event(code="DAY-9", starts_at=frozen_now + timedelta(days=9))

    found = search(
        client,
        user_headers,
        date_from=(frozen_now + timedelta(days=1)).isoformat(),
        date_to=(frozen_now + timedelta(days=5)).isoformat(),
    )

    assert found == ["DAY-1", "DAY-5"]


def test_search_by_inclusive_price_range(client, user_headers, frozen_now, make_event):
    make_event(code="CHEAP", price=Decimal("99.99"))
    make_event(code="MID", price=Decimal("500.00"))
    make_event(code="PRICEY", price=Decimal("5000.00"))

    assert search(client, user_headers, min_price="100", max_price="500") == ["MID"]


def test_search_combines_filters(client, user_headers, frozen_now, make_event):
    make_event(code="MATCH", category=Category.sports, price=Decimal("300.00"))
    make_event(code="FINAL", category=Category.sports, price=Decimal("3000.00"))
    make_event(code="GIG", category=Category.concert, price=Decimal("300.00"))

    assert search(client, user_headers, category="sports", max_price="1000") == ["MATCH"]


def test_search_excludes_past_events(client, user_headers, frozen_now, make_event):
    make_event(code="OLD", name="Coldplay 2029", starts_at=frozen_now - timedelta(days=1))
    make_event(code="NEW", name="Coldplay 2030")

    assert search(client, user_headers, name="coldplay") == ["NEW"]


def test_search_treats_like_wildcards_literally(client, user_headers, frozen_now, make_event):
    make_event(code="PCT", name="100% Comedy")
    make_event(code="OTHER", name="Comedy Night")

    assert search(client, user_headers, name="%") == ["PCT"]


@pytest.mark.parametrize(
    "params",
    [
        {"min_price": "500", "max_price": "100"},
        {"date_from": "2030-02-01T00:00:00Z", "date_to": "2030-01-01T00:00:00Z"},
        {"date_from": "2030-02-01T00:00:00"},  # no timezone
        {"category": "opera"},
        {"min_price": "-1"},
    ],
)
def test_search_rejects_invalid_params(client, user_headers, frozen_now, params):
    response = client.get("/api/events/search", params=params, headers=user_headers)

    assert response.status_code == 422


def test_search_requires_login(client):
    assert client.get("/api/events/search").status_code == 401
