"""Raw Clip -> Reel & Long-Form Pipeline API.
Reports genuine live disk/PATH/package status for the verified GitHub repos
from 'The Claude Video Editor Map' (zero fake installs or invented URLs).
Also generates real, copyable FFmpeg one-liners for cuts, loudness, reframing,
subtitle burn-in, and platform-ready exports.
"""

import importlib.util
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import PlatformProfile, PlatformVariant, PublishJob, SocialAccount, User
from app.routers.loop_v2 import _is_platform_api_configured, seed_platform_profiles

router = APIRouter(prefix="/api/v2/pipeline", tags=["video-pipeline"])

# Repo root is 3 levels above backend/app/routers/pipeline.py
REPO_ROOT = Path(__file__).resolve().parents[3]
TOOLS_DIR = REPO_ROOT / "tools" / "video-pipeline"

VERIFIED_REPOS: list[dict[str, Any]] = [
    {"id": 1, "name": "yt-dlp", "repo": "yt-dlp/yt-dlp", "url": "https://github.com/yt-dlp/yt-dlp", "kind": "python_pkg", "pkg": "yt_dlp", "role": "Download licensed/own reference media & footage", "license": "Unlicense (free)"},
    {"id": 2, "name": "whisper", "repo": "openai/whisper", "url": "https://github.com/openai/whisper", "kind": "python_pkg", "pkg": "whisper", "role": "Local open-source STT transcription & timestamps", "license": "MIT (free; large PyTorch download)"},
    {"id": 3, "name": "ffmpeg-skill", "repo": "kajisho5/ffmpeg-skill", "url": "https://github.com/kajisho5/ffmpeg-skill", "kind": "clone", "folder": "ffmpeg-skill", "role": "Local FFmpeg editing agent skill & MCP tools", "license": "Open source — check repo LICENSE"},
    {"id": 4, "name": "claude-ffmpeg-skill", "repo": "ychoi-kr/claude-ffmpeg-skill", "url": "https://github.com/ychoi-kr/claude-ffmpeg-skill", "kind": "clone", "folder": "claude-ffmpeg-skill", "role": "FFmpeg presets for YouTube, Shorts & Reels", "license": "Open source — check repo LICENSE"},
    {"id": 5, "name": "ghost-editor", "repo": "kurbaitaev/ghost-editor", "url": "https://github.com/kurbaitaev/ghost-editor", "kind": "clone", "folder": "ghost-editor", "role": "Raw talking-head takes -> polished vertical Reel", "license": "Open source — check repo LICENSE"},
    {"id": 6, "name": "claude-shorts", "repo": "AgriciDaniel/claude-shorts", "url": "https://github.com/AgriciDaniel/claude-shorts", "kind": "clone", "folder": "claude-shorts", "role": "Long-form video -> ranked vertical Shorts", "license": "Open source — check repo LICENSE"},
    {"id": 7, "name": "threejs-skills", "repo": "CloudAI-X/threejs-skills", "url": "https://github.com/CloudAI-X/threejs-skills", "kind": "clone", "folder": "threejs-skills", "role": "3D Three.js / R3F motion scene skills", "license": "Open source — check repo LICENSE"},
    {"id": 8, "name": "Three.js Skill Package", "repo": "CloudAI-X/threejs-skills", "url": "https://github.com/CloudAI-X/threejs-skills", "kind": "reference", "role": "Paired 3D visual helper skill (same ecosystem as #7)", "license": "Check repo LICENSE"},
    {"id": 9, "name": "motion-skills", "repo": "hideewsj-maker/motion-skills", "url": "https://github.com/hideewsj-maker/motion-skills", "kind": "clone", "folder": "motion-skills", "role": "HTML/GSAP local motion video director", "license": "Open source — check repo LICENSE"},
    {"id": 10, "name": "motion-graphics-skills", "repo": "charlie947/motion-graphics-skills", "url": "https://github.com/charlie947/motion-graphics-skills", "kind": "clone", "folder": "motion-graphics-skills", "role": "Launch-grade motion design & brand skills", "license": "Open source — check repo LICENSE"},
    {"id": 11, "name": "Motion-graphics-skill", "repo": "mattypark/Motion-graphics-skill", "url": "https://github.com/mattypark/Motion-graphics-skill", "kind": "clone", "folder": "Motion-graphics-skill", "role": "Local motion planning & video rendering skill", "license": "Open source — check repo LICENSE"},
    {"id": 12, "name": "MotionClaw", "repo": "Not found publicly", "url": "", "kind": "not_found", "role": "Listed in infographic; no matching public GitHub repo verified", "license": "Unknown — verify manually before installing"},
    {"id": 13, "name": "remotion", "repo": "remotion-dev/remotion", "url": "https://github.com/remotion-dev/remotion", "kind": "reference", "role": "React-based programmatic MP4 video framework", "license": "Remotion License (free for individuals/small teams; check commercial terms)"},
    {"id": 14, "name": "claude-remotion-skill", "repo": "haidrrrry/claude-remotion-skill", "url": "https://github.com/haidrrrry/claude-remotion-skill", "kind": "clone", "folder": "claude-remotion-skill", "role": "Claude skill for Remotion captions, B-roll & audio", "license": "Open source — check repo LICENSE"},
    {"id": 15, "name": "hyperframes", "repo": "heygen-com/hyperframes", "url": "https://github.com/heygen-com/hyperframes", "kind": "clone", "folder": "hyperframes", "role": "HTML-to-MP4 vertical video editor by HeyGen", "license": "Open source — check repo LICENSE"},
    {"id": 16, "name": "awesome-claude-video-skills", "repo": "zhuyansen/awesome-claude-video-skills", "url": "https://github.com/zhuyansen/awesome-claude-video-skills", "kind": "clone", "folder": "awesome-claude-video-skills", "role": "Curated index of open-source video agent skills", "license": "Curated list"},
]

