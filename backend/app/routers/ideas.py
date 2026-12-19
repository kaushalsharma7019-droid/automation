"""Content Ideas, Viral-Style Script Concepts & Text-Only Video Blueprint API.
Follows SRD v1.0 (FR-IDEA-1..5, FR-IDEA-6/7, FR-SCR-1..4, NFR-12):
- Generates 30+ personalized ideas per request grounded in real user profile data.
- Viral-style script concepts NEVER guarantee views/virality, and live trend APIs are
  explicitly reported as disabled when unconfigured.
- Text-only video generation produces a structured scene-by-scene storyboard, overlays,
  voiceover text, and visual prompts without fabricating any rendered video file.
"""

from datetime import datetime, timezone
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import (
    ContentIdea,
    ContentProject,
    CreatorGoal,
    CreatorProfile,
    ProjectScene,
    SavedIdea,
    Script,
    ScriptVersion,
    Skill,
    UsageRecord,
    User,
    UserInterest,
)
from app.providers.ai import AIProvider

router = APIRouter(prefix="/api", tags=["ideas"])

STYLES = [
    "Professional",
    "Educational",
    "Conversational",
    "Entertaining",
    "Storytelling",
    "Documentary",
    "Informative",
    "Inspirational",
    "Humorous",
]

IDEA_TEMPLATES = [
    ("5 Common Myths About {topic} (And What Actually Works)", "Myth-buster", "Most beginners get {topic} backwards—here are the five mistakes I see most often.", "60 sec", "beginner", "Split-screen: 'Myth vs Reality' bold label"),
    ("How to Start {topic} With Zero Budget in 2026", "Practical guide", "You don't need expensive gear to start learning {topic}. Start with this exact checklist.", "75 sec", "beginner", "Clean text 'ZERO BUDGET' + simple checklist icons"),
    ("{topic} Explained Like You're 12 (Plain Language)", "Explainer", "If {topic} always sounded confusing, watch the next 45 seconds.", "45 sec", "beginner", "Simple diagram + 3-word headline"),
    ("The 3-Step Framework I Use for {topic}", "Framework", "Whenever I approach {topic}, I follow these exact three steps in order.", "60 sec", "intermediate", "Numbered '1 → 2 → 3' minimal graphic"),
    ("Before vs After: One Tiny Change in {topic}", "Comparison", "Same goal, same time—only one habit in {topic} changed.", "50 sec", "beginner", "Side-by-side Before/After label"),
    ("Stop Doing This When Learning {topic}", "Warning / Tip", "This single habit quietly slows down almost everyone starting {topic}.", "40 sec", "beginner", "Red cross over common mistake, clean background"),
    ("Day in the Life: Practicing {topic} for 30 Minutes", "Routine / Vlog", "What does realistic daily practice in {topic} actually look like?", "90 sec", "beginner", "Clock badge '30 MIN' + authentic workspace frame"),
    ("I Tried a Simple {topic} Experiment — Honest Results", "Storytelling", "Instead of guessing whether this {topic} tip works, I tested it myself.", "3–5 min", "intermediate", "Honest journal/note visual + 'HONEST TEST'"),
    ("Top 7 Free Resources to Learn {topic} Faster", "Listicle", "Save this list—these free tools make {topic} far easier to practice.", "60 sec", "beginner", "Grid of clean icon cards + '7 FREE TOOLS'"),
    ("One Question Beginners Always Ask About {topic}", "Q&A", "Everyone wonders this about {topic}, yet almost nobody answers it plainly.", "45 sec", "beginner", "Speech bubble question on clean canvas"),
    ("The Hidden History Behind {topic}", "Documentary", "Most people use {topic} every day without knowing how it started.", "4–6 min", "intermediate", "Timeline visual + archival-style title card"),
    ("Checklist: Your First Week With {topic}", "Tutorial", "Follow this calm 7-day plan so you don't get overwhelmed by {topic}.", "60 sec", "beginner", "Calendar grid 'DAY 1–7'"),
    ("3 Mistakes I Made Early in {topic} (So You Don't Have To)", "Lesson learned", "If I were starting {topic} from scratch today, I'd skip these three detours.", "70 sec", "beginner", "3 numbered badges + candid headline"),
    ("Quick Breakdown: How {topic} Connects to Everyday Life", "Explainer", "You already see {topic} every single day—here's where it hides.", "55 sec", "beginner", "Everyday object highlight + arrow caption"),
    ("How to Explain {topic} in Just 30 Seconds", "Challenge", "Can you summarize the core of {topic} before this timer runs out?", "35 sec", "intermediate", "Stopwatch graphic '30 SEC'"),
]

