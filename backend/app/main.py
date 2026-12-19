import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import SessionLocal, init_db
from app.routers import auth, dashboard, health, ideas, loop_v2, onboarding, pipeline, settings as settings_router, video_to_text, workspace
from app.services.seed import seed_catalog

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("creatorpilot")

app_settings = get_settings()

# Simple in-memory sliding-window rate limiter (swap for Redis in multi-instance production)
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
RATE_LIMIT_MAX = 120
RATE_LIMIT_WINDOW_SEC = 60


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_catalog(db)
        loop_v2.seed_platform_profiles(db)
    finally:
        db.close()
    logger.info("CreatorPilot AI API started (auth_mode=%s)", app_settings.auth_mode)
    yield


app = FastAPI(
    title="CreatorPilot AI API",
    version="1.0.0",
    description="Modular REST API for CreatorPilot AI (SRD v1.0).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_and_rate_limit(request: Request, call_next):
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    bucket = _RATE_BUCKETS[client_ip]
    while bucket and now - bucket[0] > RATE_LIMIT_WINDOW_SEC:
        bucket.popleft()
    if len(bucket) >= RATE_LIMIT_MAX:
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content={"detail": "Too many requests. Please slow down and try again shortly."},
        )
    bucket.append(now)

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


app.include_router(health.router)
app.include_router(auth.router)
app.include_router(onboarding.router)
app.include_router(dashboard.router)
app.include_router(ideas.router)
app.include_router(video_to_text.router)
app.include_router(loop_v2.router)
app.include_router(pipeline.router)
app.include_router(settings_router.router)
app.include_router(workspace.router)


@app.get("/")
def root():
    return {
        "name": "CreatorPilot AI API",
        "tagline": "Discover Your Voice. Create Your Content. Build Your Audience.",
        "docs": "/docs",
    }
