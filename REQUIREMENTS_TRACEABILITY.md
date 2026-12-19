# CreatorPilot AI — Requirements Traceability Matrix

**Source:** SRD Version 1.0 (17 December 2026)  
**Priority Key:** M = Must, S = Should, C = Could  
**Status Key:** `M1` = Implemented in Milestone 1, `Shell` = Route/API contract ready; full feature in later milestone, `Planned` = Scheduled in roadmap.

## Functional Requirements

| ID | Module | Requirement Summary | Pri | Milestone | Implementation Location |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-ONB-1 | ONB | Collect interests, education, experience, skills, hobbies, topics, languages, camera pref, time, budget, platforms, goals | M | M1 | `frontend/src/pages/onboarding/*`, `backend/app/routers/onboarding.py` |
| FR-ONB-2 | ONB | Text, voice recording/STT (where browser supports), document upload with explicit consent | M | M1 | `OnboardingLayout`, `/api/onboarding/documents` |
| FR-ONB-3 | ONB | Every question skippable; gradual profile building | M | M1 | All onboarding steps have Skip + Save & Exit |
| FR-ONB-4 | ONB | Generate Personal Creator Profile (strengths, expertise, formats, audience, platforms, difficulty, monetization, roadmap) | M | M1 | `backend/app/services/profile_engine.py`, `ResultsStep.tsx` |
| FR-ONB-5 | ONB | Each recommendation includes explanation of why it was made | M | M1 | `profile_engine.py` returns `reason` for every recommendation |
| FR-ONB-6 | ONB | Edit answers and regenerate profile at any time | S | M1 | `/onboarding/*` editable + `POST /api/onboarding/generate-profile` |
| FR-ONB-7 | ONB | Delete uploaded documents and remove derived data on request | M | M1 | `DELETE /api/onboarding/documents/{id}` |
| FR-EXP-1 | EXP | Expandable data-driven category library | M | M2 | `creator_categories` table + `/api/explorer/categories` |
| FR-EXP-2 | EXP | Search subjects & create custom categories | M | M2 | `/app/explore` |
| FR-EXP-3 | EXP | Detailed field analysis (audience, skills, equipment, formats, difficulty, monetization, differentiation) | M | M2 | `/app/explore` |
| FR-EXP-4 | EXP | Side-by-side niche/field comparison | M | M2 | `/app/explore` |
| FR-EXP-5 | EXP | Generate top 5 fields, top 10 niches, 30 ideas, 5 channel identities, starting direction | M | M2 | `/api/explorer/recommendations` |
| FR-EXP-6 | EXP | Label AI-generated suggestion vs verified market info; no growth/income guarantees | M | M1/M2 | Badge convention across all UI & API responses |
| FR-IDEA-1 | IDEA | Generate at least 30 ideas per request | M | M3 | `/app/ideas`, `/api/ideas/generate` |
| FR-IDEA-2 | IDEA | Full idea metadata (title, audience, hook, format, duration, difficulty, resources, thumbnail concept, follow-ups) | M | M3 | `content_ideas` table |
| FR-IDEA-3 | IDEA | Style selector (9 styles) | M | M3 | `/app/ideas` |
| FR-IDEA-4 | IDEA | Save, favourite, reject, regenerate ideas | M | M3 | `saved_ideas` table + `/api/ideas/*` |
| FR-IDEA-5 | IDEA | Convert idea directly into script project | M | M3 | `/app/ideas` → `/app/scripts` |
| FR-IDEA-6 | IDEA | Trending research only when connected to live source; otherwise explicitly disabled | S | M3 | Provider check state |
| FR-IDEA-7 | IDEA | Evergreen/search-friendly/series/playlist ideas | S | M3 | `/app/ideas` |
| FR-IDEA-8 | IDEA | Content calendar generation from selected ideas | S | M3/M5 | `content_calendar` table |
| FR-SCR-1 | SCR | Script inputs (typed, dictation, uploaded notes, ref link, incomplete concept) | M | M3 | `/app/scripts` |
| FR-SCR-2 | SCR | English, Hindi, Hinglish + extensible regional languages | M | M3 | `/app/scripts` |
| FR-SCR-3 | SCR | Multiple script types (short-form, long-form, lecture, documentary, podcast, tutorial, etc.) | M | M3 | `/app/scripts` |
| FR-SCR-4 | SCR | Structured sections (hook, intro, main, examples, transitions, conclusion, CTA) | M | M3 | `scripts` table |
| FR-SCR-5 | SCR | Editing tools (tone, duration, simplify, expand, translate, examples, rewrite, versions, manual edit) | M | M3 | `/app/scripts` |
| FR-SCR-6 | SCR | Fact-check claims & sources; flag unsupported claims | M | M3 | `/app/scripts` |
| FR-SCR-7 | SCR | Save, compare, restore script versions | M | M3 | `script_versions` table |
| FR-SCR-8 | SCR | Teleprompter (speed, font size, mirror, scroll) | M | M3 | `/app/scripts` |
| FR-VID-1..8 | VID | Multi-format creation (talking-head, faceless, avatar w/ consent, edu/slides, podcast, vlog, animation, product) | M/S/C | M4 | `/app/video-studio`, `content_projects`, `project_scenes` |
| FR-VID-9 | VID | Timeline editor, overlays, subtitles, voiceover, music, transitions, aspect ratios | M | M4 | `/app/video-studio` |
| FR-VID-10 | VID | Export 9:16, 16:9, 1:1 with platform presets | M | M4 | `video_exports` table |
| FR-VID-11 | VID | Real FFmpeg pipeline; report success only after file exists and validates | M | M4 | `backend/app/services/ffmpeg_service.py` |
| FR-VID-12 | VID | Track license/attribution; block export of unpermitted assets | M | M4 | `uploaded_media`, `generated_assets` |
| FR-VID-13 | VID | Async job progress, cancel, retry, failure recovery | M | M4 | `video_exports` status machine |
| FR-VOI-1..6 | VOI | STT/TTS, multilingual narration, recording, dubbing, consent-gated voice cloning | M/S | M4 | `backend/app/providers/speech.py` |
| FR-MEN-1..7 | MEN | Mentor chat, beginner/advanced modes, context-aware guidance, scam warnings, learning paths, policy citations | M/S | M5 | `/app/mentor`, `mentor_conversations`, `mentor_messages`, `learning_progress` |
| FR-BRA-1..4 | BRA | Channel names + similarity warning, logo/banner/thumbnail concepts, colors/typography, brand kits | M/S | M5 | `/app/brand-studio`, `brand_kits` |
| FR-CAL-1..7 | CAL | Weekly/monthly calendar, statuses, reminders, linked scripts/videos, official API or guided manual publishing, no false published status | M/S | M5/M6 | `/app/calendar`, `content_calendar`, `published_content` |
| FR-ANA-1..5 | ANA | Real YouTube/IG analytics, manual/CSV import fallback, AI performance analyst, never fabricate data | M | M6 | `/app/analytics`, `analytics` |
| FR-REP-1..2 | REP | Repurposing workflows preserving meaning with user review | S/M | M5/M6 | Planned |
| FR-NAV-1 | NAV | Five primary navigation sections (Home, Explore, Create, My Content, AI Mentor) | M | M1 | `AppShell.tsx` |
| FR-NAV-2 | NAV | Home dashboard widgets backed by real data | M | M1 | `HomePage.tsx`, `/api/dashboard/home` |
| FR-NAV-3 | NAV | Desktop + mobile responsive experiences | M | M1 | Collapsible sidebar + 5-item mobile bottom nav |
| FR-NAV-4 | NAV | Accessibility, font size, high contrast, loading/error states, autosaved drafts | M | M1 | `index.css`, `SettingsPage.tsx`, `OnboardingLayout.tsx` |
| FR-BIL-1..4 | BIL | Configurable plans (Free, Creator, Pro, Business), non-hardcoded pricing/quotas, credit disclosure, usage records | M | M1 | `backend/app/services/billing_config.py`, `subscriptions`, `usage_records` |