# Build 30 distinct patterns by pairing with a second angle set
IDEA_TEMPLATES_PART2 = [
    ("Beginner Roadmap for {topic}: Week 1 to Week 4", "Roadmap", "Don't try to learn everything at once—here is a four-week order for {topic}.", "3–4 min", "beginner", "4-step ladder visual"),
    ("What Nobody Tells You About Staying Consistent With {topic}", "Honest take", "Motivation fades fast—here's what actually keeps {topic} going.", "60 sec", "beginner", "Minimal quote card on clean light background"),
    ("Tool Comparison: Free vs Paid Options for {topic}", "Comparison", "Before spending money on {topic}, see what free options already cover.", "4 min", "intermediate", "Clean two-column Free vs Paid chart"),
    ("Case Study: A Simple Real-World Example of {topic}", "Case study", "Theory is nice, but watching {topic} work in real life makes it click.", "3–5 min", "intermediate", "Magnifying glass over annotated example"),
    ("Speed Run: Setting Up Your {topic} Workspace", "Tutorial", "Here's how to set up everything for {topic} in under five minutes.", "50 sec", "beginner", "Top-down clean desk frame + timer"),
    ("Do You Really Need Expensive Gear for {topic}?", "Myth-buster", "Short answer: no. Here's what actually matters first in {topic}.", "45 sec", "beginner", "Simple phone vs pro setup comparison"),
    ("5 Terms in {topic} Explained Without Jargon", "Glossary", "These five words make {topic} sound harder than it really is.", "60 sec", "beginner", "Flashcard-style definition pop-in"),
    ("How to Practice {topic} in Just 10 Minutes a Day", "Micro-habit", "No free hour? Here's a realistic 10-minute routine for {topic}.", "45 sec", "beginner", "Small timer graphic '10 MIN/DAY'"),
    ("Ask Yourself These 3 Questions Before Starting {topic}", "Strategy", "Five minutes of clarity now saves weeks of confusion in {topic}.", "55 sec", "beginner", "Three clean question marks card"),
    ("A Simple Template You Can Copy for {topic}", "Template", "Here is the exact blank structure I use whenever I work on {topic}.", "60 sec", "beginner", "Clean wireframe template preview"),
    ("How to Spot Bad Advice About {topic}", "Critical thinking", "Not every trending tip on {topic} is accurate—look for these red flags.", "70 sec", "intermediate", "Warning badge + 'CHECK SOURCES'"),
    ("Behind the Scenes: How I Prepare a {topic} Piece", "BTS", "Most people only see the final output—here's the messy draft process for {topic}.", "80 sec", "beginner", "Notebook / draft screen split"),
    ("FAQ Rapid Fire: Answering 5 Quick {topic} Questions", "Q&A", "Five questions, five honest answers, zero fluff.", "60 sec", "beginner", "Bold '5 Q&As' stacked card"),
    ("What Changed in {topic} — A Beginner's Update", "Commentary", "A plain-language check-in on what matters right now for {topic} learners.", "3 min", "intermediate", "Clean date stamp + 'UPDATE' label"),
    ("Your First Milestone in {topic} (And How to Reach It)", "Inspirational", "Forget giant numbers—here is the first realistic milestone in {topic}.", "60 sec", "beginner", "Single flag marker on a clean path"),
]

ALL_TEMPLATES = IDEA_TEMPLATES + IDEA_TEMPLATES_PART2  # Exactly 30 distinct templates


class GenerateIdeasRequest(BaseModel):
    topic: Optional[str] = Field(default=None, max_length=120)
    style: str = "Educational"
    platform: Optional[str] = Field(default=None, max_length=80)
    count: int = Field(default=30, ge=30, le=50)


class SaveIdeaToggleRequest(BaseModel):
    saved: bool = True
    is_favourite: bool = False
    notes: str = ""


class RejectIdeaRequest(BaseModel):
    rejected: bool = True


class ScriptIdeasRequest(BaseModel):
    language: Literal["en", "hi", "hinglish"] = "en"
    target_duration_sec: int = Field(default=60, ge=15, le=900)
    style: Optional[str] = None


class TextVideoRequest(BaseModel):
    language: Literal["en", "hi", "hinglish"] = "en"
    format_type: str = "faceless"
    aspect_ratio: Literal["9:16", "16:9", "1:1"] = "9:16"
    target_duration_sec: int = Field(default=60, ge=15, le=900)
    script_angle: Optional[str] = None
    script_hook: Optional[str] = None
    script_body: Optional[str] = None


class SaveScriptFromIdeaRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=240)
    language: Literal["en", "hi", "hinglish"] = "en"
    tone: str = "Conversational"
    target_duration_sec: int = 60
    sections: dict[str, Any] = Field(default_factory=dict)
    full_text: str = ""


class SaveProjectFromPlanRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=240)
    format_type: str = "faceless"
    aspect_ratio: Literal["9:16", "16:9", "1:1"] = "9:16"
    scenes: list[dict[str, Any]] = Field(default_factory=list)


def _serialize_idea(idea: ContentIdea, saved: Optional[SavedIdea]) -> dict[str, Any]:
    return {
        "id": idea.id,
        "title": idea.title,
        "topic_description": idea.topic_description,
        "target_audience": idea.target_audience,
        "value_rationale": idea.value_rationale,
        "recommended_format": idea.recommended_format,
        "suggested_platform": idea.suggested_platform,
        "opening_hook": idea.opening_hook,
        "estimated_duration": idea.estimated_duration,
        "difficulty": idea.difficulty,
        "style": idea.style,
        "required_resources": idea.required_resources or [],
        "thumbnail_concept": idea.thumbnail_concept,
        "follow_up_topics": idea.follow_up_topics or [],
        "data_label": idea.data_label,
        "status": idea.status,
        "is_saved": saved is not None,
        "is_favourite": bool(saved.is_favourite) if saved else False,
        "notes": saved.notes if saved else "",
        "created_at": idea.created_at.isoformat(),
    }


def _get_user_context(db: Session, user: User) -> dict[str, Any]:
    profile = db.query(CreatorProfile).filter(CreatorProfile.user_id == user.id).first()
    interests = [i.name for i in db.query(UserInterest).filter(UserInterest.user_id == user.id, UserInterest.deleted_at.is_(None)).all()]
    skills = [s.name for s in db.query(Skill).filter(Skill.user_id == user.id, Skill.deleted_at.is_(None)).all()]
    goals = [g.title for g in db.query(CreatorGoal).filter(CreatorGoal.user_id == user.id, CreatorGoal.deleted_at.is_(None)).all()]
    return {
        "interests": interests,
        "skills": skills,
        "goals": goals,
        "camera_preference": profile.camera_preference if profile else "undecided",
        "platforms": profile.preferred_platforms if profile and profile.preferred_platforms else ["YouTube Shorts", "Instagram Reels", "YouTube"],
        "languages": profile.spoken_languages if profile and profile.spoken_languages else ["English"],
    }


