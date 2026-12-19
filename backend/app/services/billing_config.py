"""Configurable subscription plans, quotas, and credit costs (SRD FR-BIL-1 to FR-BIL-4).
Never hardcode pricing or quotas inside UI components.
"""

from typing import Any

PLANS: list[dict[str, Any]] = [
    {
        "code": "free",
        "name": "Free",
        "price_monthly_usd": 0,
        "price_label": "$0",
        "billing_note": "Start exploring with no card required",
        "highlight": False,
        "credits_per_month": 50,
        "features": [
            "Personal creator discovery & profile",
            "Up to 30 content ideas per week",
            "Basic script workspace & teleprompter",
            "Up to 3 active content projects",
            "Beginner AI Mentor guidance",
        ],
        "limits": {
            "ideas_per_month": 120,
            "scripts_per_month": 10,
            "active_projects": 3,
            "brand_kits": 1,
            "team_seats": 1,
        },
    },
    {
        "code": "creator",
        "name": "Creator",
        "price_monthly_usd": 19,
        "price_label": "$19",
        "billing_note": "per month · planned tier",
        "highlight": True,
        "credits_per_month": 400,
        "features": [
            "Higher AI reasoning & ideation limits",
            "Multilingual scripts (EN / HI / Hinglish)",
            "Video Studio credits, subtitles & voiceover",
            "Channel branding kit & thumbnail concepts",
            "Content calendar & reminders",
        ],
        "limits": {
            "ideas_per_month": 1000,
            "scripts_per_month": 60,
            "active_projects": 25,
            "brand_kits": 3,
            "team_seats": 1,
        },
    },
    {
        "code": "pro",
        "name": "Pro",
        "price_monthly_usd": 49,
        "price_label": "$49",
        "billing_note": "per month · planned tier",
        "highlight": False,
        "credits_per_month": 1500,
        "features": [
            "Advanced video studio processing limits",
            "Research assistance with source checks",
            "Analytics workspace & AI performance insights",
            "Cross-format repurposing workflows",
            "Beginner & advanced AI Mentor modes",
        ],
        "limits": {
            "ideas_per_month": 5000,
            "scripts_per_month": 250,
            "active_projects": 100,
            "brand_kits": 10,
            "team_seats": 1,
        },
    },
    {
        "code": "business",
        "name": "Business",
        "price_monthly_usd": 129,
        "price_label": "$129",
        "billing_note": "per month · planned tier",
        "highlight": False,
        "credits_per_month": 5000,
        "features": [
            "Team accounts & shared workspaces",
            "Unlimited brand kits & multiple profiles",
            "Business promo & approval workflows",
            "Usage records by user, feature & provider",
            "Priority support & security review",
        ],
        "limits": {
            "ideas_per_month": -1,
            "scripts_per_month": -1,
            "active_projects": -1,
            "brand_kits": -1,
            "team_seats": 10,
        },
    },
]

CREDIT_COSTS: dict[str, int] = {
    "profile_generation": 0,
    "idea_batch_30": 5,
    "script_generation": 3,
    "voiceover_minute": 8,
    "video_export_1080p": 10,
    "thumbnail_concept": 2,
}


def get_plan(code: str) -> dict[str, Any]:
    for plan in PLANS:
        if plan["code"] == code:
            return plan
    return PLANS[0]
