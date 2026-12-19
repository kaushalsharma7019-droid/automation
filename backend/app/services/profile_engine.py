"""Transparent Creator Profile engine (SRD FR-ONB-4, FR-ONB-5, FR-EXP-6).
Uses Anthropic Claude API when configured on the server; otherwise builds an honest,
deterministic recommendation profile strictly from the user's real inputs, with a clear
explanation ('why this recommendation') for every suggestion and zero growth guarantees.
"""

from typing import Any
from app.providers.ai import AIProvider


def _build_deterministic_profile(data: dict[str, Any]) -> dict[str, Any]:
    interests: list[dict] = data.get("interests") or []
    skills: list[dict] = data.get("skills") or []
    goals: list[dict] = data.get("goals") or []
    hobbies: list[str] = data.get("hobbies") or []
    topics: list[str] = data.get("discussion_topics") or []
    languages: list[str] = data.get("spoken_languages") or ["English"]
    camera_pref: str = data.get("camera_preference") or "undecided"
    hours_week = data.get("available_time_hours_week")
    budget: str = data.get("budget_tier") or "free"
    preferred_platforms: list[str] = data.get("preferred_platforms") or []
    preferred_formats: list[str] = data.get("preferred_formats") or []
    experience_level: str = data.get("experience_level") or "beginner"
    background: str = (data.get("professional_background") or "").strip()
    education: str = (data.get("education") or "").strip()

    interest_names = [i["name"] for i in interests if i.get("name")]
    skill_names = [s["name"] for s in skills if s.get("name")]
    goal_types = [g["goal_type"] for g in goals if g.get("goal_type")]

    # Strengths grounded strictly in user inputs
    strengths = []
    if skill_names:
        strengths.append({
            "label": f"Existing capability in {', '.join(skill_names[:3])}",
            "reason": "Derived directly from the skills you listed during onboarding.",
        })
    if background or education:
        source_text = background if background else education
        strengths.append({
            "label": f"Real-world perspective ({source_text[:80]})",
            "reason": "Your background/education gives you authentic context that viewers can distinguish from generic summaries.",
        })
    if len(languages) > 1:
        strengths.append({
            "label": f"Multilingual reach ({', '.join(languages[:3])})",
            "reason": "Speaking multiple languages lets you explain ideas to underserved regional or bilingual audiences.",
        })
    if interest_names:
        strengths.append({
            "label": f"Sustained curiosity around {', '.join(interest_names[:3])}",
            "reason": "Consistent curiosity lowers creative friction and helps you publish more reliably.",
        })
    if not strengths:
        strengths.append({
            "label": "Fresh slate & low bias",
            "reason": "You skipped several profile questions, so you can experiment freely and refine your profile as you discover what you enjoy.",
        })

    # Suitable formats with explicit reasoning
    formats = []
    if camera_pref == "faceless":
        formats.extend([
            {
                "format": "Faceless explainer / visual essay",
                "reason": "Selected because you prefer not to appear on camera; relies on narration, slides, or licensed visuals.",
            },
            {
                "format": "Slide lesson / animated diagram",
                "reason": "Matches a faceless workflow and works cleanly on a free or low-budget setup.",
            },
        ])
    elif camera_pref == "voice_only":
        formats.extend([
            {
                "format": "Voice-over commentary / podcast clip",
                "reason": "Matches your voice-only preference while letting your tone carry personality.",
            },
            {
                "format": "Screen-recorded walkthrough with narration",
                "reason": "Ideal for teaching concepts or reviewing tools without needing camera lighting.",
            },
        ])
    elif camera_pref == "on_camera":
        formats.extend([
            {
                "format": "Talking-head breakdown",
                "reason": "Aligned with your comfort on camera; helps viewers build familiarity with you directly.",
            },
            {
                "format": "Short-form direct-to-camera Q&A",
                "reason": "Quick to script, record with a teleprompter, and iterate.",
            },
        ])
    else:
        formats.extend([
            {
                "format": "Hybrid talking-head + screen visuals",
                "reason": "Because your camera preference is flexible or undecided, a hybrid format lets you switch depending on each topic.",
            },
            {
                "format": "Voice-over visual summary",
                "reason": "A low-pressure starting format if you want to test ideas before investing in camera setups.",
            },
        ])

    for pf in preferred_formats[:2]:
        if all(f["format"].lower() != pf.lower() for f in formats):
            formats.append({
                "format": pf,
                "reason": "Included directly from the content formats you selected.",
            })

    # Recommended platforms
    platforms = []
    if preferred_platforms:
        for p in preferred_platforms[:3]:
            platforms.append({
                "platform": p,
                "reason": "Prioritized because you selected this platform as a preference during onboarding.",
            })
    else:
        if hours_week is not None and hours_week <= 4:
            platforms.append({
                "platform": "YouTube Shorts / Instagram Reels",
                "reason": "With roughly 4 hours or less per week, short-form videos are typically easier to finish consistently.",
            })
        else:
            platforms.append({
                "platform": "YouTube (long-form + Shorts)",
                "reason": "Long-form builds deeper explanations while Shorts help you test hooks and topics.",
            })

    # Potential audience
    primary_topic = (
        interest_names[0]
        if interest_names
        else (topics[0] if topics else (hobbies[0] if hobbies else "curious beginners"))
    )
    audience = {
        "summary": f"People interested in {primary_topic} who prefer clear explanations in {', '.join(languages[:2])}.",
        "reason": "Based on the interests, topics, and spoken languages you shared. Validate this over time through real viewer feedback.",
    }

    # Difficulty level based on time & experience
    if experience_level in ("advanced", "professional"):
        difficulty = {
            "level": "Intermediate to Advanced",
            "reason": "Reflects your self-reported experience level; you can explore structured series and deeper formats sooner.",
        }
    elif hours_week is not None and hours_week < 3:
        difficulty = {
            "level": "Beginner-friendly (Low Weekly Load)",
            "reason": f"Tailored for ~{hours_week} hrs/week so production stays sustainable without burnout.",
        }
    else:
        difficulty = {
            "level": "Beginner-friendly",
            "reason": "Designed around minimal gear and simple repeatable workflows so you can publish your first pieces quickly.",
        }

    # Honest monetization pathways (NO guarantees)
    monetization = [
        {
            "option": "Educational digital guides or templates",
            "reason": "Often viable even with smaller audiences when content solves a specific practical problem (no income guaranteed).",
        },
        {
            "option": "Platform partner programs (YouTube / eligible regions)",
            "reason": "Depends on meeting current official platform eligibility thresholds and policies.",
        },
    ]
    if "business" in goal_types or "personal_brand" in goal_types:
        monetization.insert(0, {
            "option": "Consulting, freelance services, or product demos",
            "reason": "Suggested because you selected business or personal brand goals; trust matters more than raw view counts.",
        })

    # Personalized learning roadmap
    roadmap = [
        {
            "step": 1,
            "title": "Narrow your first topic lane",
            "detail": f"Pick 1–2 focused angles around {primary_topic} in Explore and compare audience fit.",
        },
        {
            "step": 2,
            "title": "Generate and filter 30 starter ideas",
            "detail": "Save 5 ideas you could genuinely explain in a single sitting without heavy gear.",
        },
        {
            "step": 3,
            "title": "Draft and rehearse one script",
            "detail": f"Use your {', '.join(languages[:1])} voice, keep a clear hook, and test readability in the teleprompter.",
        },
        {
            "step": 4,
            "title": "Publish & review honestly",
            "detail": f"Stay within your '{budget}' budget tier at first. Track real observations after publishing rather than chasing viral myths.",
        },
    ]

    return {
        "data_label": "ai_suggestion",
        "disclaimer": (
            "These recommendations are generated from your onboarding inputs to help you start exploring. "
            "They are not verified market research and do not guarantee views, followers, or income."
        ),
        "strengths": strengths,
        "expertise_areas": skill_names if skill_names else interest_names[:3],
        "interests_and_subjects": list(dict.fromkeys(interest_names + topics + hobbies))[:10],
        "suitable_formats": formats,
        "potential_audience": audience,
        "recommended_platforms": platforms,
        "difficulty_level": difficulty,
        "monetization_opportunities": monetization,
        "learning_roadmap": roadmap,
    }


async def generate_creator_profile(data: dict[str, Any]) -> tuple[dict[str, Any], str]:
    """Return (profile_dict, source_key) where source_key is 'ai_claude' or 'rule_engine'."""
    ai = AIProvider()
    if ai.is_configured:
        system_prompt = (
            "You are CreatorPilot AI's onboarding strategist. Return ONLY valid JSON with keys: "
            "strengths (list of {label, reason}), expertise_areas (list of str), interests_and_subjects (list of str), "
            "suitable_formats (list of {format, reason}), potential_audience ({summary, reason}), "
            "recommended_platforms (list of {platform, reason}), difficulty_level ({level, reason}), "
            "monetization_opportunities (list of {option, reason}), learning_roadmap (list of {step, title, detail}), "
            "disclaimer (str). Never promise views, followers, or income. Every recommendation must include a clear 'reason' tied to user input."
        )
        user_prompt = f"Build a transparent creator profile from this user onboarding JSON:\n{data}"
        result = await ai.generate_json(system_prompt, user_prompt, max_tokens=1600)
        if result and "strengths" in result and "learning_roadmap" in result:
            result["data_label"] = "ai_suggestion"
            return result, "ai_claude"

    return _build_deterministic_profile(data), "rule_engine"