def _build_viral_style_scripts(idea: ContentIdea, language: str, duration_sec: int, style: str) -> list[dict[str, Any]]:
    topic = idea.title
    hook_seed = idea.opening_hook or f"Here's a clearer way to think about {topic}."
    dur_label = f"~{duration_sec}s"

    if language == "hi":
        return [
            {
                "id": "curiosity-gap",
                "angle": "जिज्ञासा हुक (Curiosity Gap)",
                "format_tag": "High-retention format inspiration",
                "estimated_duration": dur_label,
                "language": "hi",
                "hook": f"ज़्यादातर लोग '{topic}' को लेकर एक बड़ी गलती करते हैं — अगले {min(duration_sec, 60)} सेकंड में समझिए सही तरीका।",
                "sections": {
                    "hook": f"ज़्यादातर लोग '{topic}' को लेकर एक बड़ी गलती करते हैं — आज इसे सीधे शब्दों में साफ करते हैं।",
                    "intro": f"यह वीडियो खास तौर पर उन लोगों के लिए है जो {idea.target_audience} हैं।",
                    "main": "1) आम भ्रम क्या है। 2) असली वजह क्या है। 3) आप आज ही एक छोटा व्यावहारिक कदम क्या उठा सकते हैं।",
                    "examples": "अपना खुद का एक सच्चा या सरल रोज़मर्रा का उदाहरण जोड़ें (बिना बढ़ा-चढ़ाकर बताए)।",
                    "transitions": "यहाँ एक छोटी सी बात और ज़रूरी है…",
                    "conclusion": "सीधे और साफ़ तरीके से शुरू करना ही सबसे ज़्यादा काम आता है।",
                    "cta": "अगर यह उपयोगी लगा तो इसे सेव करें और कमेंट में लिखें कि अगला हिस्सा किस विषय पर चाहिए।",
                },
                "pacing_note": "पहले 3 सेकंड में मुख्य समस्या दिखाएं, हर 5–7 सेकंड में दृश्य या टेक्स्ट बदलें।",
                "virality_note": "यह केवल वायरल-स्टाइल स्ट्रक्चर प्रेरणा है — व्यूज़ या वायरल होने की कोई गारंटी नहीं है।",
            },
            {
                "id": "myth-buster",
                "angle": "मिथक बनाम सच (Myth vs Reality)",
                "format_tag": "Pattern-interrupt format",
                "estimated_duration": dur_label,
                "language": "hi",
                "hook": f"रुकिए! '{topic}' के बारे में जो आपने बार-बार सुना है, वह हमेशा पूरा सच नहीं होता।",
                "sections": {
                    "hook": f"रुकिए! '{topic}' पर यह आम सलाह आपके काम को धीमा कर सकती है।",
                    "intro": "सीधा सच क्या है, 3 छोटे पॉइंट्स में देखते हैं।",
                    "main": "पॉइंट 1: पुराना तरीका बनाम साफ़ तरीका। पॉइंट 2: शुरुआत में क्या छोड़ दें। पॉइंट 3: असली फोकस कहाँ रखें।",
                    "examples": "एक छोटा 'पहले बनाम बाद में' उदाहरण साझा करें।",
                    "transitions": "अब सबसे काम का हिस्सा…",
                    "conclusion": "बड़ी तैयारी से ज़्यादा ज़रूरी है सही दिशा में पहला कदम।",
                    "cta": "कौन सा पॉइंट आपको सबसे काम का लगा? कमेंट में बताएं।",
                },
                "pacing_note": "स्क्रीन पर 'मिथक' और 'सच' का साफ़ लेबल रखें ताकि म्यूट पर भी समझ आए।",
                "virality_note": "केवल प्रारूप प्रेरणा — डेटा-सत्यापित दावा या गारंटी नहीं।",
            },
            {
                "id": "quick-win",
                "angle": "3-स्टेप तेज़ समाधान (Quick Win)",
                "format_tag": "Actionable checklist",
                "estimated_duration": dur_label,
                "language": "hi",
                "hook": f"अगर आपके पास आज सिर्फ 10 मिनट हैं, तो '{topic}' की शुरुआत ऐसे करें।",
                "sections": {
                    "hook": f"'{topic}' के लिए कोई लंबा कोर्स नहीं — सिर्फ ये 3 आसान स्टेप्स।",
                    "intro": "इसे आप अभी देखकर नोट कर सकते हैं।",
                    "main": "स्टेप 1: एक मुख्य लक्ष्य चुनें। स्टेप 2: सबसे सरल उदाहरण से अभ्यास करें। स्टेप 3: छोटा फीडबैक लेकर सुधार करें।",
                    "examples": "हर स्टेप के साथ 1 छोटा ठोस एक्शन दिखाएं।",
                    "transitions": "आखिरी स्टेप सबसे ज़्यादा छूट जाता है…",
                    "conclusion": "पहला ड्राफ्ट परफेक्ट नहीं, बस पूरा होना चाहिए।",
                    "cta": "इस चेकलिस्ट को सेव करें ताकि दोबारा देख सकें।",
                },
                "pacing_note": "हर स्टेप को ऊपर 1/3, 2/3, 3/3 बैज के साथ दिखाएं।",
                "virality_note": "केवल प्रारूप प्रेरणा — व्यूज़ की गारंटी नहीं।",
            },
        ]

    if language == "hinglish":
        return [
            {
                "id": "curiosity-gap",
                "angle": "Curiosity Gap Hook (Hinglish)",
                "format_tag": "High-retention format inspiration",
                "estimated_duration": dur_label,
                "language": "hinglish",
                "hook": f"Sach batao — '{topic}' start karte waqt almost sab log yahi 1 galti karte hain.",
                "sections": {
                    "hook": f"'{topic}' ko lekar sabse confusing part sirf {min(duration_sec, 60)} seconds mein clear karte hain.",
                    "intro": f"Agar aap {idea.target_audience} ho, toh ye practical breakdown save kar lo.",
                    "main": "1) Problem kya lagti hai. 2) Actually kya matter karta hai. 3) Aaj hi aapka pehla simple step kya hona chahiye.",
                    "examples": "Ek relatable real-life example ya mini demo add karo (no hype, sirf practical).",
                    "transitions": "Ab aata hai sabse important twist…",
                    "conclusion": "Simple start karo, test karo, aur feedback se improve karo.",
                    "cta": "Helpful laga toh save karo aur comment mein batao next part kis angle pe chahiye!",
                },
                "pacing_note": "First 3 seconds tight rakho; bold Hinglish subtitles add karo taaki silent viewers bhi dekhein.",
                "virality_note": "Viral-style format inspiration only — views ya virality ki guarantee nahi.",
            },
            {
                "id": "myth-buster",
                "angle": "Contrarian Myth-Buster (Hinglish)",
                "format_tag": "Pattern-interrupt format",
                "estimated_duration": dur_label,
                "language": "hinglish",
                "hook": f"Stop! '{topic}' ke baare mein ye popular advice shayad aapko slow kar rahi hai.",
                "sections": {
                    "hook": f"Wait — '{topic}' ke liye heavy setup ya perfection ki zaroorat nahi hai.",
                    "intro": "Seedha compare karte hain: Myth vs Reality.",
                    "main": "Myth: Pehle sab kuch seekhna zaroori hai. Reality: Chhote focused practice se jaldi clarity aati hai. Bonus tip: Apni language mein explain karo.",
                    "examples": "Ek Before vs After snippet ya simple analogy use karo.",
                    "transitions": "Aur yahan 90% beginners ruk jaate hain…",
                    "conclusion": "Clarity perfection se zyada strong hoti hai.",
                    "cta": "Agree ya disagree? Comments mein apna experience share karo.",
                },
                "pacing_note": "Top pe clean 'Myth / Reality' badge rakho aur har 4–6 seconds mein visual change karo.",
                "virality_note": "Format inspiration only — no guaranteed outcomes.",
            },
            {
                "id": "story-framework",
                "angle": "Mini Story → Lesson (Hinglish)",
                "format_tag": "Storytelling arc",
                "estimated_duration": dur_label,
                "language": "hinglish",
                "hook": f"Main pehle sochta tha '{topic}' bahut complicated hai — jab tak maine ye ek cheez try nahi ki.",
                "sections": {
                    "hook": f"Ek simple shift ne '{topic}' ko bilkul easy bana diya.",
                    "intro": "Here is the exact honest backstory in 2 lines.",
                    "main": "Situation: Kya struggle thi. Shift: Kaunsa chhota change try kiya. Takeaway: Aap isse kaise apply kar sakte ho.",
                    "examples": "Apna genuine note, draft, ya observation mention karo — fake stats mat dalo.",
                    "transitions": "Aur result dekh kar mujhe ek surprising lesson mila…",
                    "conclusion": "Chhota experiment hamesha blind guessing se better hai.",
                    "cta": "Aapka sabse bada doubt kya hai? Neeche pooch lo.",
                },
                "pacing_note": "Conversational voice tone rakho jaise kisi dost ko samjha rahe ho.",
                "virality_note": "Format inspiration only — no guaranteed outcomes.",
            },
        ]

    # Default: English — 5 crisp viral-style script structures
    return [
        {
            "id": "curiosity-gap",
            "angle": "Curiosity Gap + Direct Payoff",
            "format_tag": "High-retention format inspiration",
            "estimated_duration": dur_label,
            "language": "en",
            "hook": hook_seed,
            "sections": {
                "hook": hook_seed,
                "intro": f"If you are among {idea.target_audience}, here is the clearest breakdown without filler.",
                "main": f"Point 1: The real friction behind {topic}. Point 2: The overlooked principle that simplifies it. Point 3: One practical action you can test today.",
                "examples": "Walk through one concrete, real example from your own experience or a verified public source.",
                "transitions": "Now here is the part most people skip…",
                "conclusion": "You don't need perfection to start—just one clear, repeatable step.",
                "cta": "Save this for your next session and comment which step you want broken down next.",
            },
            "pacing_note": "Cut straight into the hook within the first 2 seconds. Shift visuals or on-screen text every 4–6 seconds.",
            "virality_note": "Viral-style format inspiration only — never a guarantee of views, followers, or virality.",
        },
        {
            "id": "contrarian-myth",
            "angle": "Contrarian Myth-Buster",
            "format_tag": "Pattern-interrupt format",
            "estimated_duration": dur_label,
            "language": "en",
            "hook": f"Stop believing this common advice about {topic}.",
            "sections": {
                "hook": f"Most advice around {topic} sounds smart—until you actually try it.",
                "intro": "Let's separate the common myth from what realistically works.",
                "main": "Myth: You need ideal tools and weeks of prep. Reality: Focused clarity and honest iteration beat over-planning. Action: Pick one tiny test and finish it.",
                "examples": "Show a quick Before vs After contrast with plain on-screen labels.",
                "transitions": "Here's why the simpler route works better…",
                "conclusion": "Simple beats complicated when you are trying to stay consistent.",
                "cta": "Agree or disagree? Share your honest take in the comments.",
            },
            "pacing_note": "Use a crisp split visual ('Myth' vs 'Reality') so viewers on mute immediately understand the arc.",
            "virality_note": "Format inspiration only — no guaranteed outcomes.",
        },
        {
            "id": "three-step-win",
            "angle": "3-Step Quick Win Checklist",
            "format_tag": "Save-worthy tutorial",
            "estimated_duration": dur_label,
            "language": "en",
            "hook": f"Here's a 3-step shortcut to make {topic} way less overwhelming.",
            "sections": {
                "hook": f"If {topic} feels messy, try this 3-step checklist.",
                "intro": "You can pause or save this frame as a reference.",
                "main": "Step 1: Define the single outcome you want. Step 2: Strip away every extra option. Step 3: Review one real result before changing anything.",
                "examples": "Demonstrate Step 2 with a real 10-second example.",
                "transitions": "Step 3 is where real clarity shows up…",
                "conclusion": "Keep the checklist visible until it becomes second nature.",
                "cta": "Bookmark this checklist so you can revisit it whenever you start.",
            },
            "pacing_note": "Display numbered badges (1/3, 2/3, 3/3) in the upper corner for visual momentum.",
            "virality_note": "Format inspiration only — no guaranteed outcomes.",
        },
        {
            "id": "story-to-lesson",
            "angle": "Story → Friction → Lesson",
            "format_tag": "Authentic storytelling",
            "estimated_duration": dur_label,
            "language": "en",
            "hook": f"I used to overthink {topic} until one tiny observation changed how I approach it.",
            "sections": {
                "hook": f"I kept getting stuck on {topic}—for one surprisingly simple reason.",
                "intro": "Here is what happened and what I learned from it.",
                "main": "Setup: What I was trying to do. Friction: Where I wasted effort. Shift: The honest adjustment that made things click.",
                "examples": "Replace placeholders with a real personal moment—never invent statistics or fake proof.",
                "transitions": "Looking back, the lesson was obvious…",
                "conclusion": "Progress comes from testing small honest adjustments, not copying hype.",
                "cta": "Have you hit a similar roadblock? Drop it below.",
            },
            "pacing_note": "Let your voice breathe on the lesson line—quiet contrast can outperform fast shouting.",
            "virality_note": "Format inspiration only — no guaranteed outcomes.",
        },
        {
            "id": "rapid-comparison",
            "angle": "Honest Rapid Comparison",
            "format_tag": "Decision helper",
            "estimated_duration": dur_label,
            "language": "en",
            "hook": f"Beginner vs Experienced approach to {topic} — spot the difference in {min(duration_sec, 45)} seconds.",
            "sections": {
                "hook": f"Here's the real difference between rushing {topic} and doing it calmly.",
                "intro": "Three quick side-by-side shifts to notice.",
                "main": "Shift 1: Guessing → Defining one question first. Shift 2: Over-producing → Clear message first. Shift 3: Copying trends → Adding your own context.",
                "examples": "Use clean side-by-side text cards so viewers can scan both options effortlessly.",
                "transitions": "The third shift makes the biggest difference long-term…",
                "conclusion": "You don't need to nail all three today—start with one.",
                "cta": "Which shift do you want to try first? Let me know.",
            },
            "pacing_note": "Match a subtle sound tick with each side-by-side reveal.",
            "virality_note": "Format inspiration only — no guaranteed outcomes.",
        },
    ]


