from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.housekeeping import CleaningTask, TaskStatus
from app.schemas.housekeeping import (
    CleaningTaskOut,
    TaskAssignRequest,
    TaskStatusUpdate,
)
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


@router.patch("/{task_id}/status", response_model=CleaningTaskOut)
def update_task_status(
    task_id: int,
    payload: TaskStatusUpdate,
    db: Session = Depends(get_db),
):
    if payload.status == TaskStatus.COMPLETED:
        return room_service.complete_cleaning_task(db, task_id)

    task = db.query(CleaningTask).filter(CleaningTask.id == task_id).first()
    if not task:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail=f"Task with id {task_id} not found")

    task.status = payload.status
    db.commit()
    db.refresh(task)
    return task