TEN_STEPS = [
    {"step": 1, "title": "Plan", "goal": "Clear hook", "summary": "One idea per video, hook in 3 seconds, 3-beat outline, single CTA.", "href": "/app/ideas"},
    {"step": 2, "title": "Record", "goal": "Clean raw files", "summary": "Vertical 9:16 or 16:9, face window light, mic close, clap to sync.", "href": "/app/video-studio"},
    {"step": 3, "title": "Transcribe", "goal": "Edit by text", "summary": "Whisper transcript with word timings; export .srt/.vtt captions.", "href": "/app/video-to-text"},
    {"step": 4, "title": "Cut", "goal": "No dead air", "summary": "Trim pauses, keep best take per line, cut by text not just timeline.", "href": "/app/video-studio"},
    {"step": 5, "title": "Audio", "goal": "Pro sound", "summary": "Run sound check, normalize to -14 LUFS, peaks below -1 dB, duck music under voice.", "href": "/app/video-studio"},
    {"step": 6, "title": "Captions", "goal": "Every word timed", "summary": "2–3 words per card, highlight key words, stay inside safe zones.", "href": "/app/text-to-video"},
    {"step": 7, "title": "Reframe", "goal": "Fits every app", "summary": "9:16 Reels/Shorts (1080×1920), 16:9 YouTube, 1:1 LinkedIn/Feed.", "href": "/app/publish-hub"},
    {"step": 8, "title": "Motion", "goal": "Looks designed", "summary": "Animated visual scenes, subtle zoom-outs, lower-thirds, emotion lighting.", "href": "/app/text-to-video"},
    {"step": 9, "title": "Repurpose", "goal": "1 video → 5 clips", "summary": "Extract best moments into Shorts, carousels, and platform-adapted posts.", "href": "/app/publish-hub"},
    {"step": 10, "title": "Ship & Learn", "goal": "Post + improve", "summary": "Export CRF 18, post via API/manual fallback, map retention drop-off to scene.", "href": "/app/publish-hub"},
]


def _check_repo_status(entry: dict[str, Any]) -> str:
    kind = entry["kind"]
    if kind == "python_pkg":
        return "installed" if importlib.util.find_spec(entry["pkg"]) is not None else "not_installed"
    if kind == "clone":
        path = TOOLS_DIR / entry["folder"]
        return "cloned" if path.exists() else "not_cloned"
    if kind == "not_found":
        return "not_found"
    return "reference_only"


@router.get("/status")
def get_pipeline_status():
    ffmpeg_path = shutil.which("ffmpeg")
    repos_out = []
    for r in VERIFIED_REPOS:
        status = _check_repo_status(r)
        local_path = str(TOOLS_DIR / r["folder"]) if r.get("folder") and (TOOLS_DIR / r["folder"]).exists() else ""
        repos_out.append({**r, "status": status, "local_path": local_path})

    installed_count = sum(1 for r in repos_out if r["status"] in ("installed", "cloned"))
    return {
        "ffmpeg_available": bool(ffmpeg_path),
        "ffmpeg_path": ffmpeg_path or "",
        "tools_dir": str(TOOLS_DIR),
        "installed_or_cloned_count": installed_count,
        "total_entries": len(repos_out),
        "repos": repos_out,
        "steps": TEN_STEPS,
    }