def _build_text_video_plan(
    idea: ContentIdea,
    language: str,
    format_type: str,
    aspect_ratio: str,
    duration_sec: int,
    script_angle: Optional[str],
    script_hook: Optional[str],
    script_body: Optional[str],
) -> dict[str, Any]:
    hook_text = script_hook or idea.opening_hook or f"Here is a clearer take on {idea.title}."
    body_text = script_body or idea.topic_description or f"Walk through the key takeaway of {idea.title} with one honest example."

    # 5 crisp scenes sized to fit target duration
    weights = [0.12, 0.16, 0.34, 0.24, 0.14]
    raw_secs = [max(3, round(duration_sec * w)) for w in weights]
    t = 0
    ranges = []
    for d in raw_secs:
        ranges.append((t, t + d, d))
        t += d

    def _fmt(sec: int) -> str:
        return f"{sec // 60}:{sec % 60:02d}"

    visual_style = {
        "faceless": "Clean minimal motion graphics, subtle zoom, crisp typography cards, licensed stock visuals.",
        "talking_head": "Direct-to-camera eye-level framing, natural light, tight jump cuts, clean caption bar.",
        "slide_lesson": "High-contrast presentation slides, one idea per slide, gentle highlight transitions.",
        "tutorial": "Crisp screen capture zoomed 120–140% on the active button or text, pointer highlight.",
        "podcast": "Speaker label badge, subtle audio waveform animation, large readable quote captions.",
    }.get(format_type, "Clean, uncluttered visual framing with readable typography and consistent spacing.")

    orientation = "vertical 9:16" if aspect_ratio == "9:16" else ("widescreen 16:9" if aspect_ratio == "16:9" else "square 1:1")

    scenes = [
        {
            "order_index": 1,
            "time_range": f"{_fmt(ranges[0][0])}–{_fmt(ranges[0][1])}",
            "duration_sec": ranges[0][2],
            "title": "Opening Hook",
            "narration_text": hook_text,
            "on_screen_text": idea.title[:48],
            "subtitle_text": hook_text,
            "visual_direction": f"Open immediately on movement or a bold headline card ({orientation}). No slow logo intro.",
            "text_to_video_prompt": f"Clean editorial {orientation} opening shot representing '{idea.title}', crisp minimal background, subtle motion, high readability, no cluttered watermarks.",
            "transition": "hard_cut",
            "audio_note": "Clear voice upfront; keep background music subtle (royalty-free licensed track only).",
        },
        {
            "order_index": 2,
            "time_range": f"{_fmt(ranges[1][0])}–{_fmt(ranges[1][1])}",
            "duration_sec": ranges[1][2],
            "title": "Context & Promise",
            "narration_text": f"If you are part of {idea.target_audience}, here is the plain-language breakdown you can use right away.",
            "on_screen_text": "What you'll learn",
            "subtitle_text": f"Built for {idea.target_audience}.",
            "visual_direction": f"Show 2–3 concise bullet icons appearing as you mention them. {visual_style}",
            "text_to_video_prompt": f"Minimal {orientation} explainer graphic with 3 clean icons summarizing '{idea.title}', modern SaaS palette, calm lighting, smooth entrance.",
            "transition": "soft_slide",
            "audio_note": "Consistent speaking pace; add a gentle pop SFX if appropriate.",
        },
        {
            "order_index": 3,
            "time_range": f"{_fmt(ranges[2][0])}–{_fmt(ranges[2][1])}",
            "duration_sec": ranges[2][2],
            "title": "Core Breakdown",
            "narration_text": body_text,
            "on_screen_text": "1 · Core insight   2 · Simple step",
            "subtitle_text": body_text[:160],
            "visual_direction": f"Break this section into 2–3 quick visual beats (every 4–6 seconds) so viewers stay oriented. {visual_style}",
            "text_to_video_prompt": f"Step-by-step {orientation} visual breakdown for '{idea.title}', clear numbered labels, soft neutral background, balanced composition.",
            "transition": "crossfade",
            "audio_note": "Highlight key phrase with slight vocal emphasis; keep music low underneath speech.",
        },
        {
            "order_index": 4,
            "time_range": f"{_fmt(ranges[3][0])}–{_fmt(ranges[3][1])}",
            "duration_sec": ranges[3][2],
            "title": "Real Example / Proof",
            "narration_text": "Walk through one concrete, honest example—what worked, what felt tricky, and the single takeaway to remember.",
            "on_screen_text": "Real example (no hype)",
            "subtitle_text": "One practical example beats abstract theory.",
            "visual_direction": "Display an annotated screenshot, real notebook/draft, or simple Before → After text layout.",
            "text_to_video_prompt": f"Clean side-by-side comparison visual in {orientation} illustrating a real-world example of '{idea.title}', crisp typography, authentic feel.",
            "transition": "cut",
            "audio_note": "Pause half a beat after the main takeaway so the viewer absorbs it.",
        },
        {
            "order_index": 5,
            "time_range": f"{_fmt(ranges[4][0])}–{_fmt(ranges[4][1])}",
            "duration_sec": ranges[4][2],
            "title": "Takeaway & Call to Action",
            "narration_text": "Save this guide for later, and comment which follow-up topic you want next.",
            "on_screen_text": "Save · Follow up in comments",
            "subtitle_text": "Save this & share what to cover next.",
            "visual_direction": "Clean closing card with one clear action—avoid stacking 4 competing CTAs.",
            "text_to_video_prompt": f"Minimal calm closing frame in {orientation} with generous negative space for text overlay, subtle accent highlight, modern editorial look.",
            "transition": "fade_out",
            "audio_note": "Gentle music swell on final 2 seconds and clean fade out.",
        },
    ]

    full_text_lines = [
        f"CREATORPILOT AI — TEXT-ONLY VIDEO GENERATION PLAN",
        f"Idea: {idea.title}",
        f"Script Angle: {script_angle or 'Default structured angle'}",
        f"Format: {format_type} | Aspect Ratio: {aspect_ratio} | Language: {language} | Est. Duration: ~{t}s",
        f"Note: Text-only blueprint (no video file rendered; FFmpeg/video providers not configured).",
        "-" * 60,
    ]
    for s in scenes:
        full_text_lines.extend([
            f"SCENE {s['order_index']}: {s['title']} ({s['time_range']})",
            f"  Narration: {s['narration_text']}",
            f"  On-Screen Text: {s['on_screen_text']}",
            f"  Visual Direction: {s['visual_direction']}",
            f"  Text-to-Video Prompt: {s['text_to_video_prompt']}",
            f"  Transition: {s['transition']} | Audio: {s['audio_note']}",
            "",
        ])

    return {
        "mode": "text_only_blueprint",
        "render_status": "not_rendered",
        "honesty_notice": (
            "Text-only video generation blueprint. No video file has been rendered because FFmpeg "
            "or external video generation providers are not configured on this server."
        ),
        "license_reminder": (
            "If you later assemble footage, music, or fonts in Video Studio, use only assets whose "
            "license permits your intended export and keep attribution records."
        ),
        "idea_title": idea.title,
        "format_type": format_type,
        "aspect_ratio": aspect_ratio,
        "language": language,
        "estimated_total_sec": t,
        "thumbnail_text_prompt": idea.thumbnail_concept,
        "scenes": scenes,
        "plain_text": "\n".join(full_text_lines),
    }


