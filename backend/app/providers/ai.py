import json
from typing import Any, Optional
import httpx

from app.config import get_settings
from app.providers.base import ProviderStatus


class AIProvider:
    """Server-side pluggable AI provider interface (SRD §3.3 & §6)."""

    def __init__(self):
        self.settings = get_settings()

    @property
    def is_configured(self) -> bool:
        return bool(self.settings.anthropic_api_key)

    def status(self) -> ProviderStatus:
        if self.is_configured:
            return ProviderStatus(
                name="Anthropic Claude API",
                category="ai_reasoning",
                configured=True,
                mode="live",
                message=f"Connected via server-side key ({self.settings.anthropic_model}).",
                required_env=["ANTHROPIC_API_KEY"],
            )
        return ProviderStatus(
            name="Anthropic Claude API",
            category="ai_reasoning",
            configured=False,
            mode="fallback",
            message="Not configured. Creator profile generation uses the transparent rule-based engine until ANTHROPIC_API_KEY is set on the server.",
            required_env=["ANTHROPIC_API_KEY"],
        )

    async def generate_json(self, system_prompt: str, user_prompt: str, max_tokens: int = 1200) -> Optional[dict[str, Any]]:
        if not self.is_configured:
            return None
        headers = {
            "x-api-key": self.settings.anthropic_api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }
        payload = {
            "model": self.settings.anthropic_model,
            "max_tokens": max_tokens,
            "system": system_prompt,
            "messages": [{"role": "user", "content": user_prompt}],
        }
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post("https://api.anthropic.com/v1/messages", headers=headers, json=payload)
                resp.raise_for_status()
                data = resp.json()
                text = data["content"][0]["text"]
                start = text.find("{")
                end = text.rfind("}")
                if start >= 0 and end > start:
                    return json.loads(text[start : end + 1])
        except Exception:
            return None
        return None
