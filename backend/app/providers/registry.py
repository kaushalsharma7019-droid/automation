import shutil
from app.config import get_settings
from app.providers.base import ProviderStatus


def get_all_provider_statuses() -> list[dict]:
    s = get_settings()
    ffmpeg_path = shutil.which("ffmpeg")
    statuses = [
        ProviderStatus(
            name="Supabase Auth & DB",
            category="platform",
            configured=s.supabase_configured,
            mode="live" if s.supabase_configured else "fallback",
            message=(
                "Supabase environment variables detected."
                if s.supabase_configured
                else "Running in local development mode (SQLite + local JWT). Configure Supabase env vars for production RLS."
            ),
            required_env=["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_JWT_SECRET", "DATABASE_URL"],
        ),
        ProviderStatus(
            name="Anthropic Claude API",
            category="ai",
            configured=bool(s.anthropic_api_key),
            mode="live" if s.anthropic_api_key else "fallback",
            message=(
                f"Configured ({s.anthropic_model})."
                if s.anthropic_api_key
                else "Not configured. Transparent rule-based engine is active for onboarding profiles."
            ),
            required_env=["ANTHROPIC_API_KEY"],
        ),
        ProviderStatus(
            name="Speech-to-Text (STT)",
            category="voice",
            configured=bool(s.stt_provider and s.stt_api_key),
            mode="live" if (s.stt_provider and s.stt_api_key) else "configuration_required",
            message=(
                f"Configured ({s.stt_provider})."
                if (s.stt_provider and s.stt_api_key)
                else "Server STT not configured. Browser Web Speech API dictation is offered where supported."
            ),
            required_env=["STT_PROVIDER", "STT_API_KEY"],
        ),
        ProviderStatus(
            name="Text-to-Speech (TTS)",
            category="voice",
            configured=bool(s.tts_provider and s.tts_api_key),
            mode="live" if (s.tts_provider and s.tts_api_key) else "configuration_required",
            message=(
                f"Configured ({s.tts_provider})."
                if (s.tts_provider and s.tts_api_key)
                else "Voiceover synthesis requires TTS provider credentials."
            ),
            required_env=["TTS_PROVIDER", "TTS_API_KEY"],
        ),
        ProviderStatus(
            name="FFmpeg Video Renderer",
            category="video",
            configured=bool(ffmpeg_path),
            mode="live" if ffmpeg_path else "configuration_required",
            message=(
                f"FFmpeg detected at {ffmpeg_path}."
                if ffmpeg_path
                else "FFmpeg binary not installed on server PATH. Video exports are disabled until FFmpeg is available."
            ),
            required_env=["FFMPEG_BINARY (system PATH)"],
        ),
        ProviderStatus(
            name="Image & Stock Media",
            category="media",
            configured=bool((s.image_provider and s.image_api_key) or (s.stock_provider and s.stock_api_key)),
            mode="live" if ((s.image_provider and s.image_api_key) or (s.stock_provider and s.stock_api_key)) else "configuration_required",
            message=(
                "Media provider configured."
                if ((s.image_provider and s.image_api_key) or (s.stock_provider and s.stock_api_key))
                else "Optional paid/licensed image and stock media providers are not configured."
            ),
            required_env=["STOCK_PROVIDER", "STOCK_API_KEY", "IMAGE_PROVIDER", "IMAGE_API_KEY"],
        ),
        ProviderStatus(
            name="YouTube Data & Analytics API",
            category="social",
            configured=bool(s.youtube_client_id and s.youtube_client_secret),
            mode="live" if (s.youtube_client_id and s.youtube_client_secret) else "configuration_required",
            message=(
                "Official YouTube OAuth configured."
                if (s.youtube_client_id and s.youtube_client_secret)
                else "Official Google OAuth credentials not configured. Manual publishing workflow available."
            ),
            required_env=["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET"],
        ),
        ProviderStatus(
            name="Instagram Graph API",
            category="social",
            configured=bool(s.instagram_app_id and s.instagram_app_secret),
            mode="live" if (s.instagram_app_id and s.instagram_app_secret) else "configuration_required",
            message=(
                "Official Instagram Graph OAuth configured."
                if (s.instagram_app_id and s.instagram_app_secret)
                else "Meta App credentials not configured (requires Business/Creator account)."
            ),
            required_env=["INSTAGRAM_APP_ID", "INSTAGRAM_APP_SECRET"],
        ),
    ]
    return [st.to_dict() for st in statuses]
