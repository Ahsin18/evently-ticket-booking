"""FastAPI application entry point, middleware configuration, and router registration."""

import os
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from .database import Base, engine
from .routers import auth, bookings, events


def _ensure_event_image_columns() -> None:
    """Safely add cover_image and banner_image columns to existing SQLite tables without data loss."""
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    if "events" not in inspector.get_table_names():
        return

    existing_columns = {col["name"] for col in inspector.get_columns("events")}
    with engine.begin() as conn:
        if "cover_image" not in existing_columns:
            conn.execute(text("ALTER TABLE events ADD COLUMN cover_image TEXT"))
        if "banner_image" not in existing_columns:
            conn.execute(text("ALTER TABLE events ADD COLUMN banner_image TEXT"))


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Ensure database tables and columns exist on application startup."""
    _ensure_event_image_columns()
    yield


# Also ensure tables and columns exist immediately when imported in test runners (e.g., pytest)
_ensure_event_image_columns()

app = FastAPI(
    title="Event Ticket Booking API",
    version="1.0.0",
    description="RESTful API for event discovery, ticket booking, and admin event management.",
    lifespan=lifespan,
)

# Support local Vite defaults plus optional comma-separated origins from environment
default_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
extra_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(default_origins + extra_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(events.router)
app.include_router(bookings.router)


@app.get("/", tags=["Health"])
def root() -> dict[str, str]:
    """Return basic API metadata and documentation link."""
    return {"message": "Event Ticket Booking API", "docs": "/docs"}


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Simple health check endpoint for monitoring and deployment verification."""
    return {"status": "ok"}

from pathlib import Path
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from pathlib import Path
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/", tags=["Health"])
    def root() -> dict[str, str]:
        """Return basic API metadata and documentation link."""
        return {"message": "Event Ticket Booking API", "docs": "/docs"}