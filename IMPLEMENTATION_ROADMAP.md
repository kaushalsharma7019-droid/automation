# CreatorPilot AI — Implementation Roadmap

**Baseline:** SRD Version 1.0 (Section 9 Release Plan & Master Development Instructions)

| Milestone | Scope | Key Deliverables | Dependencies | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0: Audit & Architecture** | Full repo inspection, environment check, architecture & traceability docs | `PROJECT_AUDIT.md`, `ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `REQUIREMENTS_TRACEABILITY.md`, Git init | None | Completed |
| **Milestone 1: Foundation** | Design system, DB schema (27+ entities + Supabase RLS migration), FastAPI backend, Landing page, Auth, App Shell, Multi-step Onboarding + Creator Profile, Home Dashboard | Complete public routes, onboarding routes, workspace shell, `/app/home` backed by real DB data, en/hi toggle, settings (export/delete), honest empty states | Phase 0 | In Progress |
| **Milestone 2: Discovery** | Category explorer, custom categories, topic search, niche recommendations, top 5 fields, top 10 niches, side-by-side comparison, AI vs verified market labeling | `/app/explore` fully wired with DB-backed categories, custom creation, comparison drawer/table, match rationale | M1 | Planned (shell ready) |
| **Milestone 3: AI Content Creation** | 30+ personalized ideas per generation, idea save/favourite/reject/filter, script writer (EN/HI/Hinglish), editing actions, version history & restore, fact-check flags, teleprompter | `/app/ideas`, `/app/scripts`, `/app/scripts/:id` with teleprompter & version diff/restore | M1, M2 | Planned (shell ready) |
| **Milestone 4: Video Studio** | Media library, validated uploads, scene management, preview canvas, timeline, overlays, subtitles, voiceover/recording consent, transitions, aspect ratios (9:16, 16:9, 1:1), license tracking & export blocking, real FFmpeg async render worker | `/app/video-studio`, `/app/projects`, `/app/projects/:id`, real FFmpeg job queue with progress/cancel/retry | M1, M3, FFmpeg binary | Planned (shell ready) |
| **Milestone 5: Mentor & Branding** | AI Mentor chat (beginner/advanced modes), saved conversations, scam/fake-sponsorship warnings, personalized learning roadmap, channel names + similarity warning, logo/banner/thumbnail concepts, color/font brand kits, content calendar | `/app/mentor`, `/app/brand-studio`, `/app/calendar` | M1, M2, M3 | Planned (shell ready) |
| **Milestone 6: Social & Analytics** | Official YouTube & Instagram OAuth flows, encrypted token storage, manual publishing fallback, analytics dashboard, CSV/manual import, AI growth insights | `/app/social-accounts`, `/app/analytics`, official OAuth callbacks | M1, M4, M5, OAuth credentials | Planned (shell ready) |
| **Phase 7: Hardening & Launch** | End-to-end automated tests, WCAG 2.1 AA audit, security/DPDP review, performance profiling, deployment configs & runbook | CI pipeline, Dockerfile/compose, deployment docs, full acceptance verification | All | Planned |

## Milestone 1 Acceptance Checklist

- [ ] Landing page with hero, product preview, features, how it works, content formats, pricing (from configurable catalog), FAQ, and footer
- [ ] Sign up, Sign in, Forgot password with validation, loading states, error handling, and Supabase Auth readiness
- [ ] App shell: collapsible desktop sidebar, header, breadcrumbs, global search, Create dropdown, notifications drawer, profile menu, 5-item mobile bottom navigation
- [ ] Multi-step onboarding (`/onboarding` → `interests`, `experience`, `goals`, `preferences`, `results`) collecting all SRD FR-ONB-1 fields, every step skippable, optional document upload with explicit consent & deletion, text entry (+ browser SpeechRecognition voice dictation where supported), autosaved progress, editable profile, transparent explanation for each recommendation
- [ ] Home dashboard (`/app/home`) showing personalized welcome, creator profile summary, goals, recommended next action, recent projects, content calendar preview, creation progress, AI recommendations, AI Mentor entry point — strictly genuine DB values and honest empty states for new users
- [ ] Database schema covering all 27+ SRD entities with versioned Supabase PostgreSQL migration + RLS policies + foreign keys + indexes
- [ ] Settings page with profile editing, EN/HI language switch, font size / high contrast accessibility controls, provider integration status, data export (JSON), and account deletion flow
- [ ] Zero broken buttons, zero console errors, responsive desktop/tablet/mobile layouts, automated backend tests passing
