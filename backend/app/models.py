import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


# 1. users
class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), default="")
    password_hash: Mapped[str | None] = mapped_column(Text, nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(16), default="en")
    font_scale: Mapped[str] = mapped_column(String(16), default="normal")
    high_contrast: Mapped[bool] = mapped_column(Boolean, default=False)
    role: Mapped[str] = mapped_column(String(32), default="creator")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    hard_delete_after: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 2. creator_profiles
class CreatorProfile(Base):
    __tablename__ = "creator_profiles"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True)
    education: Mapped[str] = mapped_column(Text, default="")
    professional_background: Mapped[str] = mapped_column(Text, default="")
    experience_level: Mapped[str] = mapped_column(String(40), default="beginner")
    expertise_summary: Mapped[str] = mapped_column(Text, default="")
    age_range: Mapped[str] = mapped_column(String(40), default="")
    qualification: Mapped[str] = mapped_column(String(160), default="")
    target_audience: Mapped[str] = mapped_column(Text, default="")
    hobbies: Mapped[list] = mapped_column(JSON, default=list)
    personal_experiences: Mapped[str] = mapped_column(Text, default="")
    discussion_topics: Mapped[list] = mapped_column(JSON, default=list)
    spoken_languages: Mapped[list] = mapped_column(JSON, default=list)
    camera_preference: Mapped[str] = mapped_column(String(32), default="undecided")
    available_time_hours_week: Mapped[float | None] = mapped_column(Float, nullable=True)
    budget_tier: Mapped[str] = mapped_column(String(32), default="free")
    preferred_platforms: Mapped[list] = mapped_column(JSON, default=list)
    preferred_formats: Mapped[list] = mapped_column(JSON, default=list)
    onboarding_step: Mapped[str] = mapped_column(String(32), default="interests")
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    onboarding_skipped_steps: Mapped[list] = mapped_column(JSON, default=list)
    generated_profile: Mapped[dict] = mapped_column(JSON, default=dict)
    profile_source: Mapped[str] = mapped_column(String(32), default="not_generated")
    profile_generated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 3. user_interests
class UserInterest(Base):
    __tablename__ = "user_interests"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(80), default="general")
    intensity: Mapped[str] = mapped_column(String(32), default="interested")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 4. skills
class Skill(Base):
    __tablename__ = "skills"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    proficiency: Mapped[str] = mapped_column(String(32), default="beginner")
    source: Mapped[str] = mapped_column(String(40), default="manual")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 5. creator_goals
class CreatorGoal(Base):
    __tablename__ = "creator_goals"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    goal_type: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    target_date: Mapped[datetime | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 6. creator_categories
class CreatorCategory(Base):
    __tablename__ = "creator_categories"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    owner_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    slug: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    group_name: Mapped[str] = mapped_column(String(80), default="General")
    is_custom: Mapped[bool] = mapped_column(Boolean, default=False)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 7. niches
class Niche(Base):
    __tablename__ = "niches"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    category_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("creator_categories.id", ondelete="SET NULL"), nullable=True, index=True)
    owner_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    target_audience: Mapped[str] = mapped_column(Text, default="")
    recommended_formats: Mapped[list] = mapped_column(JSON, default=list)
    useful_skills: Mapped[list] = mapped_column(JSON, default=list)
    equipment_needed: Mapped[str] = mapped_column(Text, default="")
    creation_difficulty: Mapped[str] = mapped_column(String(40), default="moderate")
    beginner_accessibility: Mapped[str] = mapped_column(String(40), default="moderate")
    monetization_options: Mapped[list] = mapped_column(JSON, default=list)
    apparent_competitiveness: Mapped[str] = mapped_column(String(40), default="moderate")
    differentiation_opportunities: Mapped[list] = mapped_column(JSON, default=list)
    what_to_learn_first: Mapped[list] = mapped_column(JSON, default=list)
    data_label: Mapped[str] = mapped_column(String(32), default="ai_suggestion")
    source_citation: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 8. content_ideas
