"""Data-driven starter catalog seed (SRD FR-EXP-1).
Every niche carries an honest data_label = 'ai_suggestion' — never claimed as verified market data.
"""

from sqlalchemy.orm import Session
from app.models import CreatorCategory, Niche

DEFAULT_CATEGORIES = [
    ("education", "Education & Knowledge", "Tutorials, explainers, exam prep, study methods, and practical learning.", "Education"),
    ("entertainment", "Entertainment & Storytelling", "Skits, commentary, visual storytelling, documentaries, and pop culture.", "Entertainment"),
    ("lifestyle", "Lifestyle & Everyday Living", "Cooking, wellness, home organization, travel, and personal routines.", "Lifestyle"),
    ("professional", "Professional & Business", "Career skills, entrepreneurship, finance literacy, leadership, and SaaS.", "Business"),
    ("creative", "Creative Arts & Design", "Illustration, photography, filmmaking, music, writing, and craft.", "Creative"),
    ("technology", "Technology & Digital", "Software development, AI tools, gadgets, cybersecurity, and productivity.", "Technology"),
    ("community", "Personal & Community", "Parenting, hobbies, local culture, language learning, and volunteering.", "Community"),
    ("specialized", "Specialized Fields", "Automotive, aerospace, architecture, agriculture, environment, psychology education, and science communication.", "Specialized"),
]

DEFAULT_NICHES = [
    (
        "education",
        "Plain-Language Science Explainers",
        "Break down everyday physics, biology, and environment topics in 60–90 second visual stories.",
        "Students and curious adults who prefer visual intuition over textbook jargon",
        ["Faceless explainer", "Animated diagram", "Short-form Q&A"],
        ["Research synthesis", "Clear writing", "Basic slide design"],
        "Smartphone mic + free slide editor",
        "beginner",
        "high",
        ["Ad programs (when eligible)", "Study guides", "Educational sponsorships"],
        "moderate",
        ["Focus on regional language examples (Hindi/Hinglish)", "Tie concepts to everyday Indian household objects"],
        ["Hook writing", "Fact-checking basics", "Clean audio recording"],
    ),
    (
        "technology",
        "Practical Productivity & AI Workflows",
        "Honest walkthroughs showing how ordinary people save time using free and low-cost software tools.",
        "Students, freelancers, and office professionals seeking practical workflows",
        ["Screen recording", "Tutorial", "Comparison review"],
        ["Screen capture", "Step-by-step teaching", "Tool evaluation"],
        "Laptop + screen recorder + USB/phone mic",
        "beginner",
        "high",
        ["Affiliate links (disclosed)", "Templates & checklists", "Workshops"],
        "high",
        ["Show real failures and limits instead of hype", "Create workflows for specific professions"],
        ["Structuring tutorials", "Trimming dead air", "Clear screen zoom"],
    ),
    (
        "specialized",
        "Aerospace & Engineering Deep Dives",
        "Document aircraft systems, space missions, and engineering trade-offs with diagrams and verified references.",
        "Engineering enthusiasts, aviation fans, and STEM learners",
        ["Documentary", "Faceless visual essay", "Whiteboard explanation"],
        ["Technical reading", "Source verification", "Visual storytelling"],
        "Laptop + free vector/diagram tool + mic",
        "moderate",
        "moderate",
        ["Channel memberships", "Explainer courses", "Sponsor integrations"],
        "moderate",
        ["Cite primary public sources cleanly", "Focus on beginner-friendly visual analogies"],
        ["Source citation habits", "Pacing long scripts", "Storyboarding diagrams"],
    ),
    (
        "lifestyle",
        "Budget-Friendly Home Cooking & Meal Prep",
        "Simple, realistic weekday recipes focused on time, nutrition, and minimal kitchen waste.",
        "Working professionals, students, and busy families",
        ["Overhead cooking vlog", "Voice-over recipe", "Short-form tip"],
        ["Cooking", "Overhead framing", "Concise narration"],
        "Smartphone + tabletop tripod + natural window light",
        "beginner",
        "high",
        ["Digital recipe packs", "Kitchen brand collaborations", "Ad programs"],
        "high",
        ["Time-boxed 15-minute recipes with cost breakdowns", "Batch-prep calendars"],
        ["Smartphone lighting", "Natural sound design", "Recipe card overlays"],
    ),
]


def seed_catalog(db: Session) -> None:
    if db.query(CreatorCategory).filter(CreatorCategory.owner_user_id.is_(None)).first():
        return
    cat_map: dict[str, CreatorCategory] = {}
    for slug, name, desc, group in DEFAULT_CATEGORIES:
        cat = CreatorCategory(
            owner_user_id=None,
            slug=slug,
            name=name,
            description=desc,
            group_name=group,
            is_custom=False,
        )
        db.add(cat)
        db.flush()
        cat_map[slug] = cat

    for row in DEFAULT_NICHES:
        (
            cat_slug, name, desc, audience, formats, skills, equip,
            diff, access, monetization, comp, differentiation, learn_first,
        ) = row
        db.add(Niche(
            category_id=cat_map[cat_slug].id,
            owner_user_id=None,
            name=name,
            description=desc,
            target_audience=audience,
            recommended_formats=formats,
            useful_skills=skills,
            equipment_needed=equip,
            creation_difficulty=diff,
            beginner_accessibility=access,
            monetization_options=monetization,
            apparent_competitiveness=comp,
            differentiation_opportunities=differentiation,
            what_to_learn_first=learn_first,
            data_label="ai_suggestion",
            source_citation="Starter catalog curated for exploration — not verified market volume data.",
        ))
    db.commit()