class FFmpegRecipeRequest(BaseModel):
    input_file: str = Field(default="input.mp4", max_length=160)
    output_file: str = Field(default="output.mp4", max_length=160)
    trim_start: str = Field(default="00:00:05", max_length=20)
    trim_end: str = Field(default="00:00:45", max_length=20)
    subtitle_file: str = Field(default="captions.srt", max_length=160)
    preset: Literal["reel_9_16", "youtube_16_9", "linkedin_1_1"] = "reel_9_16"


@router.post("/commands")
def build_ffmpeg_commands(payload: FFmpegRecipeRequest):
    inp = payload.input_file.strip() or "input.mp4"
    out = payload.output_file.strip() or "output.mp4"
    srt = payload.subtitle_file.strip() or "captions.srt"
    scale_expr = (
        "1080:1920"
        if payload.preset == "reel_9_16"
        else ("1920:1080" if payload.preset == "youtube_16_9" else "1080:1080")
    )
    crop_expr = (
        "ih*9/16:ih"
        if payload.preset == "reel_9_16"
        else ("iw:iw*9/16" if payload.preset == "youtube_16_9" else "min(iw\\,ih):min(iw\\,ih)")
    )
    return {
        "ffmpeg_available": bool(shutil.which("ffmpeg")),
        "recipes": [
            {"label": "Trim clip (lossless fast cut)", "cmd": f'ffmpeg -ss {payload.trim_start} -to {payload.trim_end} -i "{inp}" -c copy "{out}"'},
            {"label": "Normalize voice loudness (-14 LUFS, -1 dB peak)", "cmd": f'ffmpeg -i "{inp}" -af loudnorm=I=-14:TP=-1:LRA=11 -c:v copy "{out}"'},
            {"label": f"Center crop for {payload.preset}", "cmd": f'ffmpeg -i "{inp}" -vf "crop={crop_expr},scale={scale_expr}" -c:a copy "{out}"'},
            {"label": "Blur-fill to 9:16 (no cropping)", "cmd": f'ffmpeg -i "{inp}" -lavfi "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:5[bg];[0:v]scale=1080:1920:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2" -c:a copy "{out}"'},
            {"label": "Burn in .srt captions", "cmd": f'ffmpeg -i "{inp}" -vf "subtitles={srt}" -c:a copy "{out}"'},
            {"label": "Extract audio track as MP3", "cmd": f'ffmpeg -i "{inp}" -vn -acodec libmp3lame -q:a 2 "audio.mp3"'},
            {"label": "High-quality final export (H.264 CRF 18)", "cmd": f'ffmpeg -i "{inp}" -c:v libx264 -crf 18 -preset slow -c:a aac -b:a 192k "{out}"'},
            {"label": "Install missing local tools (Windows)", "cmd": "winget install Gyan.FFmpeg\npip install yt-dlp openai-whisper"},
        ],
    }


# =====================================================================
# Distribution Channels & One-Click Multi-Channel Distribution Pipeline
# (Never stores passwords; honest manual_ready vs OAuth connected state)
# =====================================================================

CHANNEL_SETUP_LINKS: dict[str, dict[str, str]] = {
    "youtube": {"label": "YouTube Channel", "create_url": "https://studio.youtube.com/", "upload_url": "https://studio.youtube.com/channel/UC/videos/upload"},
    "youtube_shorts": {"label": "YouTube Shorts", "create_url": "https://studio.youtube.com/", "upload_url": "https://studio.youtube.com/channel/UC/videos/upload"},
    "instagram": {"label": "Instagram Reels / Page", "create_url": "https://www.instagram.com/", "upload_url": "https://www.instagram.com/"},
    "facebook": {"label": "Facebook Page", "create_url": "https://www.facebook.com/pages/create/", "upload_url": "https://business.facebook.com/"},
    "linkedin": {"label": "LinkedIn Profile / Page", "create_url": "https://www.linkedin.com/company/setup/new/", "upload_url": "https://www.linkedin.com/feed/"},
    "x": {"label": "X (Twitter) Account", "create_url": "https://x.com/", "upload_url": "https://x.com/compose/post"},
}


class CreateChannelRequest(BaseModel):
    platform: Literal["youtube", "youtube_shorts", "instagram", "facebook", "linkedin", "x"]
    channel_name: str = Field(..., min_length=1, max_length=120)
    channel_url: str = Field(default="", max_length=300)


