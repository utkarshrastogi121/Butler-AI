from datetime import datetime, timezone
from typing import Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.housekeeping import (
    Room,
    RoomStatus,
    CleaningTask,
    TaskType,
    TaskStatus,
    GuestRequest,
    RequestReviewStatus,
    BookingEventLog,
)
from app.schemas.housekeeping import (
    BookingEventIn,
    GuestRequestCreate,
    GuestRequestResolve,
)
from app.services.gemini_service import parse_guest_request


SAMPLE_ROOMS = [
    {"room_number": "101", "room_type": "Standard", "status": RoomStatus.OCCUPIED, "guest_name": "Aarav Sharma"},
    {"room_number": "102", "room_type": "Standard", "status": RoomStatus.DIRTY, "guest_name": None},
    {"room_number": "103", "room_type": "Deluxe", "status": RoomStatus.READY, "guest_name": None},
    {"room_number": "104", "room_type": "Standard", "status": RoomStatus.OCCUPIED, "guest_name": "Priya Nair"},
    {"room_number": "105", "room_type": "Deluxe", "status": RoomStatus.READY, "guest_name": None},
    {"room_number": "106", "room_type": "Deluxe", "status": RoomStatus.DIRTY, "guest_name": None},
    {"room_number": "107", "room_type": "Standard", "status": RoomStatus.OCCUPIED, "guest_name": "Rohan Verma"},
    {"room_number": "108", "room_type": "Suite", "status": RoomStatus.READY, "guest_name": None},
    {"room_number": "109", "room_type": "Deluxe", "status": RoomStatus.READY, "guest_name": None},
    {"room_number": "110", "room_type": "Suite", "status": RoomStatus.OCCUPIED, "guest_name": "Meera Kapoor"},
]


def seed_initial_rooms(db: Session) -> None:
    if db.query(Room).count() > 0:
        return

    for item in SAMPLE_ROOMS:
        room = Room(**item)
        db.add(room)
        db.flush()

        if room.status == RoomStatus.DIRTY:
            db.add(
                CleaningTask(
                    room_id=room.id,
                    task_type=TaskType.CHECKOUT_CLEANING,
                    description=f"Full checkout cleaning for Room {room.room_number}",
                    status=TaskStatus.PENDING,
                )
            )

    db.commit()


def get_room_by_id(db: Session, room_id: int) -> Room:
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail=f"Room with id {room_id} not found")
    return room


def get_room_by_number(db: Session, room_number: str) -> Room:
    room = db.query(Room).filter(Room.room_number == room_number.strip()).first()
    if not room:
        raise HTTPException(status_code=404, detail=f"Room {room_number} not found")
    return room


def checkout_room(
    db: Session,
    room: Room,
    event_timestamp: Optional[datetime] = None,
    from_booking_event: bool = False,
) -> Room:
    if not from_booking_event and room.status != RoomStatus.OCCUPIED:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot check out Room {room.room_number}: current status is {room.status.value} (must be OCCUPIED).",
        )

    was_dirty = room.status == RoomStatus.DIRTY
    room.status = RoomStatus.DIRTY
    room.guest_name = None
    if event_timestamp:
        room.last_event_timestamp = event_timestamp

    if not was_dirty:
        db.add(
            CleaningTask(
                room_id=room.id,
                task_type=TaskType.CHECKOUT_CLEANING,
                description=f"Full checkout cleaning for Room {room.room_number}",
                status=TaskStatus.PENDING,
            )
        )

    db.commit()
    db.refresh(room)
    return room


def checkin_room(
    db: Session,
    room: Room,
    guest_name: str,
    event_timestamp: Optional[datetime] = None,
    from_booking_event: bool = False,
) -> Room:
    if not from_booking_event and room.status != RoomStatus.READY:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot check in Room {room.room_number}: current status is {room.status.value} (must be READY).",
        )

    room.status = RoomStatus.OCCUPIED
    room.guest_name = guest_name.strip() or "Guest"
    if event_timestamp:
        room.last_event_timestamp = event_timestamp

    db.commit()
    db.refresh(room)
    return room


def assign_cleaner_to_task(db: Session, task_id: int, cleaner_name: str) -> CleaningTask:
    task = db.query(CleaningTask).filter(CleaningTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail=f"Task with id {task_id} not found")
    if task.status == TaskStatus.COMPLETED:
        raise HTTPException(status_code=409, detail="Cannot assign a cleaner to an already completed task.")

    task.assigned_cleaner = cleaner_name.strip()
    if task.status == TaskStatus.PENDING:
        task.status = TaskStatus.IN_PROGRESS

    db.commit()
    db.refresh(task)
    return task


def complete_cleaning_task(db: Session, task_id: int) -> CleaningTask:
    task = db.query(CleaningTask).filter(CleaningTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail=f"Task with id {task_id} not found")
    if task.status == TaskStatus.COMPLETED:
        raise HTTPException(status_code=409, detail="Task is already completed.")

    task.status = TaskStatus.COMPLETED
    task.completed_at = datetime.now(timezone.utc)
    db.flush()

    if task.task_type == TaskType.CHECKOUT_CLEANING:
        open_checkout_tasks = (
            db.query(CleaningTask)
            .filter(
                CleaningTask.room_id == task.room_id,
                CleaningTask.task_type == TaskType.CHECKOUT_CLEANING,
                CleaningTask.status != TaskStatus.COMPLETED,
            )
            .count()
        )
        if open_checkout_tasks == 0:
            room = get_room_by_id(db, task.room_id)
            if room.status == RoomStatus.DIRTY:
                room.status = RoomStatus.READY

    db.commit()
    db.refresh(task)
    return task


