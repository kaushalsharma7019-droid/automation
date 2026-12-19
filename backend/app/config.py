from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "CreatorPilot AI"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"

    jwt_secret_key: str = "dev-only-insecure-secret-change-in-production-creatorpilot"
    jwt_access_token_minutes: int = 1440
    token_encryption_key: str = ""

    database_url: str = "sqlite:///./data/creatorpilot.db"

    # Supabase (optional in local dev)
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # AI & pluggable providers (server-side only)
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-3-5-sonnet-latest"

    stt_provider: str = ""
    stt_api_key: str = ""
    tts_provider: str = ""
    tts_api_key: str = ""
    image_provider: str = ""
    image_api_key: str = ""
    video_provider: str = ""
    video_api_key: str = ""
    stock_provider: str = ""
    stock_api_key: str = ""

    # Official OAuth integrations
    youtube_client_id: str = ""
    youtube_client_secret: str = ""
    youtube_redirect_uri: str = "http://localhost:8000/api/social/youtube/callback"
    instagram_app_id: str = ""
    instagram_app_secret: str = ""
    instagram_redirect_uri: str = "http://localhost:8000/api/social/instagram/callback"

    # Uploads
    max_upload_mb: int = 10
    upload_dir: str = "./uploads"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)

    @property
    def auth_mode(self) -> str:
        return "supabase" if (self.supabase_url and self.supabase_jwt_secret) else "local_dev"

    @property
    def upload_path(self) -> Path:
        p = Path(self.upload_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()
