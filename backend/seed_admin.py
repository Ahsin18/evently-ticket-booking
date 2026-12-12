"""Seed or promote an administrator account outside the public registration flow."""

import os
from app.database import Base, SessionLocal, engine
from app.models import User
from app.security import hash_pw


def seed_admin(
    email: str | None = None,
    password: str | None = None,
    session_factory=SessionLocal,
) -> User:
    target_email = (email or os.getenv("ADMIN_EMAIL") or "admin123@gmail.com").strip().lower()
    target_password = password or os.getenv("ADMIN_PASSWORD") or "admin 123"
    if len(target_password) < 8:
        raise ValueError("Admin password must be at least 8 characters")

    db = session_factory()
    try:
        user = db.query(User).filter_by(email=target_email).first()
        if user:
            user.password_hash = hash_pw(target_password)
            user.role = "admin"
        else:
            user = User(
                email=target_email,
                password_hash=hash_pw(target_password),
                role="admin",
            )
            db.add(user)
        db.commit()
        db.refresh(user)
        return user
    finally:
        db.close()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    admin_user = seed_admin()
    print(f"Seeded admin user: {admin_user.email} (id={admin_user.id})")
