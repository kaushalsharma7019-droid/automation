"""Read-only / honest workspace overview endpoints for Milestones 2–6 routes.
Returns real DB records (often empty for a new user) plus explicit provider/milestone status.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import (
    AnalyticsRecord,
    BrandKit,
    ContentCalendarItem,
    ContentIdea,
    ContentProject,
    CreatorCategory,
    MentorConversation,
    Niche,
    Script,
    SocialAccount,
    User,
)
from app.providers.registry import get_all_provider_statuses

router = APIRouter(prefix="/api/workspace", tags=["workspace"])


@router.get("/explorer")
def get_explorer_catalog(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    categories = (
        db.query(CreatorCategory)
        .filter(
            (CreatorCategory.owner_user_id.is_(None)) | (CreatorCategory.owner_user_id == user.id),
            CreatorCategory.deleted_at.is_(None),
        )
        .order_by(CreatorCategory.name.asc())
        .all()
    )
    niches = (
        db.query(Niche)
        .filter(
            (Niche.owner_user_id.is_(None)) | (Niche.owner_user_id == user.id),
            Niche.deleted_at.is_(None),
        )
        .all()
    )
    return {
        "categories": [
            {
                "id": c.id,
                "slug": c.slug,
                "name": c.name,
                "description": c.description,
                "group_name": c.group_name,
                "is_custom": c.is_custom,
            }
            for c in categories
        ],
        "niches": [
            {
                "id": n.id,
                "category_id": n.category_id,
                "name": n.name,
                "description": n.description,
                "target_audience": n.target_audience,
                "recommended_formats": n.recommended_formats,
                "useful_skills": n.useful_skills,
                "equipment_needed": n.equipment_needed,
                "creation_difficulty": n.creation_difficulty,
                "beginner_accessibility": n.beginner_accessibility,
                "monetization_options": n.monetization_options,
                "apparent_competitiveness": n.apparent_competitiveness,
                "differentiation_opportunities": n.differentiation_opportunities,
                "what_to_learn_first": n.what_to_learn_first,
                "data_label": n.data_label,
                "source_citation": n.source_citation,
            }
            for n in niches
        ],
    }


@router.get("/overview")
def get_workspace_counts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {
        "ideas_count": db.query(ContentIdea).filter(ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).count(),
        "scripts_count": db.query(Script).filter(Script.user_id == user.id, Script.deleted_at.is_(None)).count(),
        "projects_count": db.query(ContentProject).filter(ContentProject.user_id == user.id, ContentProject.deleted_at.is_(None)).count(),
        "brand_kits_count": db.query(BrandKit).filter(BrandKit.user_id == user.id, BrandKit.deleted_at.is_(None)).count(),
        "calendar_count": db.query(ContentCalendarItem).filter(ContentCalendarItem.user_id == user.id, ContentCalendarItem.deleted_at.is_(None)).count(),
        "analytics_count": db.query(AnalyticsRecord).filter(AnalyticsRecord.user_id == user.id).count(),
        "mentor_conversations_count": db.query(MentorConversation).filter(MentorConversation.user_id == user.id, MentorConversation.deleted_at.is_(None)).count(),
        "social_accounts": [
            {
                "id": s.id,
                "platform": s.platform,
                "account_handle": s.account_handle,
                "connection_status": s.connection_status,
                "granted_scopes": s.granted_scopes,
            }
            for s in db.query(SocialAccount).filter(SocialAccount.user_id == user.id, SocialAccount.deleted_at.is_(None)).all()
        ],
        "providers": get_all_provider_statuses(),
    }
