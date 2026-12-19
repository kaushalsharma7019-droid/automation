"""CreatorPilot AI — SRD v2 Core Loop API.
Implements the 6-platform loop (YouTube, YouTube Shorts, Instagram, Facebook, LinkedIn, X):
- Platform profiles (TikTok excluded per SRD v2 — unavailable in India)
- One master video/photo/post -> 6 adapted platform variants with style preservation & reasons
- Per-platform isolated publish queue with official API check + manual publish confirmation
- Retention curve analyzer -> steepest drop-off mapped to exact project_scene (start_sec..end_sec)
- Concrete scene fixes & reusable lessons carried into the next video
- In-house engines health check (FFmpeg, Voice, Captions, Trends, Analytics, Publisher)
"""

import shutil
from datetime import datetime, timezone
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import (
    ContentProject,
    PlatformProfile,
    PlatformVariant,
    ProjectScene,
    PublishJob,
    Script,
    User,
    VideoRetention,
)
from app.providers.ai import AIProvider

router = APIRouter(prefix="/api/v2", tags=["srd-v2-loop"])

DEFAULT_PLATFORMS: list[dict[str, Any]] = [
    {
        "code": "youtube",
        "name": "YouTube (Long-Form)",
        "supported_assets": ["video", "post"],
        "aspect_ratios": ["16:9"],
        "max_duration_sec": 3600,
        "max_caption_chars": 5000,
        "tone_guidance": "Clear, structured, curiosity-driven hook with full explanation depth.",
        "audience_summary": "Search & intent-driven viewers willing to watch deeper explanations.",
        "hashtag_rules": "3–5 focused topic hashtags in description; title stays keyword-clear.",
        "style_adaptation_rule": "Keep the chosen style intact with richer examples and clear chapter pacing.",
        "insight_level": "exact",
        "eligibility_notes": "Official YouTube Data/Analytics API requires Google OAuth; unverified API projects may limit uploads to private until audited.",
        "monetization_paths": [
            "YouTube Partner Program (ad revenue — subject to current official eligibility thresholds)",
            "Channel memberships, digital guides, workshops, or disclosed affiliate links",
        ],
    },
    {
        "code": "youtube_shorts",
        "name": "YouTube Shorts",
        "supported_assets": ["video"],
        "aspect_ratios": ["9:16"],
        "max_duration_sec": 60,
        "max_caption_chars": 200,
        "tone_guidance": "Immediate hook in first 2 seconds; punchy single-takeaway pacing.",
        "audience_summary": "Fast-scrolling mobile viewers discovering new creators and topics.",
        "hashtag_rules": "Include #Shorts plus 2–3 tight topic tags.",
        "style_adaptation_rule": "Tighten the chosen style into one sharp hook, core beat, and crisp payoff.",
        "insight_level": "exact",
        "eligibility_notes": "Requires verified Google OAuth for API upload; manual MP4/WebM upload works anytime.",
        "monetization_paths": [
            "YouTube Partner Program Shorts ad-sharing pool (official eligibility required)",
            "Bridge viewers to long-form videos, products, or newsletter",
        ],
    },
    {
        "code": "instagram",
        "name": "Instagram (Reels & Posts)",
        "supported_assets": ["video", "photo", "post"],
        "aspect_ratios": ["9:16", "1:1", "4:5"],
        "max_duration_sec": 90,
        "max_caption_chars": 2200,
        "tone_guidance": "Visual-first, relatable, save-worthy captions with scannable line breaks.",
        "audience_summary": "Discovery + community audience drawn to clean visuals, carousels, and Reels.",
        "hashtag_rules": "5–8 niche-relevant hashtags (avoid spammy unrelated tags).",
        "style_adaptation_rule": "Keep energy conversational and visual; convert lists into carousel/photo slides.",
        "insight_level": "approximate",
        "eligibility_notes": "Instagram Graph API requires Meta App Review + Business/Creator account linked to a Facebook Page.",
        "monetization_paths": [
            "Eligible creator bonuses / subscriptions (availability varies by region)",
            "Brand collaborations (disclosed), services, or digital templates",
        ],
    },
    {
        "code": "facebook",
        "name": "Facebook (Reels, Photos & Posts)",
        "supported_assets": ["video", "photo", "post"],
        "aspect_ratios": ["9:16", "16:9", "1:1"],
        "max_duration_sec": 120,
        "max_caption_chars": 2200,
        "tone_guidance": "Clear, warm, shareable language suitable for broad family/community feeds.",
        "audience_summary": "Regional & community-driven audiences who engage with relatable explainers and shares.",
        "hashtag_rules": "2–4 simple hashtags max.",
        "style_adaptation_rule": "Explain plainly with context; keep humor friendly and widely understandable.",
        "insight_level": "approximate",
        "eligibility_notes": "Requires Meta App Review and Page access token; personal profile posting is not supported by official API.",
        "monetization_paths": [
            "In-stream ads / Stars / Content Monetization programs (only where account is officially invited/eligible)",
            "Local business leads or community-driven offerings",
        ],
    },
    {
        "code": "linkedin",
        "name": "LinkedIn (Videos, Carousels & Posts)",
        "supported_assets": ["video", "photo", "post"],
        "aspect_ratios": ["1:1", "4:5", "16:9"],
        "max_duration_sec": 180,
        "max_caption_chars": 3000,
        "tone_guidance": "Polished, practical, insight-led; clear opening line before 'see more'.",
        "audience_summary": "Professionals, students, founders, and hiring managers looking for useful lessons.",
        "hashtag_rules": "3–5 professional industry tags.",
        "style_adaptation_rule": "Keep the core style recognizable but more structured and professional (e.g., light humor only).",
        "insight_level": "basic",
        "eligibility_notes": "Requires approved LinkedIn OAuth app (`w_member_social` / org permissions).",
        "monetization_paths": [
            "High-trust inbound leads: freelancing, consulting, coaching, or SaaS customers",
            "Newsletter growth, workshops, and speaking invitations",
        ],
    },
    {
        "code": "x",
        "name": "X (Posts, Threads & Clips)",
        "supported_assets": ["video", "photo", "post"],
        "aspect_ratios": ["16:9", "1:1"],
        "max_duration_sec": 140,
        "max_caption_chars": 280,
        "tone_guidance": "Sharp, concise, opinionated-yet-honest; zero fluff.",
        "audience_summary": "Fast readers, tech/news/business builders, and real-time discussions.",
        "hashtag_rules": "0–2 concise hashtags max so the post reads naturally.",
        "style_adaptation_rule": "Distill the chosen style down to one punchy takeaway fitting within 280 characters.",
        "insight_level": "basic",
        "eligibility_notes": "Requires approved X developer API tier (paid access may apply for posting).",
        "monetization_paths": [
            "Creator ad-share / subscriptions (subject to current official X eligibility & country rules)",
            "Direct audience funnel to newsletters, products, or YouTube channel",
        ],
    },
]


