"""Video-to-Text (STT) API (SRD FR-VOI-1, FR-SCR-1, NFR-3, NFR-12).
- Never fabricates transcripts when no STT provider is configured.
- Supports real server-side transcription via OpenAI Whisper or Groq Whisper when
  STT_PROVIDER ('openai' | 'groq') and STT_API_KEY are set in backend/.env.
- Also accepts real browser-captured or user-pasted transcripts/SRT/VTT captions
  to clean, structure into script sections, and save into the scripts table.
"""

import re
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal, Optional

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import ContentProject, ProjectScene, Script, ScriptVersion, UploadedMedia, UsageRecord, User

router = APIRouter(prefix="/api", tags=["video-text"])

ALLOWED_MEDIA_EXTENSIONS = {".mp4", ".mov", ".webm", ".mkv", ".mp3", ".wav", ".m4a", ".ogg", ".flac"}
SRT_TIME_RE = re.compile(r"^\s*\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{3}.*$")
INDEX_LINE_RE = re.compile(r"^\s*\d+\s*$")


def _safe_filename(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]", "_", Path(name).name)[:140]


def _clean_transcript(raw_text: str) -> str:
    lines = []
    for line in raw_text.splitlines():
        s = line.strip()
        if not s:
            continue
        if s.upper().startswith("WEBVTT"):
            continue
        if SRT_TIME_RE.match(s) or INDEX_LINE_RE.match(s):
            continue
        lines.append(s)
    # Collapse repeated spaces
    cleaned = re.sub(r"\s+", " ", " ".join(lines)).strip()
    return cleaned


def _split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?।])\s+", text.strip())
    return [p.strip() for p in parts if p.strip()]


def _structure_script_from_text(clean_text: str) -> dict[str, Any]:
    sentences = _split_sentences(clean_text)
    if not sentences:
        return {
            "sections": {"hook": "", "intro": "", "main": "", "conclusion": "", "cta": ""},
            "key_points": [],
            "word_count": 0,
            "estimated_read_sec": 0,
        }

    total = len(sentences)
    hook = sentences[0]
    intro = sentences[1] if total > 2 else ""
    cta = sentences[-1] if total > 3 else ""
    if total <= 2:
        main = " ".join(sentences[1:])
        conclusion = ""
    else:
        body_end = max(2, total - (2 if total > 4 else 1))
        main = " ".join(sentences[2:body_end]) if body_end > 2 else sentences[1]
        conclusion = sentences[body_end] if body_end < total - (1 if cta else 0) else ""

    key_points = [s[:160] + ("…" if len(s) > 160 else "") for s in sentences[:5]]
    word_count = len(clean_text.split())
    estimated_read_sec = max(5, round((word_count / 140) * 60))  # ~140 wpm conversational pace

    return {
        "sections": {
            "hook": hook,
            "intro": intro,
            "main": main,
            "conclusion": conclusion,
            "cta": cta,
        },
        "key_points": key_points,
        "word_count": word_count,
        "estimated_read_sec": estimated_read_sec,
    }


def _stt_endpoint(provider: str) -> Optional[tuple[str, str]]:
    p = provider.strip().lower()
    if p == "openai":
        return ("https://api.openai.com/v1/audio/transcriptions", "whisper-1")
    if p == "groq":
        return ("https://api.groq.com/openai/v1/audio/transcriptions", "whisper-large-v3-turbo")
    return None


@router.get("/video-to-text/status")
def get_stt_status():
    s = get_settings()
    endpoint = _stt_endpoint(s.stt_provider)
    configured = bool(endpoint and s.stt_api_key)
    ffmpeg_path = shutil.which("ffmpeg")
    return {
        "stt_configured": configured,
        "stt_provider": s.stt_provider or None,
        "supported_providers": ["openai", "groq"],
        "ffmpeg_available": bool(ffmpeg_path),
        "max_upload_mb": s.max_upload_mb,
        "allowed_extensions": sorted(ALLOWED_MEDIA_EXTENSIONS),
        "message": (
            f"Server transcription active via {s.stt_provider} Whisper API."
            if configured
            else "Server-side Video-to-Text API is not configured yet. Set STT_PROVIDER (openai or groq) and STT_API_KEY in backend/.env, or use Live Browser Speech-to-Text / Paste Transcript mode right now."
        ),
    }


