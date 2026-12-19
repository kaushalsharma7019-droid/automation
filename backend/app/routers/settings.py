from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import (
    BrandKit,
    ContentCalendarItem,
    ContentIdea,
    ContentProject,
    CreatorGoal,
    CreatorProfile,
    MentorConversation,
    Script,
    Skill,
    SocialAccount,
    Subscription,
    UploadedMedia,
    UsageRecord,
    User,
    UserInterest,
)
from app.providers.registry import get_all_provider_statuses
from app.schemas import DeleteAccountRequest, SettingsUpdateRequest

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def get_settings_summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sub = db.query(Subscription).filter(Subscription.user_id == user.id).first()
    usage_count = db.query(UsageRecord).filter(UsageRecord.user_id == user.id).count()
    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "preferred_language": user.preferred_language,
            "font_scale": user.font_scale,
            "high_contrast": user.high_contrast,
            "created_at": user.created_at.isoformat(),
        },
        "subscription": {
            "plan_code": sub.plan_code if sub else "free",
            "status": sub.status if sub else "active",
            "credits_remaining": sub.credits_remaining if sub else 50,
        },
        "usage_records_count": usage_count,
        "providers": get_all_provider_statuses(),
    }


@router.put("")
def update_settings(
    payload: SettingsUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.preferred_language is not None:
        user.preferred_language = payload.preferred_language
    if payload.font_scale is not None:
        user.font_scale = payload.font_scale
    if payload.high_contrast is not None:
        user.high_contrast = payload.high_contrast
    db.commit()
    db.refresh(user)
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "preferred_language": user.preferred_language,
        "font_scale": user.font_scale,
        "high_contrast": user.high_contrast,
        "role": user.role,
        "created_at": user.created_at.isoformat(),
    }


@router.get("/export")
def export_user_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Full personal data export (SRD NFR-2 & NFR-11)."""
    profile = db.query(CreatorProfile).filter(CreatorProfile.user_id == user.id).first()
    interests = db.query(UserInterest).filter(UserInterest.user_id == user.id, UserInterest.deleted_at.is_(None)).all()
    skills = db.query(Skill).filter(Skill.user_id == user.id, Skill.deleted_at.is_(None)).all()
    goals = db.query(CreatorGoal).filter(CreatorGoal.user_id == user.id, CreatorGoal.deleted_at.is_(None)).all()
    ideas = db.query(ContentIdea).filter(ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).all()
    scripts = db.query(Script).filter(Script.user_id == user.id, Script.deleted_at.is_(None)).all()
    projects = db.query(ContentProject).filter(ContentProject.user_id == user.id, ContentProject.deleted_at.is_(None)).all()
    docs = db.query(UploadedMedia).filter(UploadedMedia.user_id == user.id, UploadedMedia.deleted_at.is_(None)).all()
    brands = db.query(BrandKit).filter(BrandKit.user_id == user.id, BrandKit.deleted_at.is_(None)).all()
    calendar = db.query(ContentCalendarItem).filter(ContentCalendarItem.user_id == user.id, ContentCalendarItem.deleted_at.is_(None)).all()
    chats = db.query(MentorConversation).filter(MentorConversation.user_id == user.id, MentorConversation.deleted_at.is_(None)).all()
    socials = db.query(SocialAccount).filter(SocialAccount.user_id == user.id, SocialAccount.deleted_at.is_(None)).all()

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "account": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "preferred_language": user.preferred_language,
            "created_at": user.created_at.isoformat(),
        },
        "creator_profile": {
            "education": profile.education if profile else "",
            "professional_background": profile.professional_background if profile else "",
            "experience_level": profile.experience_level if profile else "",
            "hobbies": profile.hobbies if profile else [],
            "spoken_languages": profile.spoken_languages if profile else [],
            "camera_preference": profile.camera_preference if profile else "",
            "budget_tier": profile.budget_tier if profile else "",
            "generated_profile": profile.generated_profile if profile else {},
        },
        "interests": [{"name": i.name, "category": i.category, "intensity": i.intensity} for i in interests],
        "skills": [{"name": s.name, "proficiency": s.proficiency} for s in skills],
        "goals": [{"goal_type": g.goal_type, "title": g.title, "status": g.status} for g in goals],
        "ideas_count": len(ideas),
        "scripts": [{"id": s.id, "title": s.title, "language": s.language} for s in scripts],
        "projects": [{"id": p.id, "title": p.title, "status": p.status} for p in projects],
        "uploaded_documents": [{"id": d.id, "filename": d.original_filename, "purpose": d.purpose} for d in docs],
        "brand_kits": [{"id": b.id, "name": b.name, "channel_name": b.channel_name} for b in brands],
        "calendar_items": [{"id": c.id, "title": c.title, "scheduled_date": c.scheduled_date.isoformat()} for c in calendar],
        "mentor_conversations": [{"id": m.id, "title": m.title, "mode": m.mode} for m in chats],
        "social_accounts": [{"platform": s.platform, "connection_status": s.connection_status, "handle": s.account_handle} for s in socials],
    }


@router.delete("/account")
def delete_account(
    payload: DeleteAccountRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Soft-delete account with 30-day hard-delete window (SRD §5.2 & NFR-2)."""
    if payload.confirm_email.strip().lower() != user.email.lower():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email confirmation does not match your account email.",
        )
    now = datetime.now(timezone.utc)
    user.deleted_at = now
    user.is_active = False
    user.hard_delete_after = now + timedelta(days=30)
    db.commit()
    return {
        "message": "Your account has been deactivated and scheduled for permanent deletion in 30 days.",
        "hard_delete_after": user.hard_delete_after.isoformat(),
    }