def seed_platform_profiles(db: Session) -> None:
    if db.query(PlatformProfile).first():
        return
    for p in DEFAULT_PLATFORMS:
        db.add(PlatformProfile(**p))
    db.commit()


def _is_platform_api_configured(code: str) -> bool:
    s = get_settings()
    if code in ("youtube", "youtube_shorts"):
        return bool(s.youtube_client_id and s.youtube_client_secret)
    if code in ("instagram", "facebook"):
        return bool(s.instagram_app_id and s.instagram_app_secret)
    return False


def _adapt_text_for_platform(
    profile: PlatformProfile,
    master_title: str,
    master_text: str,
    source_style: str,
    asset_type: str,
    language: str,
) -> dict[str, Any]:
    clean_body = master_text.strip()
    first_line = clean_body.split("\n")[0].strip()[:140] or master_title
    tag_base = "".join(ch for ch in master_title.split()[0] if ch.isalnum()) or "Creator"

    if profile.code == "youtube":
        title = master_title[:95]
        caption = f"{master_title}\n\n{clean_body[:1400]}\n\nNote: Original {source_style.lower()} breakdown in {language.upper()}."
        hashtags = [f"#{tag_base}", "#Explainer", "#CreatorPilot"]
        cta = "Subscribe for practical breakdowns and comment which question you want answered next."
        reason = f"Expanded with structured description for search-driven YouTube viewers while keeping your '{source_style}' tone."
    elif profile.code == "youtube_shorts":
        title = f"{master_title[:70]} #Shorts"
        caption = f"{first_line[:135]}"
        hashtags = ["#Shorts", f"#{tag_base}", "#QuickTip"]
        cta = "Save this Short and watch the full walkthrough on the channel."
        reason = f"Compressed to a fast 9:16 mobile hook preserving your '{source_style}' angle for Shorts scrolling."
    elif profile.code == "instagram":
        title = master_title[:80]
        caption = (
            f"{first_line}\n\n"
            f"{clean_body[:900]}\n\n"
            f"Format: {asset_type.title()} · Style: {source_style}"
        )
        hashtags = [f"#{tag_base}", "#LearnOnInstagram", "#ContentCreator", "#PracticalTips", "#CreatorJourney"]
        cta = "Save this post for later and share it with one friend who needs this."
        reason = f"Formatted with scannable line breaks & save-first CTA suited for Instagram {asset_type} discovery."
    elif profile.code == "facebook":
        title = master_title[:90]
        caption = f"{master_title}\n\n{clean_body[:1000]}"
        hashtags = [f"#{tag_base}", "#Learning", "#Community"]
        cta = "What has been your experience with this? Share in the comments."
        reason = f"Broadened tone for warm community sharing on Facebook while keeping your '{source_style}' perspective."
    elif profile.code == "linkedin":
        title = master_title[:100]
        style_note = "toned down humor into crisp professional insight" if source_style.lower() == "humorous" else f"structured your '{source_style}' voice for professionals"
        caption = (
            f"{first_line}\n\n"
            f"Here is the practical takeaway:\n{clean_body[:1200]}\n\n"
            "Keep it honest, repeatable, and grounded in real work."
        )
        hashtags = [f"#{tag_base}", "#Learning", "#Productivity", "#CreatorEconomy"]
        cta = "How are you approaching this in your own work? Happy to compare notes below."
        reason = f"Adapted for LinkedIn's professional feed: {style_note}."
    else:  # 'x'
        title = master_title[:65]
        short = first_line[:175]
        cta = "Agree or would you do it differently?"
        caption = f"{short}\n\n{cta}"[:270]
        hashtags = [f"#{tag_base}"]
        reason = f"Distilled into a sharp <280-char post preserving your '{source_style}' voice for X."

    return {
        "aspect_ratio": profile.aspect_ratios[0] if profile.aspect_ratios else "9:16",
        "title": title,
        "caption": caption,
        "hashtags": hashtags,
        "cta_line": cta,
        "adaptation_reason": reason,
    }


