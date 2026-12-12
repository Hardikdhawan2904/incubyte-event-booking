from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app.auth import service as auth
from app.bookings import service as bookings
from app.auth.router import router as auth_router
from app.bookings.router import router as bookings_router
from app.events import service as events
from app.events.router import router as events_router

app = FastAPI(title="Event Ticket Booking API")
app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)

# Services raise plain domain errors; this is the one place they become HTTP responses.
ERROR_STATUS = {
    auth.EmailAlreadyRegistered: status.HTTP_409_CONFLICT,
    auth.InvalidCredentials: status.HTTP_401_UNAUTHORIZED,
    auth.WrongCurrentPassword: status.HTTP_400_BAD_REQUEST,
    events.EventNotFound: status.HTTP_404_NOT_FOUND,
    events.DuplicateEventCode: status.HTTP_409_CONFLICT,
    events.EventHasBookings: status.HTTP_409_CONFLICT,
    bookings.EventAlreadyStarted: status.HTTP_409_CONFLICT,
    bookings.NotEnoughSeats: status.HTTP_409_CONFLICT,
    bookings.BookingNotFound: status.HTTP_404_NOT_FOUND,
    bookings.NotYourBooking: status.HTTP_403_FORBIDDEN,
    bookings.BookingAlreadyCancelled: status.HTTP_409_CONFLICT,
    bookings.TicketNotFound: status.HTTP_404_NOT_FOUND,
    bookings.AlreadyCheckedIn: status.HTTP_409_CONFLICT,
    bookings.TicketCancelled: status.HTTP_409_CONFLICT,
    bookings.TicketAlreadyUsed: status.HTTP_409_CONFLICT,
}


def _domain_error(request: Request, error: Exception) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=ERROR_STATUS[type(error)])


for error_type in ERROR_STATUS:
    app.add_exception_handler(error_type, _domain_error)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
