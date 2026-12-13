from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.housekeeping import GuestRequest, RequestReviewStatus
from app.schemas.housekeeping import (
    GuestRequestCreate,
    GuestRequestResolve,
    GuestRequestOut,
)
from app.services import room_service

router = APIRouter(prefix="/api/requests", tags=["Guest Requests"])


@router.get("/", response_model=list[GuestRequestOut])
def list_guest_requests(
    review_status: Optional[RequestReviewStatus] = Query(default=None),
    room_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(GuestRequest)
    if review_status:
        query = query.filter(GuestRequest.review_status == review_status)
    if room_id:
        query = query.filter(GuestRequest.room_id == room_id)
    return query.order_by(GuestRequest.created_at.desc()).all()


@router.post("/", response_model=GuestRequestOut, status_code=201)
def create_guest_request(
    payload: GuestRequestCreate,
    db: Session = Depends(get_db),
):
    return room_service.submit_guest_request(db, payload)


@router.patch("/{request_id}/resolve", response_model=GuestRequestOut)
def resolve_manual_review_request(
    request_id: int,
    payload: GuestRequestResolve,
    db: Session = Depends(get_db),
):
    return room_service.resolve_guest_request(db, request_id, payload)