@router.get("/platforms")
def list_platform_profiles(db: Session = Depends(get_db)):
    seed_platform_profiles(db)
    rows = db.query(PlatformProfile).all()
    order = {p["code"]: i for i, p in enumerate(DEFAULT_PLATFORMS)}
    rows.sort(key=lambda r: order.get(r.code, 99))
    return {
        "platforms": [
            {
                "code": r.code,
                "name": r.name,
                "supported_assets": r.supported_assets,
                "aspect_ratios": r.aspect_ratios,
                "max_duration_sec": r.max_duration_sec,
                "max_caption_chars": r.max_caption_chars,
                "tone_guidance": r.tone_guidance,
                "audience_summary": r.audience_summary,
                "hashtag_rules": r.hashtag_rules,
                "style_adaptation_rule": r.style_adaptation_rule,
                "insight_level": r.insight_level,
                "eligibility_notes": r.eligibility_notes,
                "monetization_paths": r.monetization_paths,
                "api_configured": _is_platform_api_configured(r.code),
            }
            for r in rows
        ],
        "excluded_platforms": [
            {"name": "TikTok", "reason": "Excluded per SRD v2 — not available in India."}
        ],
        "monetization_disclaimer": (
            "Monetization paths depend strictly on each platform's current official eligibility rules. "
            "CreatorPilot AI never guarantees income, views, or approvals."
        ),
    }


