from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User
from ..schemas import Credentials, Token, UserOut
from ..security import hash_pw, check_pw, token_for
from ..deps import current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=Token, status_code=201)
def register(data: Credentials, db: Session = Depends(get_db)):
    email = str(data.email).lower()
    if db.query(User).filter_by(email=email).first():
        raise HTTPException(409, "Email already registered")
    user = User(email=email, password_hash=hash_pw(data.password), role="user")
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email already registered")
    db.refresh(user)
    return {"access_token": token_for(user.id)}


@router.post("/login", response_model=Token)
def login(data: Credentials, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(email=str(data.email).lower()).first()
    if not user or not check_pw(data.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    return {"access_token": token_for(user.id)}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user