## Non-Functional Requirements

| ID | Category | Implementation Status (M1) |
| :--- | :--- | :--- |
| NFR-1 | Security | Server-only env secrets, JWT auth, PBKDF2/scrypt password hashing, rate limiting middleware, Pydantic validation, CORS allowlist, Supabase RLS migration ready |
| NFR-2 | Privacy | Explicit consent for document uploads/recording, JSON data export endpoint, account soft-delete + hard-delete window, AI suggestion labeling |
| NFR-3 | Uploads | File-size & MIME/extension allowlist validation, sanitized filenames, private storage pathing |
| NFR-4 | Performance | Lightweight Vite SPA, indexed DB queries, non-blocking loading skeletons |
| NFR-5 | Reliability | Graceful degradation when external providers or FFmpeg are unconfigured |
| NFR-6 | Scalability | Stateless FastAPI REST services, swappable DB & provider layers |
| NFR-7 | Accessibility | WCAG 2.1 AA target, semantic landmarks, skip link, keyboard focus rings, adjustable font size, high-contrast theme, ARIA labels |
| NFR-8 | Localization | English (`en`) and Hindi (`hi`) UI dictionaries built in, extensible regional map |
| NFR-9 | Maintainability | Modular routers/services/providers/components, TypeScript strict typing, automated pytest suite |
| NFR-10 | Observability | Structured request/error logging, `/api/health` readiness & provider status endpoint |
| NFR-11 | Compliance | DPDP-friendly export/delete/consent flows, license metadata columns, zero platform passwords stored |
| NFR-12 | Honesty | Zero fabricated metrics, fake connections, or simulated video renders; explicit empty and `configuration_required` states |

## Core Database Entities (27/27 Modeled)

`users`, `creator_profiles`, `user_interests`, `skills`, `creator_goals`, `creator_categories`, `niches`, `content_ideas`, `saved_ideas`, `scripts`, `script_versions`, `content_projects`, `project_scenes`, `uploaded_media`, `generated_assets`, `video_exports`, `social_accounts`, `published_content`, `analytics`, `content_calendar`, `mentor_conversations`, `mentor_messages`, `learning_progress`, `brand_kits`, `notifications`, `subscriptions`, `usage_records`.
