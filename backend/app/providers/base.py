from dataclasses import dataclass, field
from typing import Any


@dataclass
class ProviderStatus:
    name: str
    category: str
    configured: bool
    mode: str  # "live" | "fallback" | "configuration_required"
    message: str
    required_env: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "category": self.category,
            "configured": self.configured,
            "mode": self.mode,
            "message": self.message,
            "required_env": self.required_env,
        }
