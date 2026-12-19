import re
from datetime import date, datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, field_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class SignupRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=120)
    email: str
    password: str = Field(..., min_length=8, max_length=128)
    preferred_language: Literal["en", "hi"] = "en"

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not EMAIL_RE.match(clean):
            raise ValueError("Please enter a valid email address.")
        return clean

    @field_validator("full_name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        clean = v.strip()
        if not clean:
            raise ValueError("Name cannot be empty.")
        return clean


class LoginRequest(BaseModel):
    email: str
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return v.strip().lower()


class ForgotPasswordRequest(BaseModel):
    email: str

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        clean = v.strip().lower()
        if not EMAIL_RE.match(clean):
            raise ValueError("Please enter a valid email address.")
        return clean


class UserDTO(BaseModel):
    id: str
    email: str
    full_name: str
    preferred_language: str
    font_scale: str
    high_contrast: bool
    role: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    auth_mode: str
    user: UserDTO


class InterestItem(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    category: str = "general"
    intensity: Literal["curious", "interested", "passionate"] = "interested"


class SkillItem(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    proficiency: Literal["beginner", "intermediate", "advanced"] = "beginner"


class GoalItem(BaseModel):
    goal_type: str = Field(..., min_length=1, max_length=40)
    title: str = Field(..., min_length=1, max_length=200)
    description: str = ""
    target_date: Optional[date] = None
    status: Literal["active", "completed", "paused"] = "active"


class OnboardingSaveRequest(BaseModel):
    step: Optional[str] = None
    skipped: bool = False
    completed: Optional[bool] = None
    interests: Optional[list[InterestItem]] = None
    hobbies: Optional[list[str]] = None
    discussion_topics: Optional[list[str]] = None
    education: Optional[str] = None
    professional_background: Optional[str] = None
    experience_level: Optional[str] = None
    expertise_summary: Optional[str] = None
    age_range: Optional[str] = None
    qualification: Optional[str] = None
    target_audience: Optional[str] = None
    personal_experiences: Optional[str] = None
    skills: Optional[list[SkillItem]] = None
    goals: Optional[list[GoalItem]] = None
    spoken_languages: Optional[list[str]] = None
    camera_preference: Optional[Literal["on_camera", "voice_only", "faceless", "mixed", "undecided"]] = None
    available_time_hours_week: Optional[float] = Field(default=None, ge=0, le=168)
    budget_tier: Optional[Literal["free", "low", "moderate", "flexible", "undecided"]] = None
    preferred_platforms: Optional[list[str]] = None
    preferred_formats: Optional[list[str]] = None


class SettingsUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    preferred_language: Optional[Literal["en", "hi"]] = None
    font_scale: Optional[Literal["normal", "large", "xl"]] = None
    high_contrast: Optional[bool] = None


class DeleteAccountRequest(BaseModel):
    confirm_email: str


class NotificationMarkRead(BaseModel):
    ids: list[str] = Field(default_factory=list)


class GenericMessageResponse(BaseModel):
    message: str
    detail: Optional[dict[str, Any]] = None
