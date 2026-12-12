from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Booking, Event
from ..schemas import BookingOut
from ..deps import current_user

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


@router.get("/me", response_model=list[BookingOut])
def mine(db: Session = Depends(get_db), user=Depends(current_user)):
    return db.query(Booking).filter_by(user_id=user.id).order_by(Booking.booked_at.desc()).all()


@router.post("/{booking_id}/cancel", response_model=BookingOut)
def cancel(booking_id: int, db: Session = Depends(get_db), user=Depends(current_user)):
    booking = db.query(Booking).filter_by(id=booking_id).first()
    if not booking:
        raise HTTPException(404, "Booking not found")
    if booking.user_id != user.id:
        raise HTTPException(403, "You can only cancel your own booking")
    if booking.status == "cancelled":
        raise HTTPException(400, "Booking is already cancelled")
    if booking.event.starts_at <= datetime.utcnow():
        raise HTTPException(400, "Event has already started")
    changed = db.query(Booking).filter_by(id=booking_id, status="confirmed").update(
        {Booking.status: "cancelled"}, synchronize_session=False)
    if changed != 1:
        db.rollback()
        raise HTTPException(400, "Booking is already cancelled")
    db.query(Event).filter(Event.id == booking.event_id).update(
        {Event.seats_available: Event.seats_available + booking.tickets},
        synchronize_session=False,
    )
    db.commit()
    db.refresh(booking)
    return booking
