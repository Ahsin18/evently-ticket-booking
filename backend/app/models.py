"""SQLAlchemy ORM models for users, events, and ticket bookings."""

from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, Column, DateTime, Float, ForeignKey, Index, Integer, String, Text, text
from sqlalchemy.orm import relationship

from .database import Base


def _utc_now_naive() -> datetime:
    """Return current UTC timestamp as naive datetime for consistent SQLite comparison."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    """Registered application user (standard user or admin)."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="user", nullable=False)

    bookings = relationship(
        "Booking",
        back_populates="user",
        cascade="all, delete-orphan",
    )


class Event(Base):
    """Scheduled event available for ticket booking."""

    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("price >= 0", name="ck_events_price_non_negative"),
        CheckConstraint("seats_available >= 0", name="ck_events_seats_non_negative"),
    )

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, index=True, nullable=False)
    venue = Column(String, index=True, nullable=False)
    category = Column(String, index=True, nullable=False)
    starts_at = Column(DateTime, index=True, nullable=False)
    price = Column(Float, nullable=False)
    seats_available = Column(Integer, default=0, nullable=False)
    cover_image = Column(Text, nullable=True, default=None)
    banner_image = Column(Text, nullable=True, default=None)

    bookings = relationship(
        "Booking",
        back_populates="event",
        cascade="all, delete-orphan",
    )


class Booking(Base):
    """Ticket reservation record linking a user and an event."""

    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("tickets >= 1", name="ck_bookings_tickets_positive"),
        CheckConstraint("total_price >= 0", name="ck_bookings_total_price_non_negative"),
        Index(
            "uq_active_user_event_booking",
            "user_id",
            "event_id",
            unique=True,
            sqlite_where=text("status = 'confirmed'"),
            postgresql_where=text("status = 'confirmed'"),
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), index=True, nullable=False)
    tickets = Column(Integer, nullable=False)
    total_price = Column(Float, nullable=False)
    booked_at = Column(DateTime, default=_utc_now_naive, nullable=False)
    status = Column(String, default="confirmed", index=True, nullable=False)

    event = relationship("Event", back_populates="bookings")
    user = relationship("User", back_populates="bookings")
