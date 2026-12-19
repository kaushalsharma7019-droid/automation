# CreatorPilot AI — System Architecture

**Version:** 1.0  
**Tagline:** *Discover Your Voice. Create Your Content. Build Your Audience.*  
**Baseline:** SRD Version 1.0 (17 December 2026)

## 1. High-Level Architecture

CreatorPilot AI uses a decoupled, modular web SaaS architecture with strict separation between client UI, stateless backend API, pluggable external providers, asynchronous background jobs, and database storage.

```mermaid
flowchart LR
    UI["React + TS + Tailwind SPA\n(Desktop & Mobile Responsive)"]
    API["Python FastAPI Backend\n(REST API + Modular Services)"]
    AUTH["Supabase Auth\n(or Local Dev JWT Mode)"]
    DB["Supabase PostgreSQL\n(RLS Enforced, 27 Entities)"]
    SQLITE["Local Dev SQLite\n(When SUPABASE_DB_URL unset)"]
    STORE["Supabase Storage\n(Signed URLs, Private Buckets)"]
    JOBS["Async Job Worker\n(FFmpeg / AI / Exports)"]
    PROV["Pluggable Provider Layer\n(Claude, STT, TTS, Image, Video, Stock)"]
    SOC["Official OAuth APIs\n(YouTube Data/Analytics, IG Graph)"]

    UI -->|HTTPS JSON + Bearer JWT| API
    UI -->|Auth Flow when configured| AUTH
    API --> AUTH
    API --> DB
    API -.->|Dev fallback| SQLITE
    API --> STORE
    API --> JOBS
    API --> PROV
    API --> SOC
```

## 2. Repository Structure

```text
content creator app/
├── PROJECT_AUDIT.md
├── ARCHITECTURE.md
├── IMPLEMENTATION_ROADMAP.md
├── REQUIREMENTS_TRACEABILITY.md
├── .gitignore
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql      # Complete 27+ entity PostgreSQL schema with RLS, indexes, soft-delete
├── backend/
│   ├── requirements.txt
│   ├── .env.example
│   ├── app/
│   │   ├── main.py                      # FastAPI app, CORS, security headers, rate limiting, routers
│   │   ├── config.py                    # Pydantic settings from env vars (zero hardcoded secrets)
│   │   ├── database.py                  # SQLAlchemy 2.0 engine + session management
│   │   ├── models.py                    # ORM models covering all SRD core entities
│   │   ├── schemas.py                   # Pydantic v2 request/response DTOs
│   │   ├── security.py                  # Password hashing (bcrypt/PBKDF2), JWT handling, Supabase JWT verify, token encryption
│   │   ├── deps.py                      # Auth & DB dependency injection
│   │   ├── providers/                   # Pluggable external service abstractions
│   │   │   ├── base.py                  # Abstract interfaces + ProviderStatus DTO
│   │   │   ├── ai.py                    # Anthropic Claude provider + honest deterministic profile builder
│   │   │   ├── speech.py                # STT / TTS pluggable interfaces
│   │   │   ├── media.py                 # Image / Video / Avatar / Stock interfaces
│   │   │   └── social.py                # YouTube / Instagram OAuth & API interfaces
│   │   ├── services/
│   │   │   ├── profile_engine.py        # Rule-transparent creator profile generator with explanations
│   │   │   ├── billing_config.py        # Configurable plans, quotas, and credit cost catalog (FR-BIL-2)
│   │   │   ├── usage.py                 # Usage record metering per user/feature/provider
│   │   │   ├── ffmpeg_service.py        # Real FFmpeg detection and pipeline validation
│   │   │   └── seed.py                  # Data-driven category library & sample niches (labeled honestly)
│   │   └── routers/
│   │       ├── health.py                # Health + provider/FFmpeg readiness status
│   │       ├── auth.py                  # Signup, login, logout, forgot-password, me
│   │       ├── onboarding.py            # Save/resume multi-step onboarding, profile generation, doc upload/delete
│   │       ├── dashboard.py             # Real DB aggregations for /app/home
│   │       ├── explorer.py              # M2: Categories, custom categories, niches, comparison
│   │       ├── ideas.py                 # M3: 30+ ideas generator, filter, save/fav/reject
│   │       ├── scripts.py               # M3: Scripts, editing tools, versioning, fact-check flags
│   │       ├── projects.py              # M4: Content projects, scenes, uploads, licenses, exports
│   │       ├── mentor.py                # M5: Mentor conversations, roadmap, brand kits, calendar
│   │       ├── social.py                # M6: OAuth status, manual publish workflow, analytics import
│   │       └── settings.py              # Privacy, localization, data export, account deletion
│   └── tests/
│       └── test_api.py                  # Automated pytest suite
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx                      # Complete route table (public, onboarding, workspace)
        ├── index.css                    # Centralized design tokens + Inter font + accessible focus/reduced-motion
        ├── lib/
        │   ├── api.ts                   # Typed REST client with JWT attach, error parsing
        │   ├── auth.tsx                 # AuthContext (Supabase Auth + local backend JWT support)
        │   ├── i18n.tsx                 # English & Hindi localization dictionary + context
        │   ├── toast.tsx                # Accessible toast notifications
        │   └── theme.ts                 # Centralized design tokens reference
        ├── components/
        │   ├── ui/                      # Button, Input, Select, Textarea, Card, Badge, Modal, Drawer, Tabs, Progress, Skeleton, EmptyState, ConfirmDialog
        │   └── layout/                  # AppShell (Sidebar, Topbar, Breadcrumbs, Search, CreateMenu, Notifications, ProfileMenu, MobileBottomNav)
        └── pages/
            ├── public/                  # LandingPage, LoginPage, SignupPage, ForgotPasswordPage
            ├── onboarding/              # OnboardingLayout + 5 steps (Interests, Experience, Goals, Preferences, Results)
            └── app/                     # HomePage, ExplorePage, IdeasPage, ScriptsPage, VideoStudioPage, ProjectsPage, BrandStudioPage, CalendarPage, AnalyticsPage, MentorPage, SocialAccountsPage, SettingsPage
```