class GenerateVariantsRequest(BaseModel):
    project_id: Optional[str] = None
    script_id: Optional[str] = None
    master_title: str = Field(..., min_length=1, max_length=240)
    master_text: str = Field(..., min_length=1, max_length=15000)
    asset_type: Literal["video", "photo", "post"] = "video"
    source_style: str = "Educational"
    language: str = "en"


@router.post("/variants/generate", status_code=status.HTTP_201_CREATED)
async def generate_platform_variants(
    payload: GenerateVariantsRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    seed_platform_profiles(db)
    profiles = db.query(PlatformProfile).all()
    order = {p["code"]: i for i, p in enumerate(DEFAULT_PLATFORMS)}
    profiles.sort(key=lambda r: order.get(r.code, 99))

    created = []
    for prof in profiles:
        adapted = _adapt_text_for_platform(
            profile=prof,
            master_title=payload.master_title,
            master_text=payload.master_text,
            source_style=payload.source_style,
            asset_type=payload.asset_type,
            language=payload.language,
        )
        # Fallback asset type if platform doesn't support requested asset natively (e.g. Shorts = video)
        effective_asset = payload.asset_type if payload.asset_type in (prof.supported_assets or []) else prof.supported_assets[0]
        row = PlatformVariant(
            user_id=user.id,
            project_id=payload.project_id,
            script_id=payload.script_id,
            platform_code=prof.code,
            asset_type=effective_asset,
            source_style=payload.source_style,
            language=payload.language,
            aspect_ratio=adapted["aspect_ratio"],
            title=adapted["title"],
            caption=adapted["caption"],
            hashtags=adapted["hashtags"],
            cta_line=adapted["cta_line"],
            adaptation_reason=adapted["adaptation_reason"],
            status="draft",
        )
        db.add(row)
        created.append(row)

    db.commit()
    for c in created:
        db.refresh(c)

    return {
        "generated_count": len(created),
        "items": [
            {
                "id": v.id,
                "platform_code": v.platform_code,
                "asset_type": v.asset_type,
                "source_style": v.source_style,
                "language": v.language,
                "aspect_ratio": v.aspect_ratio,
                "title": v.title,
                "caption": v.caption,
                "hashtags": v.hashtags,
                "cta_line": v.cta_line,
                "adaptation_reason": v.adaptation_reason,
                "status": v.status,
                "project_id": v.project_id,
                "script_id": v.script_id,
            }
            for v in created
        ],
    }


@router.get("/variants")
def list_variants(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(PlatformVariant)
        .filter(PlatformVariant.user_id == user.id, PlatformVariant.deleted_at.is_(None))
        .order_by(PlatformVariant.created_at.desc())
        .limit(60)
        .all()
    )
    return {
        "items": [
            {
                "id": v.id,
                "platform_code": v.platform_code,
                "asset_type": v.asset_type,
                "source_style": v.source_style,
                "language": v.language,
                "aspect_ratio": v.aspect_ratio,
                "title": v.title,
                "caption": v.caption,
                "hashtags": v.hashtags,
                "cta_line": v.cta_line,
                "adaptation_reason": v.adaptation_reason,
                "status": v.status,
                "project_id": v.project_id,
                "script_id": v.script_id,
                "updated_at": v.updated_at.isoformat(),
            }
            for v in rows
        ]
    }


class UpdateVariantRequest(BaseModel):
    title: Optional[str] = None
    caption: Optional[str] = None
    hashtags: Optional[list[str]] = None
    cta_line: Optional[str] = None
    status: Optional[Literal["draft", "reviewed", "ready_manual"]] = None


@router.put("/variants/{variant_id}")
def update_variant(
    variant_id: str,
    payload: UpdateVariantRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(PlatformVariant)
        .filter(PlatformVariant.id == variant_id, PlatformVariant.user_id == user.id, PlatformVariant.deleted_at.is_(None))
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variant not found.")
    for field in ("title", "caption", "hashtags", "cta_line", "status"):
        val = getattr(payload, field)
        if val is not None:
            setattr(row, field, val)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "title": row.title, "caption": row.caption, "hashtags": row.hashtags, "status": row.status}


class QueuePublishJobRequest(BaseModel):
    variant_id: str
    scheduled_for: Optional[datetime] = None


@router.post("/publish-jobs", status_code=status.HTTP_201_CREATED)
def queue_publish_job(
    payload: QueuePublishJobRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    variant = (
        db.query(PlatformVariant)
        .filter(PlatformVariant.id == payload.variant_id, PlatformVariant.user_id == user.id, PlatformVariant.deleted_at.is_(None))
        .first()
    )
    if not variant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variant not found.")

    api_ready = _is_platform_api_configured(variant.platform_code)
    mode = "official_api" if api_ready else "manual_fallback"
    job_status = "scheduled" if (api_ready and payload.scheduled_for) else "ready_manual"
    msg = (
        ""
        if api_ready
        else f"Official {variant.platform_code} API is not configured. Ready for copy-paste manual publishing (never marked published without confirmation)."
    )
    job = PublishJob(
        user_id=user.id,
        variant_id=variant.id,
        platform_code=variant.platform_code,
        publish_mode=mode,
        status=job_status,
        scheduled_for=payload.scheduled_for,
        error_message=msg,
    )
    variant.status = "ready_manual" if not api_ready else "reviewed"
    db.add(job)
    db.commit()
    db.refresh(job)
    return {
        "id": job.id,
        "platform_code": job.platform_code,
        "publish_mode": job.publish_mode,
        "status": job.status,
        "error_message": job.error_message,
    }


@router.get("/publish-jobs")
def list_publish_jobs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    jobs = (
        db.query(PublishJob)
        .filter(PublishJob.user_id == user.id)
        .order_by(PublishJob.created_at.desc())
        .limit(50)
        .all()
    )
    variant_ids = [j.variant_id for j in jobs if j.variant_id]
    variants = {v.id: v for v in db.query(PlatformVariant).filter(PlatformVariant.id.in_(variant_ids)).all()} if variant_ids else {}
    return {
        "items": [
            {
                "id": j.id,
                "variant_id": j.variant_id,
                "variant_title": variants[j.variant_id].title if j.variant_id in variants else "",
                "variant_caption": variants[j.variant_id].caption if j.variant_id in variants else "",
                "platform_code": j.platform_code,
                "publish_mode": j.publish_mode,
                "status": j.status,
                "error_message": j.error_message,
                "platform_post_url": j.platform_post_url,
                "user_confirmed_at": j.user_confirmed_at.isoformat() if j.user_confirmed_at else None,
                "created_at": j.created_at.isoformat(),
            }
            for j in jobs
        ]
    }


class ConfirmManualPublishRequest(BaseModel):
    platform_post_url: str = Field(default="", max_length=500)


@router.post("/publish-jobs/{job_id}/confirm-manual")
def confirm_manual_publish(
    job_id: str,
    payload: ConfirmManualPublishRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(PublishJob).filter(PublishJob.id == job_id, PublishJob.user_id == user.id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Publish job not found.")
    job.status = "published"
    job.platform_post_url = payload.platform_post_url.strip()
    job.user_confirmed_at = datetime.now(timezone.utc)
    if job.variant_id:
        v = db.query(PlatformVariant).filter(PlatformVariant.id == job.variant_id).first()
        if v:
            v.status = "published"
    db.commit()
    return {"id": job.id, "status": job.status, "platform_post_url": job.platform_post_url}


class RetentionPoint(BaseModel):
    second_offset: float = Field(..., ge=0)
    retention_pct: float = Field(..., ge=0, le=100)


class AnalyzeRetentionRequest(BaseModel):
    project_id: Optional[str] = None
    platform_code: str = "youtube"
    data_source: Literal["youtube_api", "manual_entry", "csv_import"] = "manual_entry"
    curve_points: list[RetentionPoint] = Field(..., min_length=2)


@router.post("/retention/analyze", status_code=status.HTTP_201_CREATED)
def analyze_retention_to_scene(
    payload: AnalyzeRetentionRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    seed_platform_profiles(db)
    prof = db.query(PlatformProfile).filter(PlatformProfile.code == payload.platform_code).first()
    insight_level = prof.insight_level if prof else "approximate"

    pts = sorted(payload.curve_points, key=lambda p: p.second_offset)
    max_drop = -1.0
    drop_sec = pts[0].second_offset
    for i in range(1, len(pts)):
        drop = pts[i - 1].retention_pct - pts[i].retention_pct
        if drop > max_drop:
            max_drop = drop
            drop_sec = pts[i].second_offset
    max_drop = max(0.0, round(max_drop, 1))

    # Map steepest drop-off second directly to the matching project_scene (CL-ANA-3)
    weak_scene = None
    weak_scene_title = ""
    if payload.project_id:
        scenes = (
            db.query(ProjectScene)
            .filter(
                ProjectScene.project_id == payload.project_id,
                ProjectScene.user_id == user.id,
                ProjectScene.deleted_at.is_(None),
            )
            .order_by(ProjectScene.order_index.asc())
            .all()
        )
        running = 0.0
        for sc in scenes:
            s_start = sc.start_sec if sc.end_sec > sc.start_sec else running
            s_end = sc.end_sec if sc.end_sec > sc.start_sec else running + max(1.0, sc.duration_sec)
            running = s_end
            if s_start <= drop_sec <= s_end:
                weak_scene = sc
                weak_scene_title = f"Scene {sc.order_index}: {sc.title} ({s_start:.0f}s–{s_end:.0f}s)"
                break
        if not weak_scene and scenes:
            weak_scene = scenes[-1]
            weak_scene_title = f"Scene {weak_scene.order_index}: {weak_scene.title}"

    # Concrete fix tied strictly to computed facts (SRD v2 CL-IMP-1)
    if drop_sec <= 5:
        fix = f"Steepest drop ({max_drop} pts) happened at {drop_sec:.0f}s — right in the opening hook. Cut any slow greeting and show the main outcome or question in the first 2 seconds."
        lesson = "Open immediately on the payoff or core question (no slow intro)."
    elif drop_sec <= 15:
        fix = f"Steepest drop ({max_drop} pts) happened at {drop_sec:.0f}s — usually a slow transition/intro. Trim setup lines and introduce the first concrete example earlier."
        lesson = "Move the first real example or visual change before second 10."
    else:
        fix = f"Steepest drop ({max_drop} pts) happened at {drop_sec:.0f}s. Break that section into shorter visual beats, remove filler, and preview why the next point matters."
        lesson = f"Tighten pacing around {drop_sec:.0f}s with a fresh visual beat and clearer transition."

    if weak_scene_title:
        fix = f"[{weak_scene_title}] {fix}"

    row = VideoRetention(
        user_id=user.id,
        project_id=payload.project_id,
        platform_code=payload.platform_code,
        data_source=payload.data_source,
        insight_level=insight_level,
        curve_points=[p.model_dump() for p in pts],
        steepest_drop_second=drop_sec,
        steepest_drop_pct=max_drop,
        weak_scene_id=weak_scene.id if weak_scene else None,
        weak_scene_title=weak_scene_title,
        suggested_fix=fix,
        next_video_lesson=lesson,
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    return {
        "id": row.id,
        "platform_code": row.platform_code,
        "insight_level": row.insight_level,
        "insight_disclaimer": (
            "Exact YouTube retention drop-off mapping."
            if insight_level == "exact"
            else f"Labelled '{insight_level}' per SRD v2 — only YouTube provides full second-by-second retention curves."
        ),
        "steepest_drop_second": row.steepest_drop_second,
        "steepest_drop_pct": row.steepest_drop_pct,
        "weak_scene_title": row.weak_scene_title,
        "suggested_fix": row.suggested_fix,
        "next_video_lesson": row.next_video_lesson,
    }


@router.get("/lessons")
def list_retention_lessons(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(VideoRetention)
        .filter(VideoRetention.user_id == user.id)
        .order_by(VideoRetention.created_at.desc())
        .limit(20)
        .all()
    )
    return {
        "items": [
            {
                "id": r.id,
                "platform_code": r.platform_code,
                "insight_level": r.insight_level,
                "steepest_drop_second": r.steepest_drop_second,
                "steepest_drop_pct": r.steepest_drop_pct,
                "weak_scene_title": r.weak_scene_title,
                "suggested_fix": r.suggested_fix,
                "next_video_lesson": r.next_video_lesson,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]
    }


@router.get("/health/engines")
def get_inhouse_engines_health():
    s = get_settings()
    ai = AIProvider()
    ffmpeg_ok = bool(shutil.which("ffmpeg"))
    return {
        "engines": [
            {
                "name": "Video Editing & Render Engine",
                "ownership": "In-house + FFmpeg",
                "status": "ready_server" if ffmpeg_ok else "browser_only",
                "message": "Server FFmpeg ready." if ffmpeg_ok else "FFmpeg not installed on server PATH; browser 30 FPS .webm renderer is active.",
            },
            {
                "name": "Voice Engine",
                "ownership": "In-house + open TTS",
                "status": "browser_and_upload" if not (s.tts_provider and s.tts_api_key) else "ready_server",
                "message": "Server TTS configured." if (s.tts_provider and s.tts_api_key) else "Local Voice Library (IndexedDB), mic recording, and audio uploads active. Server TTS requires TTS_PROVIDER/TTS_API_KEY.",
            },
            {
                "name": "Caption Engine (Whisper)",
                "ownership": "In-house + Whisper",
                "status": "ready_server" if (s.stt_provider and s.stt_api_key) else "browser_and_paste",
                "message": "Server STT configured." if (s.stt_provider and s.stt_api_key) else "Browser live STT & SRT/VTT formatter active. Server Whisper requires STT_PROVIDER/STT_API_KEY.",
            },
            {
                "name": "Trends & Idea Engine",
                "ownership": "In-house + official sources",
                "status": "ai_fallback" if not ai.is_configured else "ready_ai",
                "message": "Claude API configured." if ai.is_configured else "AI-suggested ideas active (no live trends API connected yet; honest labels enforced).",
            },
            {
                "name": "Analytics & Retention Mapper",
                "ownership": "In-house",
                "status": "ready_manual",
                "message": "Drop-off to scene mapper active via manual/CSV curve import; YouTube API sync awaits OAuth credentials.",
            },
            {
                "name": "Multi-Platform Publisher (6 Apps)",
                "ownership": "Official APIs only",
                "status": "manual_fallback",
                "message": "Side-by-side 6-platform adaptation & manual publish confirmation active. Official OAuth required for auto-posting (TikTok excluded).",
            },
        ]
    }
