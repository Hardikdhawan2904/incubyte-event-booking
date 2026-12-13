from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.auth.dependencies import CurrentUser, require_admin
from app.bookings import service
from app.bookings.schemas import (
    AttendanceOut,
    BookingOut,
    BookingRequest,
    EventSummary,
    GuestOut,
    MyBookingOut,
    TicketCheckInOut,
)
from app.core.clock import get_now
from app.core.db import get_db

router = APIRouter(prefix="/api", tags=["bookings"])

DbSession = Annotated[Session, Depends(get_db)]
Now = Annotated[datetime, Depends(get_now)]


@router.post("/events/{event_id}/book", status_code=status.HTTP_201_CREATED, response_model=BookingOut)
def book_event(event_id: int, body: BookingRequest, user: CurrentUser, db: DbSession, now: Now):
    return service.book(db, user, event_id, body.tickets, now)


@router.get("/bookings/me", response_model=list[MyBookingOut])
def list_my_bookings(user: CurrentUser, db: DbSession, now: Now):
    return [
        MyBookingOut(
            **BookingOut.model_validate(booking).model_dump(),
            event=EventSummary.model_validate(booking.event),
            can_cancel=booking.can_cancel(now),
        )
        for booking in service.my_bookings(db, user)
    ]


@router.post("/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(booking_id: int, user: CurrentUser, db: DbSession, now: Now):
    return service.cancel(db, user, booking_id, now)


@router.get("/admin/check-in/{code}", response_model=TicketCheckInOut, dependencies=[Depends(require_admin)])
def look_up_ticket(code: str, db: DbSession):
    return service.find_ticket(db, code)


@router.post("/admin/check-in/{code}", response_model=TicketCheckInOut, dependencies=[Depends(require_admin)])
def check_in_ticket(code: str, db: DbSession, now: Now):
    return service.check_in(db, code, now)


@router.get("/admin/events/{event_id}/bookings", response_model=list[GuestOut], dependencies=[Depends(require_admin)])
def event_guest_list(event_id: int, db: DbSession):
    return service.guest_list(db, event_id)


@router.get("/admin/events/attendance", response_model=list[AttendanceOut], dependencies=[Depends(require_admin)])
def event_attendance(db: DbSession):
    return service.attendance(db)
