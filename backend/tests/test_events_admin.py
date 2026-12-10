
EVENT = {
    "code": "COLDPLAY-MUM",
    "name": "Coldplay Live",
    "venue": "DY Patil Stadium, Mumbai",
    "category": "concert",
    "starts_at": "2030-01-18T19:30:00+05:30",
    "price": "4500.00",
    "seats_available": 100,
}


def create_event(client, headers, **overrides):
    return client.post("/api/events", json={**EVENT, **overrides}, headers=headers)


def test_admin_creates_event(client, admin_headers):
    response = create_event(client, admin_headers)

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body["id"], int)
    assert body["code"] == "COLDPLAY-MUM"
    assert body["category"] == "concert"
    assert body["price"] == "4500.00"
    assert body["seats_available"] == 100
    assert body["starts_at"] == "2030-01-18T14:00:00Z"  # stored and returned in UTC


def test_non_admin_cannot_create_event(client, user_headers):
    assert create_event(client, user_headers).status_code == 403


def test_anonymous_cannot_create_event(client):
    assert create_event(client, headers={}).status_code == 401
