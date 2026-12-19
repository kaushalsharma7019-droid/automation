from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import CreatorProfile, Notification, Subscription, User
from app.schemas import (
    AuthResponse,
    ForgotPasswordRequest,
    GenericMessageResponse,
    LoginRequest,
    SignupRequest,
    UserDTO,
)
from app.security import create_access_token, hash_password, verify_password
from app.services.billing_config import get_plan

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _to_user_dto(u: User) -> UserDTO:
    return UserDTO(
        id=u.id,
        email=u.email,
        full_name=u.full_name,
        preferred_language=u.preferred_language,
        font_scale=u.font_scale,
        high_contrast=u.high_contrast,
        role=u.role,
        created_at=u.created_at,
    )


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing and existing.deleted_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in instead.",
        )

    user = User(
        email=payload.email,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        preferred_language=payload.preferred_language,
    )
    db.add(user)
    db.flush()

    db.add(CreatorProfile(user_id=user.id, spoken_languages=["English" if payload.preferred_language == "en" else "Hindi"]))

    free_plan = get_plan("free")
    db.add(Subscription(
        user_id=user.id,
        plan_code="free",
        status="active",
        credits_remaining=free_plan["credits_per_month"],
    ))

    db.add(Notification(
        user_id=user.id,
        category="onboarding",
        title="Welcome to CreatorPilot AI",
        message="Start your personalized onboarding to build your Creator Profile. Every question is skippable.",
        action_url="/onboarding",
    ))

    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, auth_mode=settings.auth_mode, user=_to_user_dto(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    user = db.query(User).filter(User.email == payload.email, User.deleted_at.is_(None)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, auth_mode=settings.auth_mode, user=_to_user_dto(user))


@router.post("/forgot-password", response_model=GenericMessageResponse)
def forgot_password(payload: ForgotPasswordRequest):
    settings = get_settings()
    if settings.supabase_configured:
        return GenericMessageResponse(
            message="If an account matches this email, Supabase Auth will deliver a password reset link.",
            detail={"mode": "supabase"},
        )
    return GenericMessageResponse(
        message="Password reset email delivery is not configured in local development mode. Configure Supabase Auth or an SMTP provider to send reset emails.",
        detail={"mode": "configuration_required", "email_checked": payload.email},
    )


@router.get("/me", response_model=UserDTO)
def me(user: User = Depends(get_current_user)):
    return _to_user_dto(user)
