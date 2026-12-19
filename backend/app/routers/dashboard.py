from datetime import date
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import (
    ContentCalendarItem,
    ContentIdea,
    ContentProject,
    CreatorCategory,
    CreatorGoal,
    CreatorProfile,
    MentorConversation,
    Niche,
    Notification,
    Script,
    Skill,
    SocialAccount,
    Subscription,
    User,
    UserInterest,
)
from app.schemas import NotificationMarkRead
from app.services.billing_config import get_plan

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard/home")
def get_home_dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(CreatorProfile).filter(CreatorProfile.user_id == user.id).first()
    interests_count = db.query(UserInterest).filter(UserInterest.user_id == user.id, UserInterest.deleted_at.is_(None)).count()
    skills_count = db.query(Skill).filter(Skill.user_id == user.id, Skill.deleted_at.is_(None)).count()
    goals = (
        db.query(CreatorGoal)
        .filter(CreatorGoal.user_id == user.id, CreatorGoal.deleted_at.is_(None))
        .order_by(CreatorGoal.created_at.desc())
        .limit(5)
        .all()
    )
    ideas_count = db.query(ContentIdea).filter(ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).count()
    scripts_count = db.query(Script).filter(Script.user_id == user.id, Script.deleted_at.is_(None)).count()
    projects = (
        db.query(ContentProject)
        .filter(ContentProject.user_id == user.id, ContentProject.deleted_at.is_(None))
        .order_by(ContentProject.updated_at.desc())
        .limit(5)
        .all()
    )
    projects_count = db.query(ContentProject).filter(ContentProject.user_id == user.id, ContentProject.deleted_at.is_(None)).count()
    upcoming_calendar = (
        db.query(ContentCalendarItem)
        .filter(
            ContentCalendarItem.user_id == user.id,
            ContentCalendarItem.deleted_at.is_(None),
            ContentCalendarItem.scheduled_date >= date.today(),
        )
        .order_by(ContentCalendarItem.scheduled_date.asc())
        .limit(4)
        .all()
    )
    connected_accounts = (
        db.query(SocialAccount)
        .filter(
            SocialAccount.user_id == user.id,
            SocialAccount.deleted_at.is_(None),
            SocialAccount.connection_status == "connected",
        )
        .count()
    )
    mentor_chats = db.query(MentorConversation).filter(MentorConversation.user_id == user.id, MentorConversation.deleted_at.is_(None)).count()
    sub = db.query(Subscription).filter(Subscription.user_id == user.id).first()
    plan = get_plan(sub.plan_code if sub else "free")

    # Compute genuine onboarding completeness %
    checks = [
        bool(interests_count > 0),
        bool(skills_count > 0),
        bool(profile and (profile.education or profile.professional_background)),
        bool(len(goals) > 0),
        bool(profile and profile.camera_preference and profile.camera_preference != "undecided"),
        bool(profile and profile.generated_profile),
    ]
    profile_completeness = round((sum(checks) / len(checks)) * 100)

    # Determine single most helpful recommended next action from REAL user state
    if not profile or not profile.generated_profile:
        next_action = {
            "title": "Complete your Creator Profile",
            "description": "Tell CreatorPilot AI about your interests, skills, and goals so recommendations are grounded in you. Every question is skippable.",
            "cta_label": "Continue onboarding" if (interests_count or skills_count) else "Start onboarding",
            "href": "/onboarding",
            "tag": "Onboarding",
        }
    elif ideas_count == 0:
        next_action = {
            "title": "Explore niches matching your profile",
            "description": "Compare content fields side by side before generating your first batch of 30 personalized ideas.",
            "cta_label": "Open Explore",
            "href": "/app/explore",
            "tag": "Discovery",
        }
    elif scripts_count == 0:
        next_action = {
            "title": "Turn an idea into your first script",
            "description": "Open the Script Workspace to structure a hook, main points, and call to action.",
            "cta_label": "Open Scripts",
            "href": "/app/scripts",
            "tag": "Create",
        }
    else:
        next_action = {
            "title": "Review your upcoming content plan",
            "description": "Keep your workflow calm and steady by scheduling your next draft in the calendar.",
            "cta_label": "Open Calendar",
            "href": "/app/calendar",
            "tag": "Plan",
        }

    # Pull real AI/rule-engine recommendations only if profile was actually generated
    recommendations = []
    if profile and profile.generated_profile:
        gp = profile.generated_profile
        for fmt in (gp.get("suitable_formats") or [])[:2]:
            recommendations.append({
                "kind": "Format",
                "title": fmt.get("format", ""),
                "reason": fmt.get("reason", ""),
                "source_label": "ai_suggestion",
            })
        for plat in (gp.get("recommended_platforms") or [])[:1]:
            recommendations.append({
                "kind": "Platform",
                "title": plat.get("platform", ""),
                "reason": plat.get("reason", ""),
                "source_label": "ai_suggestion",
            })

    return {
        "welcome_name": user.full_name or user.email.split("@")[0],
        "profile_completeness": profile_completeness,
        "onboarding_completed": bool(profile and profile.onboarding_completed),
        "profile_summary": {
            "experience_level": profile.experience_level if profile else "beginner",
            "camera_preference": profile.camera_preference if profile else "undecided",
            "budget_tier": profile.budget_tier if profile else "free",
            "spoken_languages": profile.spoken_languages if profile else [],
            "interests_count": interests_count,
            "skills_count": skills_count,
            "profile_source": profile.profile_source if profile else "not_generated",
        },
        "goals": [
            {"id": g.id, "goal_type": g.goal_type, "title": g.title, "status": g.status}
            for g in goals
        ],
        "next_action": next_action,
        "recent_projects": [
            {
                "id": p.id,
                "title": p.title,
                "format_type": p.format_type,
                "aspect_ratio": p.aspect_ratio,
                "status": p.status,
                "updated_at": p.updated_at.isoformat(),
            }
            for p in projects
        ],
        "calendar_preview": [
            {
                "id": c.id,
                "title": c.title,
                "platform": c.platform,
                "status": c.status,
                "scheduled_date": c.scheduled_date.isoformat(),
            }
            for c in upcoming_calendar
        ],
        "progress": {
            "ideas_count": ideas_count,
            "scripts_count": scripts_count,
            "projects_count": projects_count,
            "connected_accounts_count": connected_accounts,
            "mentor_conversations_count": mentor_chats,
        },
        "recommendations": recommendations,
        "subscription": {
            "plan_code": plan["code"],
            "plan_name": plan["name"],
            "credits_remaining": sub.credits_remaining if sub else plan["credits_per_month"],
            "credits_limit": plan["credits_per_month"],
        },
    }