@router.get("/ideas")
def list_ideas(
    filter_mode: str = Query("all", alias="filter"),
    style: Optional[str] = None,
    q: Optional[str] = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ideas = (
        db.query(ContentIdea)
        .filter(ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None))
        .order_by(ContentIdea.created_at.desc())
        .all()
    )
    saved_rows = db.query(SavedIdea).filter(SavedIdea.user_id == user.id).all()
    saved_map = {s.idea_id: s for s in saved_rows}

    result = []
    for idea in ideas:
        saved = saved_map.get(idea.id)
        if filter_mode == "saved" and saved is None:
            continue
        if filter_mode == "favourites" and not (saved and saved.is_favourite):
            continue
        if filter_mode == "rejected" and idea.status != "rejected":
            continue
        if filter_mode == "all" and idea.status == "rejected":
            continue
        if style and style != "All" and idea.style.lower() != style.lower():
            continue
        if q and q.strip():
            term = q.strip().lower()
            if term not in idea.title.lower() and term not in idea.topic_description.lower():
                continue
        result.append(_serialize_idea(idea, saved))

    ai = AIProvider()
    return {
        "items": result,
        "styles": STYLES,
        "counts": {
            "active": sum(1 for i in ideas if i.status == "active"),
            "saved": len(saved_rows),
            "favourites": sum(1 for s in saved_rows if s.is_favourite),
            "rejected": sum(1 for i in ideas if i.status == "rejected"),
        },
        "ai_provider_mode": "live" if ai.is_configured else "fallback",
        "trending_status": {
            "enabled": False,
            "message": "Live trending-topic research is disabled until a reliable current-source provider is connected (SRD FR-IDEA-6).",
        },
    }