def submit_guest_request(db: Session, payload: GuestRequestCreate) -> GuestRequest:
    room = get_room_by_number(db, payload.room_number)
    parsed = parse_guest_request(payload.raw_message)

    if not parsed.is_clear:
        guest_req = GuestRequest(
            room_id=room.id,
            raw_message=payload.raw_message.strip(),
            review_status=RequestReviewStatus.NEEDS_REVIEW,
            error_reason=parsed.reason or "Unclear guest request",
        )
        db.add(guest_req)
        db.commit()
        db.refresh(guest_req)
        return guest_req

    created_task_id: Optional[int] = None
    if parsed.task or parsed.note:
        task_desc = parsed.task or f"Guest note for Room {room.room_number}: {parsed.note}"
        task = CleaningTask(
            room_id=room.id,
            task_type=TaskType.GUEST_REQUEST,
            description=task_desc,
            note=parsed.note,
            status=TaskStatus.PENDING,
        )
        db.add(task)
        db.flush()
        created_task_id = task.id

    guest_req = GuestRequest(
        room_id=room.id,
        raw_message=payload.raw_message.strip(),
        parsed_task=parsed.task,
        parsed_note=parsed.note,
        review_status=RequestReviewStatus.PROCESSED,
        task_id=created_task_id,
    )
    db.add(guest_req)
    db.commit()
    db.refresh(guest_req)
    return guest_req


def resolve_guest_request(db: Session, request_id: int, payload: GuestRequestResolve) -> GuestRequest:
    guest_req = db.query(GuestRequest).filter(GuestRequest.id == request_id).first()
    if not guest_req:
        raise HTTPException(status_code=404, detail=f"Guest request {request_id} not found")
    if guest_req.review_status != RequestReviewStatus.NEEDS_REVIEW:
        raise HTTPException(
            status_code=409,
            detail=f"Guest request {request_id} has already been {guest_req.review_status.value}.",
        )

    guest_req.parsed_task = payload.parsed_task
    guest_req.parsed_note = payload.parsed_note
    guest_req.review_status = RequestReviewStatus.RESOLVED
    guest_req.error_reason = None

    if payload.create_task and (payload.parsed_task or payload.parsed_note):
        room = get_room_by_id(db, guest_req.room_id)
        task_desc = payload.parsed_task or f"Staff-reviewed note for Room {room.room_number}: {payload.parsed_note}"
        task = CleaningTask(
            room_id=room.id,
            task_type=TaskType.GUEST_REQUEST,
            description=task_desc,
            note=payload.parsed_note,
            status=TaskStatus.PENDING,
        )
        db.add(task)
        db.flush()
        guest_req.task_id = task.id

    db.commit()
    db.refresh(guest_req)
    return guest_req


def process_booking_event(db: Session, event: BookingEventIn) -> dict:
    # 1. Deduplication check
    existing_event = (
        db.query(BookingEventLog)
        .filter(BookingEventLog.event_id == event.event_id)
        .first()
    )
    if existing_event:
        return {
            "status": "IGNORED_DUPLICATE",
            "detail": f"Event '{event.event_id}' was already processed.",
        }

    room = get_room_by_number(db, event.room_number)

    incoming_ts = (
        event.event_timestamp
        if event.event_timestamp.tzinfo is not None
        else event.event_timestamp.replace(tzinfo=timezone.utc)
    )

    # 2. Out-of-order check
    if room.last_event_timestamp is not None:
        last_ts = (
            room.last_event_timestamp
            if room.last_event_timestamp.tzinfo is not None
            else room.last_event_timestamp.replace(tzinfo=timezone.utc)
        )
        if incoming_ts <= last_ts:
            db.add(
                BookingEventLog(
                    event_id=event.event_id,
                    room_number=room.room_number,
                    event_type=event.event_type,
                    event_timestamp=incoming_ts,
                )
            )
            db.commit()
            return {
                "status": "IGNORED_OUT_OF_ORDER",
                "detail": f"Event '{event.event_id}' ({incoming_ts.isoformat()}) is older than latest room event ({last_ts.isoformat()}).",
            }

    # 3. Apply valid state transition (booking events are source of truth)
    if event.event_type == "CHECK_OUT":
        checkout_room(db, room, event_timestamp=incoming_ts, from_booking_event=True)
    elif event.event_type == "CHECK_IN":
        checkin_room(
            db,
            room,
            guest_name=event.guest_name or "Guest",
            event_timestamp=incoming_ts,
            from_booking_event=True,
        )

    db.add(
        BookingEventLog(
            event_id=event.event_id,
            room_number=room.room_number,
            event_type=event.event_type,
            event_timestamp=incoming_ts,
        )
    )
    db.commit()

    return {
        "status": "PROCESSED",
        "detail": f"Applied {event.event_type} to Room {room.room_number}.",
    }