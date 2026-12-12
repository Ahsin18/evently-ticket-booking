"""Pydantic request and response schemas with input normalization and validation."""

from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _utc_naive(value: datetime | None) -> datetime | None:
    """Convert timezone-aware datetimes to naive UTC for consistent database storage."""
    if value is not None and value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def _reject_bool_int(value: Any) -> Any:
    """Ensure boolean payloads (True/False) are not silently coerced into integers."""
    if isinstance(value, bool):
        raise ValueError("Value must be a whole number, not a boolean.")
    return value


def _empty_str_to_none(value: str | None) -> str | None:
    """Convert empty or whitespace-only image strings to None."""
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


class Credentials(BaseModel):
    """User registration and login request payload."""

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class Token(BaseModel):
    """JWT bearer token response payload."""

    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    """Public user profile response schema."""

    id: int
    email: EmailStr
    role: str

    model_config = ConfigDict(from_attributes=True)


class EventIn(BaseModel):
    """Payload for creating a new event (Admin only)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    code: str = Field(min_length=2, max_length=30)
    name: str = Field(min_length=2, max_length=150)
    venue: str = Field(min_length=2, max_length=150)
    category: str = Field(min_length=2, max_length=60)
    starts_at: datetime
    price: float = Field(ge=0)
    seats_available: int = Field(ge=0)
    cover_image: str | None = None
    banner_image: str | None = None

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("seats_available", mode="before")
    @classmethod
    def validate_seats_available(cls, value: Any) -> Any:
        return _reject_bool_int(value)

    @field_validator("starts_at")
    @classmethod
    def normalize_start(cls, value: datetime) -> datetime | None:
        return _utc_naive(value)

    @field_validator("cover_image", "banner_image")
    @classmethod
    def normalize_images(cls, value: str | None) -> str | None:
        return _empty_str_to_none(value)


class EventPatch(BaseModel):
    """Payload for partially or fully updating an existing event (Admin only)."""

    model_config = ConfigDict(str_strip_whitespace=True)

    code: str | None = Field(default=None, min_length=2, max_length=30)
    name: str | None = Field(default=None, min_length=2, max_length=150)
    venue: str | None = Field(default=None, min_length=2, max_length=150)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    starts_at: datetime | None = None
    price: float | None = Field(default=None, ge=0)
    seats_available: int | None = Field(default=None, ge=0)
    cover_image: str | None = None
    banner_image: str | None = None

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str | None) -> str | None:
        return value.strip().upper() if value is not None else None

    @field_validator("seats_available", mode="before")
    @classmethod
    def validate_seats_available(cls, value: Any) -> Any:
        return _reject_bool_int(value)

    @field_validator("starts_at")
    @classmethod
    def normalize_start(cls, value: datetime | None) -> datetime | None:
        return _utc_naive(value)

    @field_validator("cover_image", "banner_image")
    @classmethod
    def normalize_images(cls, value: str | None) -> str | None:
        return _empty_str_to_none(value)


class EventOut(EventIn):
    """Event representation returned by API endpoints."""

    id: int

    model_config = ConfigDict(from_attributes=True)


class CountIn(BaseModel):
    """Payload for booking a whole number of tickets."""

    tickets: int = Field(ge=1)

    @field_validator("tickets", mode="before")
    @classmethod
    def validate_tickets(cls, value: Any) -> Any:
        return _reject_bool_int(value)


class SeatsIn(BaseModel):
    """Payload for adding extra seats to an event (Admin only)."""

    seats: int = Field(ge=1)

    @field_validator("seats", mode="before")
    @classmethod
    def validate_seats(cls, value: Any) -> Any:
        return _reject_bool_int(value)


class BookingOut(BaseModel):
    """Booking record response schema."""

    id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str
    event: EventOut | None = None

    model_config = ConfigDict(from_attributes=True)