@router.post("/ideas/generate", status_code=status.HTTP_201_CREATED)
async def generate_ideas(
    payload: GenerateIdeasRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ctx = _get_user_context(db, user)
    topic_pool = []
    if payload.topic and payload.topic.strip():
        topic_pool.append(payload.topic.strip())
    topic_pool.extend(ctx["interests"])
    topic_pool.extend(ctx["skills"])
    if not topic_pool:
        topic_pool = ["content creation", "learning new skills", "everyday productivity"]

    chosen_style = payload.style if payload.style in STYLES else "Educational"
    platforms = [payload.platform] if payload.platform else ctx["platforms"]
    cam = ctx["camera_preference"]
    default_fmt = (
        "Faceless explainer"
        if cam == "faceless"
        else ("Voice-over walkthrough" if cam == "voice_only" else "Talking-head / Hybrid")
    )

    ai = AIProvider()
    source_mode = "rule_engine"
    created: list[ContentIdea] = []

    if ai.is_configured:
        # Attempt server-side Claude generation when configured
        system_prompt = (
            "Return ONLY valid JSON with key 'ideas' as a list of objects containing: "
            "title, topic_description, target_audience, value_rationale, recommended_format, "
            "suggested_platform, opening_hook, estimated_duration, difficulty, thumbnail_concept, "
            "required_resources (list of str), follow_up_topics (list of str). "
            "Never promise virality, views, or income."
        )
        user_prompt = (
            f"Generate {payload.count} distinct, practical content ideas in style '{chosen_style}' "
            f"for topics {topic_pool[:4]} and platforms {platforms[:3]}. User context: {ctx}"
        )
        ai_res = await ai.generate_json(system_prompt, user_prompt, max_tokens=3200)
        if ai_res and isinstance(ai_res.get("ideas"), list) and len(ai_res["ideas"]) >= 1:
            source_mode = "ai_claude"
            for item in ai_res["ideas"][: payload.count]:
                idea = ContentIdea(
                    user_id=user.id,
                    title=str(item.get("title", "Untitled Idea"))[:255],
                    topic_description=str(item.get("topic_description", "")),
                    target_audience=str(item.get("target_audience", f"People interested in {topic_pool[0]}")),
                    value_rationale=str(item.get("value_rationale", "")),
                    recommended_format=str(item.get("recommended_format", default_fmt)),
                    suggested_platform=str(item.get("suggested_platform", platforms[0])),
                    opening_hook=str(item.get("opening_hook", "")),
                    estimated_duration=str(item.get("estimated_duration", "60 sec")),
                    difficulty=str(item.get("difficulty", "beginner")),
                    style=chosen_style,
                    required_resources=list(item.get("required_resources") or ["Script notes", "Microphone"]),
                    thumbnail_concept=str(item.get("thumbnail_concept", "")),
                    follow_up_topics=list(item.get("follow_up_topics") or []),
                    data_label="ai_suggestion",
                    status="active",
                )
                db.add(idea)
                created.append(idea)

    if not created:
        for i in range(payload.count):
            tmpl_title, fmt_tag, hook_tmpl, est_dur, diff, thumb = ALL_TEMPLATES[i % len(ALL_TEMPLATES)]
            t = topic_pool[i % len(topic_pool)]
            plat = platforms[i % len(platforms)]
            idea = ContentIdea(
                user_id=user.id,
                title=tmpl_title.format(topic=t),
                topic_description=f"A {chosen_style.lower()} {fmt_tag.lower()} piece centered on {t}, tailored to your profile and designed to be filmed calmly.",
                target_audience=f"Curious learners and beginners exploring {t}",
                value_rationale=f"Derived from your topic/interest '{t}' using a repeatable {fmt_tag.lower()} format (no guaranteed virality).",
                recommended_format=f"{default_fmt} · {fmt_tag}",
                suggested_platform=plat,
                opening_hook=hook_tmpl.format(topic=t),
                estimated_duration=est_dur,
                difficulty=diff,
                style=chosen_style,
                required_resources=["Short outline / script", "Clean audio mic", "Optional slides or stock visuals"],
                thumbnail_concept=thumb,
                follow_up_topics=[f"Part 2: Common questions on {t}", f"Practical checklist for {t}"],
                data_label="ai_suggestion",
                status="active",
            )
            db.add(idea)
            created.append(idea)

    db.add(UsageRecord(
        user_id=user.id,
        feature="idea_batch_30",
        provider=source_mode,
        credits_used=0.0,
        metadata_json={"count": len(created), "style": chosen_style},
    ))
    db.commit()
    for c in created:
        db.refresh(c)

    return {
        "generated_count": len(created),
        "source_mode": source_mode,
        "items": [_serialize_idea(c, None) for c in created],
    }


@router.get("/ideas/{idea_id}")
def get_idea_detail(idea_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    idea = (
        db.query(ContentIdea)
        .filter(ContentIdea.id == idea_id, ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None))
        .first()
    )
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")
    saved = db.query(SavedIdea).filter(SavedIdea.user_id == user.id, SavedIdea.idea_id == idea.id).first()
    linked_scripts = (
        db.query(Script)
        .filter(Script.user_id == user.id, Script.idea_id == idea.id, Script.deleted_at.is_(None))
        .order_by(Script.created_at.desc())
        .all()
    )
    return {
        "idea": _serialize_idea(idea, saved),
        "linked_scripts": [
            {"id": s.id, "title": s.title, "language": s.language, "tone": s.tone, "created_at": s.created_at.isoformat()}
            for s in linked_scripts
        ],
        "script_ideas_preview": _build_viral_style_scripts(idea, "en", 60, idea.style),
        "trending_status": {
            "enabled": False,
            "message": "Live trending feeds are not connected. Script angles below are viral-style format inspirations, not live trend rankings or guarantees.",
        },
    }


@router.post("/ideas/{idea_id}/save")
def toggle_save_idea(
    idea_id: str,
    payload: SaveIdeaToggleRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    idea = db.query(ContentIdea).filter(ContentIdea.id == idea_id, ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).first()
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")
    existing = db.query(SavedIdea).filter(SavedIdea.user_id == user.id, SavedIdea.idea_id == idea.id).first()
    if not payload.saved and not payload.is_favourite:
        if existing:
            db.delete(existing)
            db.commit()
        return _serialize_idea(idea, None)
    if existing:
        existing.is_favourite = payload.is_favourite
        if payload.notes:
            existing.notes = payload.notes
        db.commit()
        db.refresh(existing)
        return _serialize_idea(idea, existing)
    row = SavedIdea(user_id=user.id, idea_id=idea.id, is_favourite=payload.is_favourite, notes=payload.notes)
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_idea(idea, row)


@router.post("/ideas/{idea_id}/reject")
def toggle_reject_idea(
    idea_id: str,
    payload: RejectIdeaRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    idea = db.query(ContentIdea).filter(ContentIdea.id == idea_id, ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).first()
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")
    idea.status = "rejected" if payload.rejected else "active"
    db.commit()
    saved = db.query(SavedIdea).filter(SavedIdea.user_id == user.id, SavedIdea.idea_id == idea.id).first()
    return _serialize_idea(idea, saved)


@router.post("/ideas/{idea_id}/script-ideas")
async def generate_script_ideas(
    idea_id: str,
    payload: ScriptIdeasRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    idea = db.query(ContentIdea).filter(ContentIdea.id == idea_id, ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).first()
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")

    scripts = _build_viral_style_scripts(idea, payload.language, payload.target_duration_sec, payload.style or idea.style)
    return {
        "idea_id": idea.id,
        "language": payload.language,
        "source_mode": "format_inspiration_engine",
        "trending_enabled": False,
        "honesty_notice": "These are viral-style format inspirations (not live trending claims and no views or virality are guaranteed).",
        "script_ideas": scripts,
    }


@router.post("/ideas/{idea_id}/text-video-plan")
def generate_text_video_plan(
    idea_id: str,
    payload: TextVideoRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    idea = db.query(ContentIdea).filter(ContentIdea.id == idea_id, ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).first()
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")

    return _build_text_video_plan(
        idea=idea,
        language=payload.language,
        format_type=payload.format_type,
        aspect_ratio=payload.aspect_ratio,
        duration_sec=payload.target_duration_sec,
        script_angle=payload.script_angle,
        script_hook=payload.script_hook,
        script_body=payload.script_body,
    )


@router.post("/ideas/{idea_id}/save-script", status_code=status.HTTP_201_CREATED)
def save_script_from_idea(
    idea_id: str,
    payload: SaveScriptFromIdeaRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    idea = db.query(ContentIdea).filter(ContentIdea.id == idea_id, ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).first()
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")

    full_text = payload.full_text.strip() or "\n\n".join(
        f"[{k.upper()}]\n{v}" for k, v in payload.sections.items() if v
    )
    script = Script(
        user_id=user.id,
        idea_id=idea.id,
        title=payload.title.strip(),
        script_type="short_form" if payload.target_duration_sec <= 90 else "long_form",
        language=payload.language,
        tone=payload.tone,
        target_duration_sec=payload.target_duration_sec,
        sections=payload.sections,
        full_text=full_text,
        current_version=1,
    )
    db.add(script)
    db.flush()
    db.add(ScriptVersion(
        script_id=script.id,
        user_id=user.id,
        version_number=1,
        change_summary="Created from opened idea workspace",
        sections=payload.sections,
        full_text=full_text,
    ))
    db.commit()
    db.refresh(script)
    return {"id": script.id, "title": script.title, "language": script.language, "created_at": script.created_at.isoformat()}


@router.post("/ideas/{idea_id}/save-project", status_code=status.HTTP_201_CREATED)
def save_project_from_plan(
    idea_id: str,
    payload: SaveProjectFromPlanRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    idea = db.query(ContentIdea).filter(ContentIdea.id == idea_id, ContentIdea.user_id == user.id, ContentIdea.deleted_at.is_(None)).first()
    if not idea:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")

    project = ContentProject(
        user_id=user.id,
        title=payload.title.strip(),
        format_type=payload.format_type,
        aspect_ratio=payload.aspect_ratio,
        status="draft",
        timeline_state={"mode": "text_only_blueprint", "idea_id": idea.id},
    )
    db.add(project)
    db.flush()
    running_sec = 0.0
    for idx, s in enumerate(payload.scenes):
        dur = max(1.0, float(s.get("duration_sec", 5)))
        start_sec = round(running_sec, 2)
        end_sec = round(running_sec + dur, 2)
        running_sec = end_sec
        db.add(ProjectScene(
            project_id=project.id,
            user_id=user.id,
            order_index=idx + 1,
            title=str(s.get("title", f"Scene {idx + 1}"))[:190],
            duration_sec=dur,
            start_sec=start_sec,
            end_sec=end_sec,
            narration_text=str(s.get("narration_text", "")),
            subtitle_text=str(s.get("subtitle_text", "")),
            transition=str(s.get("transition", "none"))[:38],
            overlays=[
                {"type": "on_screen_text", "text": s.get("on_screen_text", "")},
                {"type": "text_to_video_prompt", "text": s.get("text_to_video_prompt", "")},
                {"type": "visual_direction", "text": s.get("visual_direction", "")},
            ],
        ))
    db.commit()
    db.refresh(project)
    return {"id": project.id, "title": project.title, "scenes_count": len(payload.scenes), "status": project.status}


@router.get("/scripts")
def list_user_scripts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Script)
        .filter(Script.user_id == user.id, Script.deleted_at.is_(None))
        .order_by(Script.updated_at.desc())
        .all()
    )
    return {
        "items": [
            {
                "id": s.id,
                "idea_id": s.idea_id,
                "title": s.title,
                "script_type": s.script_type,
                "language": s.language,
                "tone": s.tone,
                "target_duration_sec": s.target_duration_sec,
                "sections": s.sections,
                "full_text": s.full_text,
                "current_version": s.current_version,
                "updated_at": s.updated_at.isoformat(),
            }
            for s in rows
        ]
    }


@router.delete("/scripts/{script_id}")
def delete_script(script_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.query(Script).filter(Script.id == script_id, Script.user_id == user.id, Script.deleted_at.is_(None)).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Script not found.")
    row.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Script removed."}


@router.get("/projects")
def list_user_projects(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(ContentProject)
        .filter(ContentProject.user_id == user.id, ContentProject.deleted_at.is_(None))
        .order_by(ContentProject.updated_at.desc())
        .all()
    )
    result = []
    for p in rows:
        scenes = (
            db.query(ProjectScene)
            .filter(ProjectScene.project_id == p.id, ProjectScene.deleted_at.is_(None))
            .order_by(ProjectScene.order_index.asc())
            .all()
        )
        result.append({
            "id": p.id,
            "title": p.title,
            "format_type": p.format_type,
            "aspect_ratio": p.aspect_ratio,
            "status": p.status,
            "timeline_state": p.timeline_state,
            "scenes_count": len(scenes),
            "scenes": [
                {
                    "id": sc.id,
                    "order_index": sc.order_index,
                    "title": sc.title,
                    "duration_sec": sc.duration_sec,
                    "start_sec": sc.start_sec,
                    "end_sec": sc.end_sec,
                    "narration_text": sc.narration_text,
                    "subtitle_text": sc.subtitle_text,
                    "transition": sc.transition,
                    "overlays": sc.overlays,
                }
                for sc in scenes
            ],
            "updated_at": p.updated_at.isoformat(),
        })
    return {"items": result}
