from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.housekeeping import CleaningTask, TaskStatus
from app.schemas.housekeeping import CleaningTaskOut, TaskAssignRequest
from app.services import room_service

router = APIRouter(prefix="/api/tasks", tags=["Cleaning Tasks"])


@router.get("/", response_model=list[CleaningTaskOut])
def list_tasks(
    status: Optional[TaskStatus] = Query(default=None),
    room_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(CleaningTask)
    if status:
        query = query.filter(CleaningTask.status == status)
    if room_id:
        query = query.filter(CleaningTask.room_id == room_id)
    return query.order_by(CleaningTask.created_at.desc()).all()


@router.patch("/{task_id}/assign", response_model=CleaningTaskOut)
def assign_cleaner(
    task_id: int,
    payload: TaskAssignRequest,
    db: Session = Depends(get_db),
):
    return room_service.assign_cleaner_to_task(db, task_id, payload.assigned_cleaner)


@router.patch("/{task_id}/complete", response_model=CleaningTaskOut)
def complete_task(
    task_id: int,
    db: Session = Depends(get_db),
):
    return room_service.complete_cleaning_task(db, task_id)