@router.get("/channels")
def list_distribution_channels(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(SocialAccount)
        .filter(SocialAccount.user_id == user.id, SocialAccount.deleted_at.is_(None))
        .order_by(SocialAccount.created_at.desc())
        .all()
    )
    items = []
    for r in rows:
        meta = CHANNEL_SETUP_LINKS.get(r.platform, {"label": r.platform, "create_url": "", "upload_url": ""})
        items.append({
            "id": r.id,
            "platform": r.platform,
            "platform_label": meta["label"],
            "channel_name": r.account_handle,
            "channel_url": r.external_account_id,
            "connection_status": r.connection_status,  # 'connected' ONLY after OAuth; otherwise 'disconnected' / manual_ready
            "api_configured": _is_platform_api_configured(r.platform),
            "upload_url": meta["upload_url"],
            "created_at": r.created_at.isoformat(),
        })
    return {
        "items": items,
        "setup_links": CHANNEL_SETUP_LINKS,
        "security_note": "Distribution channels never ask for or store passwords. Official OAuth is required before any account is marked 'connected'.",
    }


@router.post("/channels", status_code=status.HTTP_201_CREATED)
def create_distribution_channel(
    payload: CreateChannelRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Normalize youtube_shorts under 'youtube' if needed? Keep exact platform code for clarity in pipeline!
    row = SocialAccount(
        user_id=user.id,
        platform=payload.platform,
        account_handle=payload.channel_name.strip(),
        external_account_id=payload.channel_url.strip(),
        connection_status="disconnected",  # Honest: OAuth not completed yet (never fake 'connected'!)
        granted_scopes=[],
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    meta = CHANNEL_SETUP_LINKS.get(row.platform, {"label": row.platform, "upload_url": ""})
    return {
        "id": row.id,
        "platform": row.platform,
        "platform_label": meta["label"],
        "channel_name": row.account_handle,
        "channel_url": row.external_account_id,
        "connection_status": row.connection_status,
        "api_configured": _is_platform_api_configured(row.platform),
        "upload_url": meta["upload_url"],
    }


@router.delete("/channels/{channel_id}")
def delete_distribution_channel(
    channel_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(SocialAccount)
        .filter(SocialAccount.id == channel_id, SocialAccount.user_id == user.id, SocialAccount.deleted_at.is_(None))
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found.")
    row.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Channel removed from pipeline."}


class DistributeRequest(BaseModel):
    channel_ids: list[str] = Field(..., min_length=1)
    title: str = Field(..., min_length=1, max_length=240)
    caption: str = Field(default="", max_length=4000)
    hashtags: list[str] = Field(default_factory=list)
    asset_type: Literal["video", "photo", "post"] = "video"
    source_style: str = "Educational"
    language: str = "en"


@router.post("/distribute", status_code=status.HTTP_201_CREATED)
def distribute_to_channels(
    payload: DistributeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    seed_platform_profiles(db)
    channels = (
        db.query(SocialAccount)
        .filter(
            SocialAccount.user_id == user.id,
            SocialAccount.id.in_(payload.channel_ids),
            SocialAccount.deleted_at.is_(None),
        )
        .all()
    )
    if not channels:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No matching channels found.")

    created_jobs = []
    for ch in channels:
        prof = db.query(PlatformProfile).filter(PlatformProfile.code == ch.platform).first()
        aspect = prof.aspect_ratios[0] if (prof and prof.aspect_ratios) else "9:16"
        variant_caption = payload.caption.strip() or payload.title.strip()
        if ch.platform == "x":
            variant_caption = variant_caption[:240]
        elif ch.platform == "youtube_shorts" and "#Shorts" not in variant_caption:
            variant_caption = f"{variant_caption} #Shorts"

        variant = PlatformVariant(
            user_id=user.id,
            platform_code=ch.platform,
            asset_type=payload.asset_type,
            source_style=payload.source_style,
            language=payload.language,
            aspect_ratio=aspect,
            title=payload.title.strip()[:240],
            caption=variant_caption,
            hashtags=payload.hashtags,
            cta_line=f"Shared via channel: {ch.account_handle}",
            adaptation_reason=f"Queued for '{ch.account_handle}' ({ch.platform}) with {aspect} packaging.",
            status="ready_manual" if not _is_platform_api_configured(ch.platform) else "reviewed",
        )
        db.add(variant)
        db.flush()

        api_ready = _is_platform_api_configured(ch.platform)
        job = PublishJob(
            user_id=user.id,
            variant_id=variant.id,
            platform_code=ch.platform,
            publish_mode="official_api" if api_ready else "manual_fallback",
            status="queued" if api_ready else "ready_manual",
            error_message="" if api_ready else f"Manual share/upload ready for '{ch.account_handle}' (official OAuth not configured).",
        )
        db.add(job)
        db.flush()
        created_jobs.append({
            "job_id": job.id,
            "variant_id": variant.id,
            "channel_name": ch.account_handle,
            "platform": ch.platform,
            "status": job.status,
            "publish_mode": job.publish_mode,
        })

    db.commit()
    return {
        "distributed_count": len(created_jobs),
        "jobs": created_jobs,
    }
