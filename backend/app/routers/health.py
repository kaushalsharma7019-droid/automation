from fastapi import APIRouter
from app.config import get_settings
from app.providers.registry import get_all_provider_statuses
from app.services.billing_config import CREDIT_COSTS, PLANS

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health")
def health():
    s = get_settings()
    return {
        "status": "ok",
        "service": s.app_name,
        "environment": s.app_env,
        "auth_mode": s.auth_mode,
        "supabase_configured": s.supabase_configured,
        "providers": get_all_provider_statuses(),
    }


@router.get("/plans")
def list_plans():
    return {
        "plans": PLANS,
        "credit_costs": CREDIT_COSTS,
        "note": "Plans, quotas, and credit costs are loaded from server configuration (SRD FR-BIL-2).",
    }