class ContentIdea(Base):
    __tablename__ = "content_ideas"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    niche_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("niches.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(260), nullable=False)
    topic_description: Mapped[str] = mapped_column(Text, default="")
    target_audience: Mapped[str] = mapped_column(Text, default="")
    value_rationale: Mapped[str] = mapped_column(Text, default="")
    recommended_format: Mapped[str] = mapped_column(String(80), default="")
    suggested_platform: Mapped[str] = mapped_column(String(80), default="")
    opening_hook: Mapped[str] = mapped_column(Text, default="")
    estimated_duration: Mapped[str] = mapped_column(String(40), default="")
    difficulty: Mapped[str] = mapped_column(String(40), default="beginner")
    style: Mapped[str] = mapped_column(String(60), default="Educational")
    required_resources: Mapped[list] = mapped_column(JSON, default=list)
    thumbnail_concept: Mapped[str] = mapped_column(Text, default="")
    follow_up_topics: Mapped[list] = mapped_column(JSON, default=list)
    data_label: Mapped[str] = mapped_column(String(32), default="ai_suggestion")
    status: Mapped[str] = mapped_column(String(24), default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 9. saved_ideas
class SavedIdea(Base):
    __tablename__ = "saved_ideas"
    __table_args__ = (UniqueConstraint("user_id", "idea_id", name="uq_saved_ideas_user_idea"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    idea_id: Mapped[str] = mapped_column(String(36), ForeignKey("content_ideas.id", ondelete="CASCADE"))
    is_favourite: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# 10. scripts
class Script(Base):
    __tablename__ = "scripts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    idea_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("content_ideas.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(260), nullable=False)
    script_type: Mapped[str] = mapped_column(String(60), default="short_form")
    language: Mapped[str] = mapped_column(String(32), default="en")
    tone: Mapped[str] = mapped_column(String(60), default="Conversational")
    target_duration_sec: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sections: Mapped[dict] = mapped_column(JSON, default=dict)
    full_text: Mapped[str] = mapped_column(Text, default="")
    fact_check_flags: Mapped[list] = mapped_column(JSON, default=list)
    sources: Mapped[list] = mapped_column(JSON, default=list)
    current_version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 11. script_versions
class ScriptVersion(Base):
    __tablename__ = "script_versions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    script_id: Mapped[str] = mapped_column(String(36), ForeignKey("scripts.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    change_summary: Mapped[str] = mapped_column(Text, default="")
    sections: Mapped[dict] = mapped_column(JSON, default=dict)
    full_text: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# 12. content_projects
class ContentProject(Base):
    __tablename__ = "content_projects"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    script_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("scripts.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(260), nullable=False)
    format_type: Mapped[str] = mapped_column(String(60), default="talking_head")
    aspect_ratio: Mapped[str] = mapped_column(String(16), default="9:16")
    status: Mapped[str] = mapped_column(String(32), default="draft")
    timeline_state: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 13. project_scenes
class ProjectScene(Base):
    __tablename__ = "project_scenes"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    project_id: Mapped[str] = mapped_column(String(36), ForeignKey("content_projects.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    order_index: Mapped[int] = mapped_column(Integer, default=0)
    title: Mapped[str] = mapped_column(String(200), default="")
    duration_sec: Mapped[float] = mapped_column(Float, default=5.0)
    start_sec: Mapped[float] = mapped_column(Float, default=0.0)
    end_sec: Mapped[float] = mapped_column(Float, default=5.0)
    visual_asset_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    narration_text: Mapped[str] = mapped_column(Text, default="")
    subtitle_text: Mapped[str] = mapped_column(Text, default="")
    transition: Mapped[str] = mapped_column(String(40), default="none")
    overlays: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 14. uploaded_media
class UploadedMedia(Base):
    __tablename__ = "uploaded_media"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    project_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("content_projects.id", ondelete="SET NULL"), nullable=True)
    purpose: Mapped[str] = mapped_column(String(48), default="media")
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(Text, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    license_type: Mapped[str] = mapped_column(String(80), default="user_owned")
    license_permits_export: Mapped[bool] = mapped_column(Boolean, default=True)
    attribution_text: Mapped[str] = mapped_column(Text, default="")
    source_name: Mapped[str] = mapped_column(String(120), default="user_upload")
    is_ai_generated: Mapped[bool] = mapped_column(Boolean, default=False)
    consent_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    consent_confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    derived_summary: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 15. generated_assets
class GeneratedAsset(Base):
    __tablename__ = "generated_assets"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    project_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("content_projects.id", ondelete="SET NULL"), nullable=True)
    asset_type: Mapped[str] = mapped_column(String(48), nullable=False)
    provider: Mapped[str] = mapped_column(String(80), nullable=False)
    storage_key: Mapped[str] = mapped_column(Text, default="")
    license_type: Mapped[str] = mapped_column(String(80), default="provider_generated")
    license_permits_export: Mapped[bool] = mapped_column(Boolean, default=True)
    attribution_text: Mapped[str] = mapped_column(Text, default="")
    is_ai_generated: Mapped[bool] = mapped_column(Boolean, default=True)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 16. video_exports
class VideoExport(Base):
    __tablename__ = "video_exports"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    project_id: Mapped[str] = mapped_column(String(36), ForeignKey("content_projects.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(32), default="queued")
    aspect_ratio: Mapped[str] = mapped_column(String(16), default="9:16")
    resolution: Mapped[str] = mapped_column(String(24), default="1080p")
    fps: Mapped[int] = mapped_column(Integer, default=30)
    preset: Mapped[str] = mapped_column(String(64), default="youtube_shorts")
    progress_percent: Mapped[int] = mapped_column(Integer, default=0)
    output_storage_key: Mapped[str] = mapped_column(Text, default="")
    output_validated: Mapped[bool] = mapped_column(Boolean, default=False)
    error_message: Mapped[str] = mapped_column(Text, default="")
    ffmpeg_log: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


# 17. social_accounts
class SocialAccount(Base):
    __tablename__ = "social_accounts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    platform: Mapped[str] = mapped_column(String(32), nullable=False)
    account_handle: Mapped[str] = mapped_column(String(120), default="")
    external_account_id: Mapped[str] = mapped_column(String(160), default="")
    connection_status: Mapped[str] = mapped_column(String(32), default="disconnected")
    encrypted_access_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    encrypted_refresh_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    granted_scopes: Mapped[list] = mapped_column(JSON, default=list)
    token_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 18. published_content
class PublishedContent(Base):
    __tablename__ = "published_content"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    project_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("content_projects.id", ondelete="SET NULL"), nullable=True)
    social_account_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("social_accounts.id", ondelete="SET NULL"), nullable=True)
    platform: Mapped[str] = mapped_column(String(32), nullable=False)
    publish_mode: Mapped[str] = mapped_column(String(32), default="manual")
    status: Mapped[str] = mapped_column(String(32), default="draft")
    external_post_id: Mapped[str] = mapped_column(String(160), default="")
    external_url: Mapped[str] = mapped_column(Text, default="")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    platform_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 19. analytics
class AnalyticsRecord(Base):
    __tablename__ = "analytics"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    published_content_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("published_content.id", ondelete="SET NULL"), nullable=True)
    platform: Mapped[str] = mapped_column(String(32), nullable=False)
    data_source: Mapped[str] = mapped_column(String(32), default="manual_entry")
    metric_date: Mapped[datetime] = mapped_column(Date, nullable=False)
    views: Mapped[int] = mapped_column(Integer, default=0)
    watch_time_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    avg_retention_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    likes: Mapped[int] = mapped_column(Integer, default=0)
    comments: Mapped[int] = mapped_column(Integer, default=0)
    shares: Mapped[int] = mapped_column(Integer, default=0)
    impressions: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ctr_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    followers_delta: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# 20. content_calendar
class ContentCalendarItem(Base):
    __tablename__ = "content_calendar"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    script_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("scripts.id", ondelete="SET NULL"), nullable=True)
    project_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("content_projects.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    platform: Mapped[str] = mapped_column(String(60), default="")
    status: Mapped[str] = mapped_column(String(24), default="planned")
    scheduled_date: Mapped[datetime] = mapped_column(Date, nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="")
    reminder_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 21. mentor_conversations
class MentorConversation(Base):
    __tablename__ = "mentor_conversations"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(200), default="New conversation")
    mode: Mapped[str] = mapped_column(String(24), default="beginner")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 22. mentor_messages
class MentorMessage(Base):
    __tablename__ = "mentor_messages"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    conversation_id: Mapped[str] = mapped_column(String(36), ForeignKey("mentor_conversations.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(24), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    is_saved: Mapped[bool] = mapped_column(Boolean, default=False)
    source_label: Mapped[str] = mapped_column(String(32), default="ai_suggestion")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# 23. learning_progress
class LearningProgress(Base):
    __tablename__ = "learning_progress"
    __table_args__ = (UniqueConstraint("user_id", "module_key", name="uq_learning_user_module"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    module_key: Mapped[str] = mapped_column(String(80), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="not_started")
    notes: Mapped[str] = mapped_column(Text, default="")
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


# 24. brand_kits
class BrandKit(Base):
    __tablename__ = "brand_kits"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    channel_name: Mapped[str] = mapped_column(String(120), default="")
    tagline: Mapped[str] = mapped_column(String(240), default="")
    primary_color: Mapped[str] = mapped_column(String(20), default="#6257E8")
    secondary_color: Mapped[str] = mapped_column(String(20), default="#16B8A6")
    font_family: Mapped[str] = mapped_column(String(80), default="Inter")
    tone_notes: Mapped[str] = mapped_column(Text, default="")
    logo_concept: Mapped[str] = mapped_column(Text, default="")
    banner_concept: Mapped[str] = mapped_column(Text, default="")
    similarity_warning: Mapped[str] = mapped_column(Text, default="")
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 25. notifications
class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    category: Mapped[str] = mapped_column(String(40), default="system")
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    action_url: Mapped[str] = mapped_column(String(255), default="")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# 26. subscriptions
class Subscription(Base):
    __tablename__ = "subscriptions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True)
    plan_code: Mapped[str] = mapped_column(String(32), default="free")
    status: Mapped[str] = mapped_column(String(32), default="active")
    credits_remaining: Mapped[int] = mapped_column(Integer, default=50)
    current_period_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    current_period_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


# 27. usage_records
class UsageRecord(Base):
    __tablename__ = "usage_records"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    feature: Mapped[str] = mapped_column(String(80), nullable=False)
    provider: Mapped[str] = mapped_column(String(80), nullable=False)
    credits_used: Mapped[float] = mapped_column(Float, default=0.0)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# =====================================================================
# SRD v2 Core Loop Entities (Platform Adaptation, Publishing, Retention)
# =====================================================================

# 28. platform_profiles
class PlatformProfile(Base):
    __tablename__ = "platform_profiles"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    supported_assets: Mapped[list] = mapped_column(JSON, default=list)
    aspect_ratios: Mapped[list] = mapped_column(JSON, default=list)
    max_duration_sec: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_caption_chars: Mapped[int] = mapped_column(Integer, default=2200)
    tone_guidance: Mapped[str] = mapped_column(Text, default="")
    audience_summary: Mapped[str] = mapped_column(Text, default="")
    hashtag_rules: Mapped[str] = mapped_column(Text, default="")
    style_adaptation_rule: Mapped[str] = mapped_column(Text, default="")
    insight_level: Mapped[str] = mapped_column(String(24), default="basic")
    eligibility_notes: Mapped[str] = mapped_column(Text, default="")
    monetization_paths: Mapped[list] = mapped_column(JSON, default=list)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


# 29. platform_variants
class PlatformVariant(Base):
    __tablename__ = "platform_variants"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    project_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("content_projects.id", ondelete="SET NULL"), nullable=True, index=True)
    script_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("scripts.id", ondelete="SET NULL"), nullable=True)
    platform_code: Mapped[str] = mapped_column(String(32), nullable=False)
    asset_type: Mapped[str] = mapped_column(String(24), default="video")
    source_style: Mapped[str] = mapped_column(String(48), default="Educational")
    language: Mapped[str] = mapped_column(String(24), default="en")
    aspect_ratio: Mapped[str] = mapped_column(String(16), default="9:16")
    title: Mapped[str] = mapped_column(String(260), default="")
    caption: Mapped[str] = mapped_column(Text, default="")
    hashtags: Mapped[list] = mapped_column(JSON, default=list)
    cta_line: Mapped[str] = mapped_column(Text, default="")
    adaptation_reason: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(24), default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# 30. publish_jobs
class PublishJob(Base):
    __tablename__ = "publish_jobs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    variant_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("platform_variants.id", ondelete="SET NULL"), nullable=True)
    platform_code: Mapped[str] = mapped_column(String(32), nullable=False)
    publish_mode: Mapped[str] = mapped_column(String(32), default="manual_fallback")
    status: Mapped[str] = mapped_column(String(24), default="ready_manual")
    scheduled_for: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[str] = mapped_column(Text, default="")
    platform_post_url: Mapped[str] = mapped_column(Text, default="")
    user_confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


# 31. video_retention
class VideoRetention(Base):
    __tablename__ = "video_retention"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    project_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("content_projects.id", ondelete="SET NULL"), nullable=True)
    platform_code: Mapped[str] = mapped_column(String(32), nullable=False)
    data_source: Mapped[str] = mapped_column(String(32), default="manual_entry")
    insight_level: Mapped[str] = mapped_column(String(24), default="approximate")
    curve_points: Mapped[list] = mapped_column(JSON, default=list)
    steepest_drop_second: Mapped[float | None] = mapped_column(Float, nullable=True)
    steepest_drop_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    weak_scene_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    weak_scene_title: Mapped[str] = mapped_column(String(220), default="")
    suggested_fix: Mapped[str] = mapped_column(Text, default="")
    next_video_lesson: Mapped[str] = mapped_column(Text, default="")
    applied_to_next_video: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
