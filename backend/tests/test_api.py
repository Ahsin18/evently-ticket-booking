from datetime import datetime, timedelta
import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.main import app
from app.database import Base, get_db
from seed_admin import seed_admin


@pytest.fixture
def client(tmp_path):
    db_path = tmp_path / "test_evently.db"
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    def override_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as test_client:
        test_client.session_factory = TestingSession
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    


def register(client, role_first=False):
    email = f"{uuid.uuid4().hex}@example.com"
    response = client.post("/api/auth/register", json={"email": email, "password": "password-123"})
    assert response.status_code == 201, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}, email


def register_admin(client):
    email = f"admin-{uuid.uuid4().hex}@example.com"
    seed_admin(email=email, password="password-123", session_factory=client.session_factory)
    response = client.post("/api/auth/login", json={"email": email, "password": "password-123"})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}, email


def make_event(client, admin_headers, **changes):
    payload = {
        "code": f"EV-{uuid.uuid4().hex[:8]}", "name": "Sample Concert", "venue": "City Hall",
        "category": "concert", "starts_at": (datetime.utcnow() + timedelta(days=10)).isoformat(),
        "price": 125.5, "seats_available": 5,
    }
    payload.update(changes)
    response = client.post("/api/events", json=payload, headers=admin_headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_auth_protection_and_roles(client):
    assert client.get("/api/events").status_code == 401
    admin_headers, email = register_admin(client)
    assert client.get("/api/auth/me", headers=admin_headers).json()["role"] == "admin"
    user_headers, _ = register(client)
    assert client.get("/api/auth/me", headers=user_headers).json()["role"] == "user"
    assert client.post("/api/events", json={}, headers=user_headers).status_code == 403
    login = client.post("/api/auth/login", json={"email": email, "password": "password-123"})
    assert login.status_code == 200
    assert client.post("/api/auth/login", json={"email": email, "password": "wrong-password"}).status_code == 401


def test_event_crud_duplicate_and_search(client):
    admin, _ = register_admin(client)
    event = make_event(client, admin)
    duplicate = client.post("/api/events", json={
        "code": event["code"], "name": "Duplicate", "venue": "Elsewhere", "category": "concert",
        "starts_at": (datetime.utcnow() + timedelta(days=5)).isoformat(), "price": 10, "seats_available": 2,
    }, headers=admin)
    assert duplicate.status_code == 409
    assert len(client.get("/api/events/search?q=Sample", headers=admin).json()) == 1
    updated = client.put(f"/api/events/{event['id']}", json={"name": "Updated Show"}, headers=admin)
    assert updated.status_code == 200 and updated.json()["name"] == "Updated Show"
    assert client.post(f"/api/events/{event['id']}/add-seats", json={"seats": 3}, headers=admin).json()["seats_available"] == 8
    assert client.delete(f"/api/events/{event['id']}", headers=admin).status_code == 200
    assert client.delete(f"/api/events/{event['id']}", headers=admin).status_code == 404


def test_booking_validation_cancel_and_seat_restore(client):
    admin, _ = register_admin(client)
    user, _ = register(client)
    other_user, _ = register(client)
    event = make_event(client, admin)
    event_id = event["id"]
    assert client.post(f"/api/events/{event_id}/book", json={"tickets": 0}, headers=user).status_code == 422
    assert client.post(f"/api/events/{event_id}/book", json={"tickets": 6}, headers=user).status_code == 400
    assert client.get("/api/events", headers=admin).json()[0]["seats_available"] == 5
    booked = client.post(f"/api/events/{event_id}/book", json={"tickets": 2}, headers=user)
    assert booked.status_code == 201
    booking = booked.json()
    assert booking["total_price"] == 251.0
    assert client.get("/api/events", headers=admin).json()[0]["seats_available"] == 3
    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=other_user).status_code == 403
    cancelled = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user)
    assert cancelled.status_code == 200 and cancelled.json()["status"] == "cancelled"
    assert client.get("/api/events", headers=admin).json()[0]["seats_available"] == 5
    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=user).status_code == 400
    mine = client.get("/api/bookings/me", headers=user).json()
    assert len(mine) == 1 and mine[0]["status"] == "cancelled"


def test_cannot_book_past_event(client):
    admin, _ = register_admin(client)
    user, _ = register(client)
    event = make_event(client, admin, starts_at=(datetime.utcnow() - timedelta(days=1)).isoformat())
    assert client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user).status_code == 400


def test_duplicate_booking_blocked_until_cancelled(client):
    admin, _ = register_admin(client)
    user, _ = register(client)
    event = make_event(client, admin, code="DUP101", seats_available=10)

    first = client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=user)
    assert first.status_code == 201

    second = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user)
    assert second.status_code == 409

    booking_id = first.json()["id"]
    cancel_res = client.post(f"/api/bookings/{booking_id}/cancel", headers=user)
    assert cancel_res.status_code == 200

    rebook = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user)
    assert rebook.status_code == 201


def test_last_seat_awarded_once_across_users(client):
    admin, _ = register_admin(client)
    user_one, _ = register(client)
    user_two, _ = register(client)
    event = make_event(client, admin, code="RACE101", seats_available=1)

    res_one = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user_one)
    res_two = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user_two)

    assert res_one.status_code == 201
    assert res_two.status_code == 400


def test_first_registered_user_is_not_admin_and_seed_admin_works(client):
    first_headers, _ = register(client)
    me_res = client.get("/api/auth/me", headers=first_headers)
    assert me_res.status_code == 200
    assert me_res.json()["role"] == "user"

    seed_admin(
        email="admin123@gmail.com",
        password="admin 123",
        session_factory=client.session_factory,
    )
    login_res = client.post("/api/auth/login", json={"email": "admin123@gmail.com", "password": "admin 123"})
    assert login_res.status_code == 200
    admin_headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=admin_headers).json()["role"] == "admin"


def test_cannot_delete_event_with_existing_bookings(client):
    admin, _ = register_admin(client)
    user, _ = register(client)
    event = make_event(client, admin, code="DEL409", seats_available=5)

    book_res = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user)
    assert book_res.status_code == 201

    del_res = client.delete(f"/api/events/{event['id']}", headers=admin)
    assert del_res.status_code == 409


