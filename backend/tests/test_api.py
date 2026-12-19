import io
import os
import sys
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite:///./data/test_creatorpilot.db"
os.environ["UPLOAD_DIR"] = "./data/test_uploads"

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture(scope="module")
def client():
    from app.database import engine
    test_db = Path("./data/test_creatorpilot.db")
    if test_db.exists():
        test_db.unlink()
    with TestClient(app) as c:
        yield c
    engine.dispose()
    if test_db.exists():
        try:
            test_db.unlink()
        except PermissionError:
            pass


def test_health_and_plans(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert isinstance(body["providers"], list)
    assert any(p["name"] == "FFmpeg Video Renderer" for p in body["providers"])

    plans_res = client.get("/api/plans")
    assert plans_res.status_code == 200
    plan_codes = [p["code"] for p in plans_res.json()["plans"]]
    assert plan_codes == ["free", "creator", "pro", "business"]


def test_full_milestone1_user_flow(client):
    # 1. Signup
    signup = client.post("/api/auth/signup", json={
        "full_name": "Asha Verma",
        "email": "asha@example.com",
        "password": "StrongPassword123",
        "preferred_language": "en",
    })
    assert signup.status_code == 201
    data = signup.json()
    token = data["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Duplicate signup blocked
    dup = client.post("/api/auth/signup", json={
        "full_name": "Asha",
        "email": "asha@example.com",
        "password": "StrongPassword123",
    })
    assert dup.status_code == 409

    # 2. Invalid login rejected
    bad_login = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "wrong"})
    assert bad_login.status_code == 401

    # 3. Initial dashboard shows honest zeros & empty lists
    home0 = client.get("/api/dashboard/home", headers=headers)
    assert home0.status_code == 200
    h0 = home0.json()
    assert h0["welcome_name"] == "Asha Verma"
    assert h0["progress"]["ideas_count"] == 0
    assert h0["progress"]["scripts_count"] == 0
    assert h0["progress"]["projects_count"] == 0
    assert h0["recent_projects"] == []
    assert h0["next_action"]["href"] == "/onboarding"

    # 4. Save onboarding progress (partially, testing skippable flow)
    save = client.put("/api/onboarding", headers=headers, json={
        "step": "interests",
        "interests": [{"name": "Science Communication", "category": "education", "intensity": "passionate"}],
        "skills": [{"name": "Teaching", "proficiency": "intermediate"}],
        "goals": [{"goal_type": "education", "title": "Publish my first 5 explainers"}],
        "spoken_languages": ["English", "Hindi"],
        "camera_preference": "faceless",
        "available_time_hours_week": 5,
        "budget_tier": "free",
        "preferred_platforms": ["YouTube"],
        "preferred_formats": ["Slide lesson"],
    })
    assert save.status_code == 200
    assert len(save.json()["interests"]) == 1

    # 5. Document upload requires explicit consent
    no_consent = client.post(
        "/api/onboarding/documents",
        headers=headers,
        files={"file": ("notes.txt", io.BytesIO(b"Teaching physics for 4 years"), "text/plain")},
        data={"consent_confirmed": "false"},
    )
    assert no_consent.status_code == 400

    with_consent = client.post(
        "/api/onboarding/documents",
        headers=headers,
        files={"file": ("notes.txt", io.BytesIO(b"Teaching physics for 4 years"), "text/plain")},
        data={"consent_confirmed": "true"},
    )
    assert with_consent.status_code == 201
    doc_id = with_consent.json()["id"]

    # Delete document & derived data
    del_doc = client.delete(f"/api/onboarding/documents/{doc_id}", headers=headers)
    assert del_doc.status_code == 200

    # 6. Generate personalized profile with explanations
    gen = client.post("/api/onboarding/generate-profile", headers=headers)
    assert gen.status_code == 200
    gp = gen.json()["generated_profile"]
    assert gp["data_label"] == "ai_suggestion"
    assert len(gp["suitable_formats"]) >= 1
    assert gp["suitable_formats"][0]["reason"]
    assert len(gp["learning_roadmap"]) >= 3

    # 7. Dashboard now reflects real saved state
    home1 = client.get("/api/dashboard/home", headers=headers)
    assert home1.status_code == 200
    h1 = home1.json()
    assert h1["onboarding_completed"] is True
    assert h1["profile_summary"]["interests_count"] == 1
    assert len(h1["recommendations"]) >= 1

    # 8. Explorer catalog & search
    exp = client.get("/api/workspace/explorer", headers=headers)
    assert exp.status_code == 200
    assert len(exp.json()["categories"]) >= 8

    # 8b. Idea generation -> open idea -> viral-style script ideas -> text-only video plan -> save script & project
    gen_ideas = client.post("/api/ideas/generate", headers=headers, json={"topic": "Space Technology", "style": "Educational", "count": 30})
    assert gen_ideas.status_code == 201
    assert gen_ideas.json()["generated_count"] == 30
    first_idea_id = gen_ideas.json()["items"][0]["id"]

    # Save & favourite
    fav = client.post(f"/api/ideas/{first_idea_id}/save", headers=headers, json={"saved": True, "is_favourite": True})
    assert fav.status_code == 200
    assert fav.json()["is_favourite"] is True

    # Open idea detail
    detail = client.get(f"/api/ideas/{first_idea_id}", headers=headers)
    assert detail.status_code == 200
    assert len(detail.json()["script_ideas_preview"]) >= 3
    assert detail.json()["trending_status"]["enabled"] is False

    # Viral-style script concepts in Hinglish
    script_ideas = client.post(f"/api/ideas/{first_idea_id}/script-ideas", headers=headers, json={"language": "hinglish", "target_duration_sec": 60})
    assert script_ideas.status_code == 200
    assert len(script_ideas.json()["script_ideas"]) >= 3
    chosen_script = script_ideas.json()["script_ideas"][0]

    # Text-only video blueprint
    text_plan = client.post(f"/api/ideas/{first_idea_id}/text-video-plan", headers=headers, json={
        "language": "hinglish",
        "format_type": "faceless",
        "aspect_ratio": "9:16",
        "target_duration_sec": 60,
        "script_angle": chosen_script["angle"],
        "script_hook": chosen_script["hook"],
        "script_body": chosen_script["sections"]["main"],
    })
    assert text_plan.status_code == 200
    tp = text_plan.json()
    assert tp["mode"] == "text_only_blueprint"
    assert tp["render_status"] == "not_rendered"
    assert len(tp["scenes"]) == 5

    # Save script & project
    sv_script = client.post(f"/api/ideas/{first_idea_id}/save-script", headers=headers, json={
        "title": "Test Saved Script",
        "language": "hinglish",
        "tone": "Educational",
        "target_duration_sec": 60,
        "sections": chosen_script["sections"],
    })
    assert sv_script.status_code == 201
    assert len(client.get("/api/scripts", headers=headers).json()["items"]) == 1

    sv_proj = client.post(f"/api/ideas/{first_idea_id}/save-project", headers=headers, json={
        "title": "Test Text Blueprint Project",
        "format_type": "faceless",
        "aspect_ratio": "9:16",
        "scenes": tp["scenes"],
    })
    assert sv_proj.status_code == 201
    assert client.get("/api/projects", headers=headers).json()["items"][0]["scenes_count"] == 5

    # 8c. Video-to-Text status, honest unconfigured response, and SRT formatting
    stt_status = client.get("/api/video-to-text/status")
    assert stt_status.status_code == 200
    assert "stt_configured" in stt_status.json()

    no_stt = client.post(
        "/api/video-to-text/transcribe",
        headers=headers,
        files={"file": ("clip.mp4", io.BytesIO(b"fakebytes"), "video/mp4")},
        data={"consent_confirmed": "true"},
    )
    assert no_stt.status_code == 503  # Never fakes transcription when unconfigured

    fmt_res = client.post("/api/video-to-text/format", headers=headers, json={
        "title": "Sample SRT",
        "raw_text": "1\n00:00:00,000 --> 00:00:03,000\nMost beginners skip hooks.\n\n2\n00:00:03,000 --> 00:00:06,000\nStart with the result first. Then explain how it works. Save this checklist.",
        "language": "en",
        "source_type": "paste",
        "save_to_scripts": True,
    })
    assert fmt_res.status_code == 200
    assert "00:00:00" not in fmt_res.json()["clean_transcript"]
    assert fmt_res.json()["saved_script"] is not None

    # 8d. Text-to-Video save project
    t2v = client.post("/api/text-to-video/save-project", headers=headers, json={
        "title": "Uploaded Text Video",
        "aspect_ratio": "9:16",
        "theme": "light",
        "scenes": [{"title": "Hook", "narration_text": "Hello world", "duration_sec": 4}],
    })
    assert t2v.status_code == 201
    assert t2v.json()["scenes_count"] == 1

    # 8e. Semantic scene director understands text meaning
    directed = client.post("/api/text-to-video/direct", headers=headers, json={
        "raw_text": "Rocket Launch\nEvery space mission starts with a careful rocket launch into orbit.\n\nHome Cooking\nWarm up a pan in your kitchen with simple fresh spices.",
        "aspect_ratio": "9:16",
    })
    assert directed.status_code == 200
    d_scenes = directed.json()["scenes"]
    assert d_scenes[0]["world"] == "space"
    assert d_scenes[1]["world"] == "cooking"
    assert len(d_scenes[0]["short_caption"].split()) <= 12
    assert d_scenes[0]["ai_video_prompt"]

    # Multilingual Hindi keyword detection
    hi_dir = client.post("/api/text-to-video/direct", headers=headers, json={
        "raw_text": "अंतरिक्ष मिशन\nहमारा रॉकेट मिशन चाँद की ओर जा रहा है।",
        "aspect_ratio": "9:16",
        "language": "hi",
    })
    assert hi_dir.status_code == 200
    assert hi_dir.json()["language"] == "hi"
    assert hi_dir.json()["scenes"][0]["world"] == "space"

    # 8f. SRD v2 Core Loop: 6 platforms (no TikTok), variants, publish queue, retention -> exact scene map
    plats = client.get("/api/v2/platforms")
    assert plats.status_code == 200
    plat_codes = [p["code"] for p in plats.json()["platforms"]]
    assert plat_codes == ["youtube", "youtube_shorts", "instagram", "facebook", "linkedin", "x"]
    assert "tiktok" not in plat_codes

    engines = client.get("/api/v2/health/engines")
    assert engines.status_code == 200
    assert len(engines.json()["engines"]) == 6

    v_gen = client.post("/api/v2/variants/generate", headers=headers, json={
        "master_title": "3 Calm Habits for Beginners",
        "master_text": "Start with one clear goal.\nKeep scenes focused and authentic.",
        "asset_type": "video",
        "source_style": "Humorous",
        "language": "en",
    })
    assert v_gen.status_code == 201
    assert v_gen.json()["generated_count"] == 6
    linkedin_var = [x for x in v_gen.json()["items"] if x["platform_code"] == "linkedin"][0]
    assert "professional" in linkedin_var["adaptation_reason"].lower()

    # Queue manual fallback publish job -> confirm posted
    pj = client.post("/api/v2/publish-jobs", headers=headers, json={"variant_id": linkedin_var["id"]})
    assert pj.status_code == 201
    assert pj.json()["status"] == "ready_manual"
    confirm = client.post(f"/api/v2/publish-jobs/{pj.json()['id']}/confirm-manual", headers=headers, json={"platform_post_url": "https://linkedin.com/posts/example"})
    assert confirm.status_code == 200
    assert confirm.json()["status"] == "published"

    # Save project with explicit timed scenes (0-5s, 5-12s, 12-20s) then map drop-off at second 7 -> scene 2
    timed_proj = client.post("/api/text-to-video/save-project", headers=headers, json={
        "title": "Retention Test Video",
        "aspect_ratio": "9:16",
        "theme": "motion",
        "scenes": [
            {"title": "Hook", "narration_text": "Quick hook", "duration_sec": 5},
            {"title": "Slow Intro", "narration_text": "Long setup", "duration_sec": 7},
            {"title": "Payoff", "narration_text": "Main lesson", "duration_sec": 8},
        ],
    })
    proj_id = timed_proj.json()["id"]
    ret = client.post("/api/v2/retention/analyze", headers=headers, json={
        "project_id": proj_id,
        "platform_code": "youtube",
        "curve_points": [
            {"second_offset": 0, "retention_pct": 100},
            {"second_offset": 4, "retention_pct": 90},
            {"second_offset": 7, "retention_pct": 52},
            {"second_offset": 15, "retention_pct": 46},
        ],
    })
    assert ret.status_code == 201
    rj = ret.json()
    assert rj["insight_level"] == "exact"
    assert rj["steepest_drop_second"] == 7
    assert "Slow Intro" in rj["weak_scene_title"]
    assert rj["next_video_lesson"]

    # 8g. Video Pipeline & Repos Hub
    pipe = client.get("/api/v2/pipeline/status")
    assert pipe.status_code == 200
    assert len(pipe.json()["steps"]) == 10
    cmds = client.post("/api/v2/pipeline/commands", json={"input_file": "clip.mp4", "output_file": "out.mp4", "preset": "reel_9_16"})
    assert cmds.status_code == 200
    assert any("loudnorm" in r["cmd"] for r in cmds.json()["recipes"])

    # 8h. Distribution channels CRUD + one-click distribute
    ch = client.post("/api/v2/pipeline/channels", headers=headers, json={
        "platform": "youtube_shorts",
        "channel_name": "@TestShorts",
        "channel_url": "https://youtube.com/@TestShorts",
    })
    assert ch.status_code == 201
    assert ch.json()["connection_status"] == "disconnected"  # Never fakes OAuth connected
    ch_id = ch.json()["id"]

    dist = client.post("/api/v2/pipeline/distribute", headers=headers, json={
        "channel_ids": [ch_id],
        "title": "My First Short",
        "caption": "Quick honest tip",
        "hashtags": ["#Shorts"],
        "asset_type": "video",
    })
    assert dist.status_code == 201
    assert dist.json()["distributed_count"] == 1
    assert dist.json()["jobs"][0]["status"] == "ready_manual"

    del_ch = client.delete(f"/api/v2/pipeline/channels/{ch_id}", headers=headers)
    assert del_ch.status_code == 200

    srch = client.get("/api/search?q=Science", headers=headers)
    assert srch.status_code == 200
    assert len(srch.json()["results"]) >= 1

    # 9. Settings update & data export
    upd = client.put("/api/settings", headers=headers, json={"preferred_language": "hi", "font_scale": "large", "high_contrast": True})
    assert upd.status_code == 200
    assert upd.json()["preferred_language"] == "hi"
    assert upd.json()["high_contrast"] is True

    exported = client.get("/api/settings/export", headers=headers)
    assert exported.status_code == 200
    assert exported.json()["account"]["email"] == "asha@example.com"

    # 10. Account deletion confirmation check
    bad_del = client.request("DELETE", "/api/settings/account", headers=headers, json={"confirm_email": "wrong@example.com"})
    assert bad_del.status_code == 400
    ok_del = client.request("DELETE", "/api/settings/account", headers=headers, json={"confirm_email": "asha@example.com"})
    assert ok_del.status_code == 200
    assert client.get("/api/auth/me", headers=headers).status_code == 401
