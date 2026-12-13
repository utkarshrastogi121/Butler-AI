from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from app.models.housekeeping import RoomStatus, TaskType, TaskStatus, RequestReviewStatus


# --- Gemini AI Structured Output Schema ---
class GeminiParsedRequest(BaseModel):
    is_clear: bool = Field(
        description="True if the guest message contains an actionable housekeeping request or instruction; False if gibberish, ambiguous, or unrelated."
    )
    task: Optional[str] = Field(
        default=None,
        description="Short actionable task for housekeeping staff, e.g., 'Deliver extra towels'. None if no physical task is needed."
    )
    note: Optional[str] = Field(
        default=None,
        description="Important context or instruction for staff, e.g., 'Guest requested to skip cleaning today'. None if no extra note."
    )
    reason: Optional[str] = Field(
        default=None,
        description="Explanation if is_clear is False."
    )


# --- Room Schemas ---
class RoomStatusUpdate(BaseModel):
    status: RoomStatus
    guest_name: Optional[str] = None


class RoomCheckoutRequest(BaseModel):
    guest_name: Optional[str] = None


class BookingEventIn(BaseModel):
    event_id: str = Field(..., min_length=1, max_length=100)
    room_number: str = Field(..., min_length=1, max_length=10)
    event_type: str = Field(..., pattern="^(CHECK_IN|CHECK_OUT)$")
    guest_name: Optional[str] = None
    event_timestamp: datetime


class RoomOut(BaseModel):
    id: int
    room_number: str
    room_type: str
    status: RoomStatus
    guest_name: Optional[str] = None
    last_event_timestamp: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# --- Cleaning Task Schemas ---
class TaskAssignRequest(BaseModel):
    assigned_cleaner: str = Field(..., min_length=1, max_length=100)


class TaskStatusUpdate(BaseModel):
    status: TaskStatus


class CleaningTaskOut(BaseModel):
    id: int
    room_id: int
    task_type: TaskType
    description: str
    note: Optional[str] = None
    assigned_cleaner: Optional[str] = None
    status: TaskStatus
    created_at: datetime
    completed_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# --- Guest Request Schemas ---
class GuestRequestCreate(BaseModel):
    room_number: str = Field(..., min_length=1, max_length=10)
    raw_message: str = Field(..., min_length=1, max_length=1000)


class GuestRequestResolve(BaseModel):
    parsed_task: Optional[str] = None
    parsed_note: Optional[str] = None
    create_task: bool = True


class GuestRequestOut(BaseModel):
    id: int
    room_id: int
    raw_message: str
    parsed_task: Optional[str] = None
    parsed_note: Optional[str] = None
    review_status: RequestReviewStatus
    error_reason: Optional[str] = None
    task_id: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Composite Room Detail Schema ---
class RoomDetailOut(RoomOut):
    tasks: list[CleaningTaskOut] = []
    guest_requests: list[GuestRequestOut] = []