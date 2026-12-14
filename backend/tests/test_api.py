from datetime import datetime, timezone, timedelta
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

    # Invalid transitions must return 409 Conflict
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


def test_butler_booking_event_aliases_dedup_and_ordering():
    t1 = datetime(2026, 12, 14, 10, 0, tzinfo=timezone.utc)
    t0 = t1 - timedelta(hours=1)

    # Butler's exact payload keys: event_id, type, room, occurred_at
    res = client.post(
        "/api/rooms/events",
        json={
            "event_id": "e1",
            "type": "checkout",
            "room": "101",
            "occurred_at": t1.isoformat(),
        },
    )
    assert res.status_code == 200
    assert res.json()["status"] == "PROCESSED"

    # Duplicate event_id is ignored
    dup = client.post(
        "/api/rooms/events",
        json={
            "event_id": "e1",
            "type": "checkout",
            "room": "101",
            "occurred_at": t1.isoformat(),
        },
    )
    assert dup.status_code == 200
    assert dup.json()["status"] == "IGNORED_DUPLICATE"

    # Out-of-order older event is ignored
    stale = client.post(
        "/api/rooms/events",
        json={
            "event_id": "e0",
            "type": "checkin",
            "room": "101",
            "guest_name": "Late Guest",
            "occurred_at": t0.isoformat(),
        },
    )
    assert stale.status_code == 200
    assert stale.json()["status"] == "IGNORED_OUT_OF_ORDER"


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

    # First resolution succeeds
    res1 = client.patch(
        f"/api/requests/{created['id']}/resolve",
        json={"parsed_task": "Deliver extra towels", "create_task": True},
    )
    assert res1.status_code == 200
    assert res1.json()["review_status"] == "RESOLVED"

    # Resolving twice returns 409 instead of creating duplicate tasks
    res2 = client.patch(
        f"/api/requests/{created['id']}/resolve",
        json={"parsed_task": "Deliver extra towels", "create_task": True},
    )
    assert res2.status_code == 409