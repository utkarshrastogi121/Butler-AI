import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum as SAEnum
from sqlalchemy.orm import relationship
from app.core.database import Base


class RoomStatus(str, enum.Enum):
    OCCUPIED = "OCCUPIED"
    DIRTY = "DIRTY"
    READY = "READY"


class TaskType(str, enum.Enum):
    CHECKOUT_CLEANING = "CHECKOUT_CLEANING"
    GUEST_REQUEST = "GUEST_REQUEST"


class TaskStatus(str, enum.Enum):
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"


class RequestReviewStatus(str, enum.Enum):
    PROCESSED = "PROCESSED"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    RESOLVED = "RESOLVED"


def utc_now():
    return datetime.now(timezone.utc)


class Room(Base):
    __tablename__ = "rooms"

    id = Column(Integer, primary_key=True, index=True)
    room_number = Column(String(10), unique=True, nullable=False, index=True)
    room_type = Column(String(50), nullable=False, default="Standard")
    status = Column(SAEnum(RoomStatus), nullable=False, default=RoomStatus.READY)
    guest_name = Column(String(100), nullable=True)
    last_event_timestamp = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    tasks = relationship("CleaningTask", back_populates="room", cascade="all, delete-orphan")
    guest_requests = relationship("GuestRequest", back_populates="room", cascade="all, delete-orphan")


class CleaningTask(Base):
    __tablename__ = "cleaning_tasks"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=False, index=True)
    task_type = Column(SAEnum(TaskType), nullable=False, default=TaskType.CHECKOUT_CLEANING)
    description = Column(Text, nullable=False)
    note = Column(Text, nullable=True)
    assigned_cleaner = Column(String(100), nullable=True)
    status = Column(SAEnum(TaskStatus), nullable=False, default=TaskStatus.PENDING)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    room = relationship("Room", back_populates="tasks")
    guest_request = relationship("GuestRequest", back_populates="task", uselist=False)


class GuestRequest(Base):
    __tablename__ = "guest_requests"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=False, index=True)
    raw_message = Column(Text, nullable=False)
    parsed_task = Column(Text, nullable=True)
    parsed_note = Column(Text, nullable=True)
    review_status = Column(SAEnum(RequestReviewStatus), nullable=False, default=RequestReviewStatus.PROCESSED)
    error_reason = Column(Text, nullable=True)
    task_id = Column(Integer, ForeignKey("cleaning_tasks.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    room = relationship("Room", back_populates="guest_requests")
    task = relationship("CleaningTask", back_populates="guest_request")


class BookingEventLog(Base):
    __tablename__ = "booking_event_logs"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(String(100), unique=True, nullable=False, index=True)
    room_number = Column(String(10), nullable=False)
    event_type = Column(String(50), nullable=False)
    event_timestamp = Column(DateTime(timezone=True), nullable=False)
    processed_at = Column(DateTime(timezone=True), default=utc_now)