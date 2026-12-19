import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import (
    CreatorGoal,
    CreatorProfile,
    Notification,
    Skill,
    UploadedMedia,
    UsageRecord,
    User,
    UserInterest,
)
from app.schemas import OnboardingSaveRequest
from app.services.profile_engine import generate_creator_profile

router = APIRouter(prefix="/api/onboarding", tags=["onboarding"])

ALLOWED_DOC_EXTENSIONS = {".pdf", ".txt", ".md", ".doc", ".docx"}
ALLOWED_DOC_MIMES = {
    "application/pdf",
    "text/plain",
    "text/markdown",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def _safe_filename(name: str) -> str:
    base = Path(name).name
    return re.sub(r"[^A-Za-z0-9._-]", "_", base)[:140]


def _serialize_onboarding(db: Session, user: User) -> dict[str, Any]:
    profile = db.query(CreatorProfile).filter(CreatorProfile.user_id == user.id).first()
    if not profile:
        profile = CreatorProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    interests = db.query(UserInterest).filter(UserInterest.user_id == user.id, UserInterest.deleted_at.is_(None)).all()
    skills = db.query(Skill).filter(Skill.user_id == user.id, Skill.deleted_at.is_(None)).all()
    goals = db.query(CreatorGoal).filter(CreatorGoal.user_id == user.id, CreatorGoal.deleted_at.is_(None)).all()
    docs = (
        db.query(UploadedMedia)
        .filter(
            UploadedMedia.user_id == user.id,
            UploadedMedia.purpose == "onboarding_document",
            UploadedMedia.deleted_at.is_(None),
        )
        .order_by(UploadedMedia.created_at.desc())
        .all()
    )

    return {
        "onboarding_step": profile.onboarding_step,
        "onboarding_completed": profile.onboarding_completed,
        "onboarding_skipped_steps": profile.onboarding_skipped_steps or [],
        "interests": [{"id": i.id, "name": i.name, "category": i.category, "intensity": i.intensity} for i in interests],
        "skills": [{"id": s.id, "name": s.name, "proficiency": s.proficiency, "source": s.source} for s in skills],
        "goals": [
            {
                "id": g.id,
                "goal_type": g.goal_type,
                "title": g.title,
                "description": g.description,
                "target_date": g.target_date.isoformat() if g.target_date else None,
                "status": g.status,
            }
            for g in goals
        ],
        "education": profile.education,
        "professional_background": profile.professional_background,
        "experience_level": profile.experience_level,
        "expertise_summary": profile.expertise_summary,
        "age_range": profile.age_range,
        "qualification": profile.qualification,
        "target_audience": profile.target_audience,
        "hobbies": profile.hobbies or [],
        "personal_experiences": profile.personal_experiences,
        "discussion_topics": profile.discussion_topics or [],
        "spoken_languages": profile.spoken_languages or [],
        "camera_preference": profile.camera_preference,
        "available_time_hours_week": profile.available_time_hours_week,
        "budget_tier": profile.budget_tier,
        "preferred_platforms": profile.preferred_platforms or [],
        "preferred_formats": profile.preferred_formats or [],
        "generated_profile": profile.generated_profile or {},
        "profile_source": profile.profile_source,
        "profile_generated_at": profile.profile_generated_at.isoformat() if profile.profile_generated_at else None,
        "documents": [
            {
                "id": d.id,
                "filename": d.original_filename,
                "mime_type": d.mime_type,
                "file_size_bytes": d.file_size_bytes,
                "consent_confirmed": d.consent_confirmed,
                "derived_summary": d.derived_summary,
                "created_at": d.created_at.isoformat(),
            }
            for d in docs
        ],
    }


@router.get("")
def get_onboarding(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _serialize_onboarding(db, user)


@router.put("")
def save_onboarding(
    payload: OnboardingSaveRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(CreatorProfile).filter(CreatorProfile.user_id == user.id).first()
    if not profile:
        profile = CreatorProfile(user_id=user.id)
        db.add(profile)
        db.flush()

    if payload.step:
        profile.onboarding_step = payload.step
        skipped = list(profile.onboarding_skipped_steps or [])
        if payload.skipped and payload.step not in skipped:
            skipped.append(payload.step)
        elif not payload.skipped and payload.step in skipped:
            skipped.remove(payload.step)
        profile.onboarding_skipped_steps = skipped

    if payload.completed is not None:
        profile.onboarding_completed = payload.completed

    for field_name in [
        "hobbies",
        "discussion_topics",
        "education",
        "professional_background",
        "experience_level",
        "expertise_summary",
        "age_range",
        "qualification",
        "target_audience",
        "personal_experiences",
        "spoken_languages",
        "camera_preference",
        "available_time_hours_week",
        "budget_tier",
        "preferred_platforms",
        "preferred_formats",
    ]:
        val = getattr(payload, field_name)
        if val is not None:
            setattr(profile, field_name, val)

    if payload.interests is not None:
        db.query(UserInterest).filter(UserInterest.user_id == user.id).delete()
        for item in payload.interests:
            clean = item.name.strip()
            if clean:
                db.add(UserInterest(user_id=user.id, name=clean, category=item.category, intensity=item.intensity))

    if payload.skills is not None:
        db.query(Skill).filter(Skill.user_id == user.id).delete()
        for item in payload.skills:
            clean = item.name.strip()
            if clean:
                db.add(Skill(user_id=user.id, name=clean, proficiency=item.proficiency, source="manual"))

    if payload.goals is not None:
        db.query(CreatorGoal).filter(CreatorGoal.user_id == user.id).delete()
        for item in payload.goals:
            clean = item.title.strip()
            if clean:
                db.add(CreatorGoal(
                    user_id=user.id,
                    goal_type=item.goal_type,
                    title=clean,
                    description=item.description,
                    target_date=item.target_date,
                    status=item.status,
                ))

    db.commit()
    return _serialize_onboarding(db, user)


@router.post("/generate-profile")
async def generate_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = _serialize_onboarding(db, user)
    generated, source_key = await generate_creator_profile(data)

    profile = db.query(CreatorProfile).filter(CreatorProfile.user_id == user.id).first()
    if not profile:
        profile = CreatorProfile(user_id=user.id)
        db.add(profile)

    profile.generated_profile = generated
    profile.profile_source = source_key
    profile.profile_generated_at = datetime.now(timezone.utc)
    profile.onboarding_completed = True
    profile.onboarding_step = "results"

    db.add(UsageRecord(
        user_id=user.id,
        feature="profile_generation",
        provider=source_key,
        credits_used=0.0,
        metadata_json={"source": source_key},
    ))
    db.add(Notification(
        user_id=user.id,
        category="onboarding",
        title="Creator Profile updated",
        message="Your personalized creator profile is ready to review in Results and Home.",
        action_url="/onboarding/results",
    ))
    db.commit()
    return _serialize_onboarding(db, user)


@router.post("/documents", status_code=status.HTTP_201_CREATED)
async def upload_onboarding_document(
    file: UploadFile = File(...),
    consent_confirmed: bool = Form(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not consent_confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit informed consent is required before uploading a personal document (SRD FR-ONB-2).",
        )

    settings = get_settings()
    safe_name = _safe_filename(file.filename or "document.txt")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_DOC_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed formats: {', '.join(sorted(ALLOWED_DOC_EXTENSIONS))}.",
        )
    if file.content_type and file.content_type not in ALLOWED_DOC_MIMES and not file.content_type.startswith("text/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type: {file.content_type}.",
        )

    content = await file.read()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds {settings.max_upload_mb} MB limit.",
        )

    user_dir = settings.upload_path / user.id
    user_dir.mkdir(parents=True, exist_ok=True)
    storage_name = f"{uuid.uuid4().hex}_{safe_name}"
    file_path = user_dir / storage_name
    file_path.write_bytes(content)

    # Simple honest extraction for plain text/markdown only (no fabricated PDF parsing)
    derived_summary = ""
    if ext in {".txt", ".md"}:
        snippet = content.decode("utf-8", errors="ignore").strip()
        derived_summary = snippet[:320] + ("…" if len(snippet) > 320 else "")
    else:
        derived_summary = "Uploaded securely. Text extraction requires an external document parser or AI provider."

    doc = UploadedMedia(
        user_id=user.id,
        purpose="onboarding_document",
        original_filename=safe_name,
        storage_key=str(file_path),
        mime_type=file.content_type or "application/octet-stream",
        file_size_bytes=len(content),
        license_type="user_owned",
        license_permits_export=False,
        source_name="user_upload",
        is_ai_generated=False,
        consent_confirmed=True,
        consent_confirmed_at=datetime.now(timezone.utc),
        derived_summary=derived_summary,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return {
        "id": doc.id,
        "filename": doc.original_filename,
        "mime_type": doc.mime_type,
        "file_size_bytes": doc.file_size_bytes,
        "consent_confirmed": doc.consent_confirmed,
        "derived_summary": doc.derived_summary,
        "created_at": doc.created_at.isoformat(),
    }


@router.delete("/documents/{doc_id}")
def delete_onboarding_document(
    doc_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(UploadedMedia)
        .filter(
            UploadedMedia.id == doc_id,
            UploadedMedia.user_id == user.id,
            UploadedMedia.purpose == "onboarding_document",
            UploadedMedia.deleted_at.is_(None),
        )
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    # Delete physical file and clear derived data (SRD FR-ONB-7)
    try:
        p = Path(doc.storage_key)
        if p.exists():
            p.unlink()
    except Exception:
        pass

    doc.derived_summary = ""
    doc.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Document and its derived data have been removed.", "id": doc_id}
