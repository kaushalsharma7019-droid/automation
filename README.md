# CreatorPilot AI

**Tagline:** *Discover Your Voice. Create Your Content. Build Your Audience.*

Built from **CreatorPilot AI – Software Requirements Document (SRD), Version 1.0 (17 December 2026)**.

## Documentation

- [PROJECT_AUDIT.md](./PROJECT_AUDIT.md) — Repository & host environment audit
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture & dual-mode Supabase/local dev design
- [IMPLEMENTATION_ROADMAP.md](./IMPLEMENTATION_ROADMAP.md) — Milestone plan (M1–M6)
- [REQUIREMENTS_TRACEABILITY.md](./REQUIREMENTS_TRACEABILITY.md) — SRD requirement traceability matrix
- [supabase/migrations/0001_initial_schema.sql](./supabase/migrations/0001_initial_schema.sql) — Complete 27-entity PostgreSQL schema with Row-Level Security (RLS)

## Quick Start (Windows PowerShell)

### 1. Backend (FastAPI)

```powershell
cd backend
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

API docs: `http://127.0.0.1:8000/docs`  
Health & provider readiness: `http://127.0.0.1:8000/api/health`

Copy `backend/.env.example` to `backend/.env` to configure Supabase, Anthropic Claude API, STT/TTS, stock/image providers, or official YouTube/Instagram OAuth credentials. All secrets remain server-side.

### 2. Frontend (React + TypeScript + Tailwind CSS)

```powershell
cd frontend
npm run dev
```

Open: `http://localhost:5173`

### 3. Tests & Build

```powershell
# Backend tests
backend\.venv\Scripts\pytest -v backend\tests\test_api.py

# Frontend TypeScript check + production build
npm --prefix frontend run build
```

## External Dependencies Note

- **FFmpeg:** Not currently installed on the host `PATH`. Video rendering in Milestone 4 will explicitly report `configuration_required` until FFmpeg is available.
- **Zero fake integrations:** When Supabase, Claude, voice/media providers, or OAuth credentials are unset, the UI transparently displays local fallback or `Configuration required` states.
