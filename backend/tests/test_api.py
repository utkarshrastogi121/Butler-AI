from unittest.mock import patch
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db
from app.schemas.housekeeping import GeminiParsedRequest
from app.services.room_service import seed_initial_rooms

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        seed_initial_rooms(db)
    finally:
        db.close()
    yield


client = TestClient(app)


def test_full_room_lifecycle_and_invalid_transition_guards():
    rooms = client.get("/api/rooms/").json()
    room_101 = next(r for r in rooms if r["room_number"] == "101")  # OCCUPIED
    room_102 = next(r for r in rooms if r["room_number"] == "102")  # DIRTY
    room_103 = next(r for r in rooms if r["room_number"] == "103")  # READY

    # Manual transitions enforce strict state machine (409 Conflict)
    assert client.post(f"/api/rooms/{room_102['id']}/checkout").status_code == 409
    assert client.post(f"/api/rooms/{room_103['id']}/checkout").status_code == 409
    assert client.post(f"/api/rooms/{room_101['id']}/checkin", json={"guest_name": "Test"}).status_code == 409

    # Valid checkout: 101 OCCUPIED -> DIRTY + creates CHECKOUT_CLEANING task
    co = client.post(f"/api/rooms/{room_101['id']}/checkout")
    assert co.status_code == 200
    assert co.json()["status"] == "DIRTY"
    task_id = co.json()["tasks"][0]["id"]

    # Assign cleaner & complete task -> 101 transitions to READY
    assert client.patch(f"/api/tasks/{task_id}/assign", json={"assigned_cleaner": "Sunita"}).status_code == 200
    assert client.patch(f"/api/tasks/{task_id}/complete").status_code == 200
    assert client.get(f"/api/rooms/{room_101['id']}").json()["status"] == "READY"

    # Re-completing or re-assigning a completed task returns 409
    assert client.patch(f"/api/tasks/{task_id}/complete").status_code == 409
    assert client.patch(f"/api/tasks/{task_id}/assign", json={"assigned_cleaner": "Ravi"}).status_code == 409


def test_butler_exact_four_event_sample():
    events = [
        {"event_id": "e1", "type": "checkout", "room": "101", "occurred_at": "2026-12-14T10:00:00Z"},
        {"event_id": "e1", "type": "checkout", "room": "101", "occurred_at": "2026-12-14T10:00:00Z"},
        {"event_id": "e2", "type": "checkin", "room": "102", "occurred_at": "2026-12-14T14:00:00Z"},
        {"event_id": "e3", "type": "checkout", "room": "102", "occurred_at": "2026-12-14T09:00:00Z"},
    ]

    r1 = client.post("/api/rooms/events", json=events[0])
    assert r1.status_code == 200
    assert r1.json()["status"] == "PROCESSED"

    r2 = client.post("/api/rooms/events", json=events[1])
    assert r2.status_code == 200
    assert r2.json()["status"] == "IGNORED_DUPLICATE"

    r3 = client.post("/api/rooms/events", json=events[2])
    assert r3.status_code == 200
    assert r3.json()["status"] == "PROCESSED"

    r4 = client.post("/api/rooms/events", json=events[3])
    assert r4.status_code == 200
    assert r4.json()["status"] == "IGNORED_OUT_OF_ORDER"

    rooms = client.get("/api/rooms/").json()
    room_101 = next(r for r in rooms if r["room_number"] == "101")
    room_102 = next(r for r in rooms if r["room_number"] == "102")

    # Ending state: 101 DIRTY with 1 open task, 102 OCCUPIED
    assert room_101["status"] == "DIRTY"
    room_101_detail = client.get(f"/api/rooms/{room_101['id']}").json()
    assert len(room_101_detail["tasks"]) == 1

    assert room_102["status"] == "OCCUPIED"

    # Completing 102's seeded old cleaning task must NOT flip an OCCUPIED room to READY
    room_102_detail = client.get(f"/api/rooms/{room_102['id']}").json()
    old_task_id = room_102_detail["tasks"][0]["id"]
    assert client.patch(f"/api/tasks/{old_task_id}/complete").status_code == 200
    assert client.get(f"/api/rooms/{room_102['id']}").json()["status"] == "OCCUPIED"


@patch("app.services.room_service.parse_guest_request")
def test_guest_request_ai_and_single_resolution_guard(mock_parse):
    mock_parse.return_value = GeminiParsedRequest(
        is_clear=False,
        reason="Ambiguous message",
    )

    created = client.post(
        "/api/requests/",
        json={"room_number": "101", "raw_message": "???"},
    ).json()
    assert created["review_status"] == "NEEDS_REVIEW"

    res1 = client.patch(
        f"/api/requests/{created['id']}/resolve",
        json={"parsed_task": "Deliver extra towels", "create_task": True},
    )
    assert res1.status_code == 200
    assert res1.json()["review_status"] == "RESOLVED"

    res2 = client.patch(
        f"/api/requests/{created['id']}/resolve",
        json={"parsed_task": "Deliver extra towels", "create_task": True},
    )
    assert res2.status_code == 409