@router.post("/video-to-text/transcribe")
async def transcribe_media(
    file: UploadFile = File(...),
    consent_confirmed: bool = Form(...),
    language: str = Form("auto"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not consent_confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit consent is required before uploading video or audio for transcription (SRD §2.1).",
        )

    settings = get_settings()
    safe_name = _safe_filename(file.filename or "media.mp4")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_MEDIA_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_MEDIA_EXTENSIONS))}.",
        )

    content = await file.read()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds {settings.max_upload_mb} MB limit.",
        )

    endpoint_info = _stt_endpoint(settings.stt_provider)
    if not endpoint_info or not settings.stt_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Server-side Speech-to-Text is not configured yet. "
                "Add STT_PROVIDER=openai (or groq) and STT_API_KEY=<your-key> to backend/.env, "
                "or use the Live Browser Dictation / Paste Transcript tabs (no API key needed)."
            ),
        )

    url, model_name = endpoint_info
    # Store upload privately for audit/deletion if needed
    user_dir = settings.upload_path / user.id
    user_dir.mkdir(parents=True, exist_ok=True)
    storage_path = user_dir / f"{uuid.uuid4().hex}_{safe_name}"
    storage_path.write_bytes(content)

    form_data: dict[str, str] = {"model": model_name, "response_format": "verbose_json"}
    if language and language != "auto":
        form_data["language"] = language

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                url,
                headers={"Authorization": f"Bearer {settings.stt_api_key}"},
                data=form_data,
                files={"file": (safe_name, content, file.content_type or "application/octet-stream")},
            )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not reach transcription provider: {exc}",
        )

    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Transcription provider returned HTTP {resp.status_code}: {resp.text[:240]}",
        )

    data = resp.json()
    raw_text = (data.get("text") or "").strip()
    segments = [
        {"start": seg.get("start"), "end": seg.get("end"), "text": (seg.get("text") or "").strip()}
        for seg in (data.get("segments") or [])
    ]
    clean = _clean_transcript(raw_text)
    structured = _structure_script_from_text(clean)

    media_row = UploadedMedia(
        user_id=user.id,
        purpose="video_to_text",
        original_filename=safe_name,
        storage_key=str(storage_path),
        mime_type=file.content_type or "application/octet-stream",
        file_size_bytes=len(content),
        license_type="user_owned",
        license_permits_export=False,
        source_name="user_upload",
        consent_confirmed=True,
        consent_confirmed_at=datetime.now(timezone.utc),
        derived_summary=clean[:320],
    )
    db.add(media_row)
    db.add(UsageRecord(
        user_id=user.id,
        feature="video_to_text",
        provider=settings.stt_provider,
        credits_used=1.0,
        metadata_json={"filename": safe_name, "word_count": structured["word_count"]},
    ))
    db.commit()

    return {
        "source": f"{settings.stt_provider}_whisper",
        "filename": safe_name,
        "language_detected": data.get("language") or language,
        "raw_transcript": raw_text,
        "clean_transcript": clean,
        "segments": segments,
        **structured,
    }


class FormatTranscriptRequest(BaseModel):
    title: str = Field(default="Video Transcript", max_length=240)
    raw_text: str = Field(..., min_length=1, max_length=50000)
    language: Literal["en", "hi", "hinglish"] = "en"
    source_type: Literal["paste", "browser_speech"] = "paste"
    save_to_scripts: bool = False


@router.post("/video-to-text/format")
def format_transcript_to_text(
    payload: FormatTranscriptRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean = _clean_transcript(payload.raw_text)
    if not clean:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No readable speech text found after removing timestamps.",
        )

    structured = _structure_script_from_text(clean)
    saved_script = None
    if payload.save_to_scripts:
        full_text = "\n\n".join(
            f"[{k.upper()}]\n{v}" for k, v in structured["sections"].items() if v
        )
        script = Script(
            user_id=user.id,
            title=payload.title.strip() or "Video Transcript",
            script_type="short_form" if structured["estimated_read_sec"] <= 90 else "long_form",
            language=payload.language,
            tone="Conversational",
            target_duration_sec=structured["estimated_read_sec"],
            sections=structured["sections"],
            full_text=full_text or clean,
            current_version=1,
        )
        db.add(script)
        db.flush()
        db.add(ScriptVersion(
            script_id=script.id,
            user_id=user.id,
            version_number=1,
            change_summary=f"Created via Video to Text ({payload.source_type})",
            sections=structured["sections"],
            full_text=script.full_text,
        ))
        db.commit()
        db.refresh(script)
        saved_script = {"id": script.id, "title": script.title}

    return {
        "source": payload.source_type,
        "title": payload.title.strip() or "Video Transcript",
        "language": payload.language,
        "clean_transcript": clean,
        **structured,
        "saved_script": saved_script,
    }


class TextToVideoProjectRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=240)
    aspect_ratio: Literal["9:16", "16:9", "1:1"] = "9:16"
    theme: str = "light"
    scenes: list[dict[str, Any]] = Field(default_factory=list)


@router.post("/text-to-video/save-project", status_code=status.HTTP_201_CREATED)
def save_text_to_video_project(
    payload: TextToVideoProjectRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = ContentProject(
        user_id=user.id,
        title=payload.title.strip(),
        format_type="text_to_video",
        aspect_ratio=payload.aspect_ratio,
        status="ready",
        timeline_state={"mode": "browser_text_to_video", "theme": payload.theme},
    )
    db.add(project)
    db.flush()
    running_sec = 0.0
    for idx, sc in enumerate(payload.scenes):
        dur = max(1.0, float(sc.get("duration_sec", 4)))
        start_sec = round(running_sec, 2)
        end_sec = round(running_sec + dur, 2)
        running_sec = end_sec
        db.add(ProjectScene(
            project_id=project.id,
            user_id=user.id,
            order_index=idx + 1,
            title=str(sc.get("title", f"Scene {idx + 1}"))[:190],
            duration_sec=dur,
            start_sec=start_sec,
            end_sec=end_sec,
            narration_text=str(sc.get("narration_text", "")),
            subtitle_text=str(sc.get("narration_text", "")),
            transition="fade",
            overlays=[{"type": "on_screen_text", "text": str(sc.get("title", ""))}],
        ))
    db.commit()
    db.refresh(project)
    return {"id": project.id, "title": project.title, "scenes_count": len(payload.scenes)}


SCENE_WORLD_KEYWORDS: dict[str, list[str]] = {
    "space": ["space", "rocket", "planet", "star", "orbit", "galaxy", "nasa", "isro", "moon", "mars", "aerospace", "launch", "universe", "sky", "flight", "aircraft"],
    "cooking": ["cook", "recipe", "food", "kitchen", "meal", "pan", "boil", "spice", "tea", "coffee", "bake", "diet", "eat", "chef", "dish", "ingredient", "taste"],
    "coding": ["code", "coding", "software", "app", "ai", "algorithm", "data", "tech", "computer", "python", "website", "api", "laptop", "digital", "automation", "neural", "prompt"],
    "growth": ["money", "finance", "business", "growth", "audience", "profit", "income", "invest", "career", "sale", "market", "time", "productivity", "metric", "habit", "scale", "result"],
    "learning": ["learn", "study", "science", "physics", "biology", "chemistry", "math", "exam", "book", "school", "teacher", "explain", "atom", "concept", "research", "brain", "fact"],
    "health": ["health", "calm", "sleep", "breath", "nature", "environment", "earth", "plant", "tree", "water", "fitness", "yoga", "mind", "stress", "peace", "energy", "wellness", "farm", "agriculture"],
    "creator": ["video", "camera", "film", "youtube", "reel", "short", "mic", "voice", "audio", "podcast", "script", "record", "edit", "studio", "creator", "hook", "content", "thumbnail"],
    "contrast": ["myth", "mistake", "wrong", "stop", "problem", "fear", "trap", "scam", "fake", "versus", "vs", "instead", "reality", "warning", "avoid", "broken"],
    "journey": ["start", "step", "path", "road", "journey", "goal", "future", "plan", "first", "beginner", "week", "milestone", "dream", "build", "progress", "move"],
}

WORLD_PALETTES = {
    "space": "deep_cosmos",
    "cooking": "warm_kitchen",
    "coding": "cyber_slate",
    "growth": "emerald_rise",
    "learning": "indigo_lab",
    "health": "sage_sunrise",
    "creator": "studio_coral",
    "contrast": "ember_clarity",
    "journey": "horizon_gold",
}


LANGUAGE_NAMES: dict[str, str] = {
    "en": "English",
    "hi": "Hindi (Devanagari)",
    "hinglish": "Hinglish (Hindi written in Roman letters)",
    "ta": "Tamil",
    "te": "Telugu",
    "mr": "Marathi",
    "bn": "Bengali",
    "gu": "Gujarati",
    "kn": "Kannada",
    "ml": "Malayalam",
    "es": "Spanish",
    "fr": "French",
}

MULTILINGUAL_HINTS: dict[str, list[str]] = {
    "space": ["अंतरिक्ष", "रॉकेट", "चाँद", "मंगल", "तारे", "ग्रह", "antariksh", "chand"],
    "cooking": ["खाना", "रसोई", "रेसिपी", "चाय", "सब्जी", "मसाला", "khana", "rasoi", "chai"],
    "coding": ["कोडिंग", "सॉफ्टवेयर", "डेटा", "ऐप", "कंप्यूटर", "तकनीक", "takneek"],
    "growth": ["पैसा", "बिज़नेस", "कमाई", "सफलता", "आदत", "समय", "paisa", "aadat", "samay", "safalta"],
    "learning": ["पढ़ाई", "विज्ञान", "परीक्षा", "किताब", "सीखना", "padhai", "vigyan", "seekhna", "kitab"],
    "health": ["स्वास्थ्य", "नींद", "योग", "शांत", "प्रकृति", "sehat", "neend", "shaant"],
    "creator": ["वीडियो", "कैमरा", "आवाज़", "स्क्रिप्ट", "कंटेंट", "aawaz", "awaaz"],
    "contrast": ["गलती", "मिथक", "झूठ", "रुको", "समस्या", "galti", "mithak", "ruko", "galat"],
    "journey": ["शुरुआत", "सफर", "लक्ष्य", "कदम", "रास्ता", "shuruat", "safar", "kadam", "lakshya"],
}


def _detect_world(text: str, idx: int) -> tuple[str, list[str]]:
    lower = text.lower()
    best_world = ""
    best_hits: list[str] = []
    for world, kws in SCENE_WORLD_KEYWORDS.items():
        hits = [kw for kw in kws if re.search(rf"\b{re.escape(kw)}\w*", lower)]
        # Also match Hindi / Hinglish terms directly
        for mk in MULTILINGUAL_HINTS.get(world, []):
            if mk in lower and mk not in hits:
                hits.append(mk)
        if len(hits) > len(best_hits):
            best_hits = hits
            best_world = world
    if not best_world:
        fallback_order = ["journey", "creator", "learning", "growth", "health"]
        best_world = fallback_order[idx % len(fallback_order)]
    return best_world, best_hits[:3]


def _distill_short_caption(text: str, max_words: int = 10) -> str:
    # Take the most punchy single sentence, trimmed cleanly for subtitle-style overlay (NOT a PPT paragraph!)
    sentences = _split_sentences(text)
    lead = sentences[0] if sentences else text.strip()
    words = lead.split()
    if len(words) <= max_words:
        return lead
    return " ".join(words[:max_words]).rstrip(",;:") + "…"


class DirectVideoRequest(BaseModel):
    raw_text: str = Field(..., min_length=1, max_length=25000)
    aspect_ratio: Literal["9:16", "16:9", "1:1"] = "9:16"
    language: str = Field(default="en", max_length=24)


@router.post("/text-to-video/direct")
async def direct_video_from_text(
    payload: DirectVideoRequest,
    user: User = Depends(get_current_user),
):
    from app.providers.ai import AIProvider

    clean = payload.raw_text.replace("\r\n", "\n").strip()
    blocks = [b.strip() for b in re.split(r"\n{2,}", clean) if b.strip()]
    if len(blocks) == 1:
        sents = _split_sentences(blocks[0])
        blocks = []
        buf = ""
        for s in sents:
            if len((buf + " " + s).split()) > 26 and buf:
                blocks.append(buf.strip())
                buf = s
            else:
                buf = (buf + " " + s).strip()
        if buf:
            blocks.append(buf.strip())
    blocks = blocks[:14]

    lang_code = payload.language if payload.language in LANGUAGE_NAMES else "en"
    lang_label = LANGUAGE_NAMES[lang_code]

    ai = AIProvider()
    if ai.is_configured:
        system_prompt = (
            "You are a motion-graphics video director. Analyze the user's text semantically and return ONLY valid JSON "
            f"in {lang_label} (for heading, narration, short_caption, and summary; keep world/camera_motion/ai_video_prompt in English) "
            "with keys: recommended_mood ('lofi'|'upbeat'|'inspirational'|'documentary'), summary (str), and "
            "scenes (list of {heading, narration, short_caption (<=9 words), world ('space'|'cooking'|'coding'|'growth'|'learning'|'health'|'creator'|'contrast'|'journey'), "
            "camera_motion ('zoom_in'|'zoom_out'|'pan_right'|'drift'), duration_sec (3-9), visual_reason (str), ai_video_prompt (str)}). "
            "Do NOT put paragraphs inside short_caption; make every scene feel visual and cinematic."
        )
        ai_res = await ai.generate_json(system_prompt, f"Target video language: {lang_label}\nDirect an animated explainer video for:\n{clean[:6000]}", max_tokens=2000)
        if ai_res and isinstance(ai_res.get("scenes"), list) and len(ai_res["scenes"]) >= 1:
            return {
                "director_mode": "ai_claude",
                "language": lang_code,
                "language_label": lang_label,
                "recommended_mood": ai_res.get("recommended_mood", "lofi"),
                "summary": ai_res.get("summary", f"Scenes directed in {lang_label} by Claude API."),
                "photorealistic_note": "Browser exports real animated motion-graphics (.webm). Photorealistic live-action video requires an external video-generation provider (Runway/Kling/Veo/Sora).",
                "scenes": ai_res["scenes"],
            }

    # Transparent deterministic semantic scene director
    camera_cycle = ["zoom_in", "pan_right", "zoom_out", "drift"]
    world_votes: dict[str, int] = {}
    directed_scenes = []

    for idx, block in enumerate(blocks):
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        if len(lines) >= 2 and len(lines[0]) <= 52:
            heading = lines[0].strip("[]")
            narration = " ".join(lines[1:])
        else:
            heading = f"Beat {idx + 1}"
            narration = block

        world, hits = _detect_world(f"{heading} {narration}", idx)
        world_votes[world] = world_votes.get(world, 0) + 1
        words = len(narration.split())
        duration_sec = max(4, min(9, round(words / 2.2)))
        short_caption = _distill_short_caption(narration, max_words=9)
        cam = camera_cycle[idx % len(camera_cycle)]
        reason = (
            f"Matched visual world '{world}' from keywords: {', '.join(hits)}."
            if hits
            else f"Selected '{world}' visual storytelling arc to maintain pacing and variety."
        )
        ai_prompt = (
            f"Cinematic {payload.aspect_ratio} visual sequence depicting {world} imagery tied to '{short_caption}'. "
            f"Natural lighting, smooth {cam.replace('_', ' ')} camera move, shallow depth of field, zero baked-in text."
        )
        directed_scenes.append({
            "heading": heading,
            "narration": narration,
            "short_caption": short_caption,
            "world": world,
            "palette": WORLD_PALETTES[world],
            "camera_motion": cam,
            "duration_sec": duration_sec,
            "visual_reason": reason,
            "ai_video_prompt": ai_prompt,
        })

    top_world = max(world_votes, key=world_votes.get) if world_votes else "journey"
    mood_map = {
        "space": "documentary",
        "learning": "documentary",
        "contrast": "documentary",
        "coding": "upbeat",
        "growth": "upbeat",
        "creator": "upbeat",
        "cooking": "lofi",
        "health": "inspirational",
        "journey": "inspirational",
    }

    return {
        "director_mode": "semantic_analyzer",
        "language": lang_code,
        "language_label": lang_label,
        "recommended_mood": mood_map.get(top_world, "lofi"),
        "dominant_world": top_world,
        "summary": f"Language: {lang_label} · Detected dominant theme '{top_world}' across {len(directed_scenes)} visual beats.",
        "photorealistic_note": (
            "Your browser renders genuine animated motion-graphics scenes (.webm) with camera motion & audio. "
            "Photorealistic AI footage requires an external paid video model API; copyable AI prompts are attached to every scene."
        ),
        "scenes": directed_scenes,
    }
