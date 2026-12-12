from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy import or_
from ..database import get_db
from ..models import Event, Booking
from ..schemas import EventIn, EventPatch, EventOut, CountIn, SeatsIn, BookingOut
from ..deps import current_user, admin

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("", response_model=list[EventOut])
def listing(db: Session = Depends(get_db), user=Depends(current_user)):
    return db.query(Event).filter(Event.starts_at > datetime.utcnow()).order_by(Event.starts_at).all()


@router.get("/search", response_model=list[EventOut])
def search(q: str = "", venue: str = "", category: str = "",
           min_price: float | None = Query(default=None, ge=0),
           max_price: float | None = Query(default=None, ge=0),
           date_from: datetime | None = None, date_to: datetime | None = None,
           db: Session = Depends(get_db), user=Depends(current_user)):
    query = db.query(Event).filter(Event.starts_at > datetime.utcnow())
    if q:
        query = query.filter(or_(Event.name.ilike(f"%{q}%"), Event.code.ilike(f"%{q}%")))
    if venue:
        query = query.filter(Event.venue.ilike(f"%{venue}%"))
    if category:
        query = query.filter(Event.category.ilike(f"%{category}%"))
    if min_price is not None:
        query = query.filter(Event.price >= min_price)
    if max_price is not None:
        query = query.filter(Event.price <= max_price)
    if date_from:
        query = query.filter(Event.starts_at >= date_from.replace(tzinfo=None))
    if date_to:
        query = query.filter(Event.starts_at <= date_to.replace(tzinfo=None))
    return query.order_by(Event.starts_at).all()


@router.post("", response_model=EventOut, status_code=201)
def create(data: EventIn, db: Session = Depends(get_db), user=Depends(admin)):
    if db.query(Event).filter_by(code=data.code).first():
        raise HTTPException(409, "Event code already exists")
    event = Event(**data.model_dump())
    db.add(event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Event code already exists")
    db.refresh(event)
    return event


@router.put("/{event_id}", response_model=EventOut)
def update_event(event_id: int, data: EventPatch, db: Session = Depends(get_db), user=Depends(admin)):
    event = db.query(Event).filter_by(id=event_id).first()
    if not event:
        raise HTTPException(404, "Event not found")
    changes = data.model_dump(exclude_unset=True)
    if "code" in changes and changes["code"] != event.code:
        duplicate = db.query(Event).filter(Event.code == changes["code"], Event.id != event_id).first()
        if duplicate:
            raise HTTPException(409, "Event code already exists")
    for key, value in changes.items():
        if value is not None or key in {"cover_image", "banner_image"}:
            setattr(event, key, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Event code already exists")
    db.refresh(event)
    return event


@router.delete("/{event_id}")
def delete_event(event_id: int, db: Session = Depends(get_db), user=Depends(admin)):
    event = db.query(Event).filter_by(id=event_id).first()
    if not event:
        raise HTTPException(404, "Event not found")
    if db.query(Booking).filter_by(event_id=event_id).first():
        raise HTTPException(409, "Cannot delete an event that has existing bookings")
    db.delete(event)
    db.commit()
    return {"message": "Event deleted"}


@router.post("/{event_id}/add-seats", response_model=EventOut)
def add_seats(event_id: int, data: SeatsIn, db: Session = Depends(get_db), user=Depends(admin)):
    changed = db.query(Event).filter(Event.id == event_id).update(
        {Event.seats_available: Event.seats_available + data.seats},
        synchronize_session=False,
    )
    if changed != 1:
        db.rollback()
        raise HTTPException(404, "Event not found")
    db.commit()
    return db.query(Event).filter_by(id=event_id).first()


@router.post("/{event_id}/book", response_model=BookingOut, status_code=201)
def book(event_id: int, data: CountIn, db: Session = Depends(get_db), user=Depends(current_user)):
    event = db.query(Event).filter_by(id=event_id).first()
    if not event:
        raise HTTPException(404, "Event not found")
    if event.starts_at <= datetime.utcnow():
        raise HTTPException(400, "Past or started events cannot be booked")
    existing = db.query(Booking).filter_by(
        user_id=user.id,
        event_id=event_id,
        status="confirmed",
    ).first()
    if existing:
        raise HTTPException(409, "You already have an active booking for this event")

    changed = db.query(Event).filter(
        Event.id == event_id,
        Event.starts_at > datetime.utcnow(),
        Event.seats_available >= data.tickets,
    ).update({Event.seats_available: Event.seats_available - data.tickets}, synchronize_session=False)
    if changed != 1:
        db.rollback()
        raise HTTPException(400, "Not enough seats available or event has started")

    booking = Booking(
        user_id=user.id,
        event_id=event_id,
        tickets=data.tickets,
        total_price=round(event.price * data.tickets, 2),
    )
    db.add(booking)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You already have an active booking for this event")
    db.refresh(booking)
    return booking