## 3. Core Architectural Decisions

### 3.1 Dual-Mode Database & Auth (Zero Fake Successes)
- **Production / Configured Supabase:** Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, and `SUPABASE_DB_URL` in `backend/.env` (and optional `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in `frontend/.env`). All 27+ tables run on Supabase PostgreSQL with strict Row-Level Security (RLS).
- **Local Development Mode (no Supabase credentials yet):** Backend transparently runs against a local SQLite database (`backend/data/creatorpilot.db`) with real PBKDF2/scrypt password hashing, signed HS256 JWT tokens, foreign keys, soft-deletes, and owner-scoped queries on every endpoint. The `/api/health` endpoint and Settings page explicitly show `auth_mode: "local_dev"` vs `"supabase"` so developers and users always know which backend is active.

### 3.2 Provider Abstraction Layer (SRD §3.3 & §6)
Every external capability implements a clean Python abstract interface:
- `AIProvider`: `AnthropicClaudeProvider` (active when `ANTHROPIC_API_KEY` is set) vs unconfigured fallback with transparent **AI-suggested (rule-based profile engine)** labeling when no LLM key is configured.
- `SpeechToTextProvider` / `TextToSpeechProvider`: configurable for Whisper/OpenAI/ElevenLabs; returns `configuration_required` status if unset.
- `ImageGenerationProvider` / `VideoGenerationProvider` / `AvatarProvider` / `StockMediaProvider`: strictly optional, paid-aware, license-tracked, returning explicit `configuration_required` when unconfigured.
- `SocialPlatformProvider` (YouTube Data/Analytics APIs, Instagram Graph API): official OAuth only, never asks for passwords, never marks an account connected without a real OAuth token exchange.

### 3.3 Security & Privacy Controls (SRD NFR-1, NFR-2, NFR-3, NFR-11)
- Secrets strictly server-side; zero keys shipped to frontend bundles.
- Strict CORS origin allowlist configured via env vars.
- In-memory sliding-window rate limiter middleware (swappable for Redis in production).
- Upload validation: enforced MIME allowlist, extension check, file size ceiling, sanitized filenames, private storage pathing.
- Explicit informed consent checkboxes required before document upload, voice recording, avatar/voice cloning (disabled by default until verified authorization).
- Full JSON data export endpoint (`GET /api/settings/export`) and soft-delete with scheduled hard-delete window (`DELETE /api/settings/account`).
- Token encryption helper (Fernet AES-128-CBC + HMAC) for `social_accounts` OAuth tokens.

### 3.4 Design System & Navigation (SRD §4.12 & Brand Guide)
- Colors: `#F8FAFC` bg, `#FFFFFF` surface, `#6257E8` primary, `#5045D4` hover, `#16B8A6` secondary, `#172033` main text, `#687386` secondary text, `#929BAD` muted, `#E7EAF0` border, `#16A36A` success, `#E9A23B` warning, `#DC5555` error.
- Typography: `Inter` (fallback `Manrope`, system-ui), adjustable root font size (Normal / Large / XL) for accessibility.
- 5 Primary Destinations: **Home / My Studio**, **Explore**, **Create** (dropdown/hub for Ideas, Scripts, Video Studio, Brand Studio), **My Content** (Projects, Calendar, Analytics, Social Accounts), **AI Mentor**.
- High-contrast toggle & WCAG 2.1 AA keyboard navigation (`Skip to content`, visible focus rings, ARIA landmarks, Escape-to-close modals).
- English (`en`) and Hindi (`hi`) UI localization built into the core shell.

### 3.5 Billing & Metering Configuration (SRD FR-BIL-1 to FR-BIL-4)
Plans (`Free`, `Creator`, `Pro`, `Business`), feature quotas, and credit costs are defined in centralized configuration (`backend/app/services/billing_config.py`) — never hardcoded in UI logic. Expensive operations display credit consumption before execution and log rows into `usage_records`.
