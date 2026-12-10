from datetime import timedelta


def test_list_returns_only_upcoming_events_soonest_first(client, user_headers, frozen_now, make_event):
    make_event(code="PAST", starts_at=frozen_now - timedelta(days=1))
    make_event(code="STARTING-NOW", starts_at=frozen_now)  # already started: not upcoming
    make_event(code="LATER", starts_at=frozen_now + timedelta(days=30))
    make_event(code="SOON", starts_at=frozen_now + timedelta(hours=1))

    response = client.get("/api/events", headers=user_headers)

    assert response.status_code == 200
    assert [e["code"] for e in response.json()] == ["SOON", "LATER"]


def test_list_requires_login(client):
    assert client.get("/api/events").status_code == 401