@router.get("/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(20)
        .all()
    )
    unread = sum(1 for r in rows if not r.is_read)
    return {
        "unread_count": unread,
        "items": [
            {
                "id": r.id,
                "category": r.category,
                "title": r.title,
                "message": r.message,
                "action_url": r.action_url,
                "is_read": r.is_read,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
    }


@router.post("/notifications/read")
def mark_notifications_read(
    payload: NotificationMarkRead,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Notification).filter(Notification.user_id == user.id, Notification.is_read.is_(False))
    if payload.ids:
        q = q.filter(Notification.id.in_(payload.ids))
    updated = q.update({"is_read": True}, synchronize_session=False)
    db.commit()
    return {"updated": updated}


@router.get("/search")
def global_search(
    q: str = Query(..., min_length=1, max_length=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    term = f"%{q.strip()}%"
    categories = (
        db.query(CreatorCategory)
        .filter(
            (CreatorCategory.owner_user_id.is_(None)) | (CreatorCategory.owner_user_id == user.id),
            CreatorCategory.deleted_at.is_(None),
            CreatorCategory.name.ilike(term),
        )
        .limit(5)
        .all()
    )
    niches = (
        db.query(Niche)
        .filter(
            (Niche.owner_user_id.is_(None)) | (Niche.owner_user_id == user.id),
            Niche.deleted_at.is_(None),
            Niche.name.ilike(term),
        )
        .limit(5)
        .all()
    )
    projects = (
        db.query(ContentProject)
        .filter(
            ContentProject.user_id == user.id,
            ContentProject.deleted_at.is_(None),
            ContentProject.title.ilike(term),
        )
        .limit(5)
        .all()
    )
    scripts = (
        db.query(Script)
        .filter(
            Script.user_id == user.id,
            Script.deleted_at.is_(None),
            Script.title.ilike(term),
        )
        .limit(5)
        .all()
    )
    return {
        "results": [
            *[{"type": "category", "title": c.name, "subtitle": c.group_name, "href": "/app/explore"} for c in categories],
            *[{"type": "niche", "title": n.name, "subtitle": "Starter catalog (AI suggestion)", "href": "/app/explore"} for n in niches],
            *[{"type": "project", "title": p.title, "subtitle": p.status, "href": "/app/projects"} for p in projects],
            *[{"type": "script", "title": s.title, "subtitle": s.language, "href": "/app/scripts"} for s in scripts],
        ]
    }
