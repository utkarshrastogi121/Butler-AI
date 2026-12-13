from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.housekeeping import Room, RoomStatus
from app.schemas.housekeeping import (
    RoomOut,
    RoomDetailOut,
    RoomStatusUpdate,
    RoomCheckoutRequest,
    BookingEventIn,
)
from app.services import room_service

router = APIRouter(prefix="/api/rooms", tags=["Rooms"])


@router.get("/", response_model=list[RoomOut])
def list_rooms(
    status: Optional[RoomStatus] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Room)
    if status:
        query = query.filter(Room.status == status)
    return query.order_by(Room.room_number.asc()).all()


@router.get("/{room_id}", response_model=RoomDetailOut)
def get_room_details(room_id: int, db: Session = Depends(get_db)):
    return room_service.get_room_by_id(db, room_id)


@router.patch("/{room_id}/status", response_model=RoomOut)
def update_room_status(
    room_id: int,
    payload: RoomStatusUpdate,
    db: Session = Depends(get_db),
):
    room = room_service.get_room_by_id(db, room_id)
    room.status = payload.status
    if payload.guest_name is not None:
        room.guest_name = payload.guest_name
    elif payload.status != RoomStatus.OCCUPIED:
        room.guest_name = None

    db.commit()
    db.refresh(room)
    return room


@router.post("/{room_id}/checkout", response_model=RoomDetailOut)
def guest_checkout(
    room_id: int,
    payload: Optional[RoomCheckoutRequest] = None,
    db: Session = Depends(get_db),
):
    room = room_service.get_room_by_id(db, room_id)
    return room_service.checkout_room(db, room)


@router.post("/events", status_code=200)
def ingest_booking_event(
    event: BookingEventIn,
    db: Session = Depends(get_db),
):
    return room_service.process_booking_event(db, event)