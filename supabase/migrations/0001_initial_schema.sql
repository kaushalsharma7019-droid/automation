-- CreatorPilot AI — Initial Schema Migration (SRD v1.0)
-- Version: 0001
-- Target: Supabase PostgreSQL with Row-Level Security (RLS)
-- Includes all 27 core entities, foreign keys, indexes, and soft-delete fields.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. users (application profile linked to Supabase auth.users when used with Supabase Auth)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL DEFAULT '',
    password_hash TEXT, -- Unused when Supabase Auth manages passwords; used only in local dev mode
    preferred_language TEXT NOT NULL DEFAULT 'en',
    font_scale TEXT NOT NULL DEFAULT 'normal' CHECK (font_scale IN ('normal', 'large', 'xl')),
    high_contrast BOOLEAN NOT NULL DEFAULT FALSE,
    role TEXT NOT NULL DEFAULT 'creator' CHECK (role IN ('creator', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    hard_delete_after TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);

-- 2. creator_profiles
CREATE TABLE IF NOT EXISTS public.creator_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    education TEXT NOT NULL DEFAULT '',
    professional_background TEXT NOT NULL DEFAULT '',
    experience_level TEXT NOT NULL DEFAULT 'beginner',
    expertise_summary TEXT NOT NULL DEFAULT '',
    hobbies TEXT[] NOT NULL DEFAULT '{}',
    personal_experiences TEXT NOT NULL DEFAULT '',
    discussion_topics TEXT[] NOT NULL DEFAULT '{}',
    spoken_languages TEXT[] NOT NULL DEFAULT '{}',
    camera_preference TEXT NOT NULL DEFAULT 'undecided' CHECK (camera_preference IN ('on_camera', 'voice_only', 'faceless', 'mixed', 'undecided')),
    available_time_hours_week NUMERIC(5,2),
    budget_tier TEXT NOT NULL DEFAULT 'free' CHECK (budget_tier IN ('free', 'low', 'moderate', 'flexible', 'undecided')),
    preferred_platforms TEXT[] NOT NULL DEFAULT '{}',
    preferred_formats TEXT[] NOT NULL DEFAULT '{}',
    onboarding_step TEXT NOT NULL DEFAULT 'interests',
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    onboarding_skipped_steps TEXT[] NOT NULL DEFAULT '{}',
    generated_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
    profile_source TEXT NOT NULL DEFAULT 'not_generated', -- 'ai_claude' | 'rule_engine' | 'not_generated'
    profile_generated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_creator_profiles_user ON public.creator_profiles(user_id);

-- 3. user_interests
CREATE TABLE IF NOT EXISTS public.user_interests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    intensity TEXT NOT NULL DEFAULT 'interested' CHECK (intensity IN ('curious', 'interested', 'passionate')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_user_interests_user ON public.user_interests(user_id);

-- 4. skills
CREATE TABLE IF NOT EXISTS public.skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    proficiency TEXT NOT NULL DEFAULT 'beginner' CHECK (proficiency IN ('beginner', 'intermediate', 'advanced')),
    source TEXT NOT NULL DEFAULT 'manual', -- 'manual' | 'document_extracted'
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_skills_user ON public.skills(user_id);

-- 5. creator_goals
CREATE TABLE IF NOT EXISTS public.creator_goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    goal_type TEXT NOT NULL, -- 'education' | 'entertainment' | 'personal_brand' | 'business' | 'community' | 'income'
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    target_date DATE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_creator_goals_user ON public.creator_goals(user_id);

-- 6. creator_categories (data-driven category library + user custom categories)
CREATE TABLE IF NOT EXISTS public.creator_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID REFERENCES public.users(id) ON DELETE CASCADE, -- NULL = global catalog
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    group_name TEXT NOT NULL DEFAULT 'General',
    is_custom BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_creator_categories_owner ON public.creator_categories(owner_user_id);

-- 7. niches
CREATE TABLE IF NOT EXISTS public.niches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID REFERENCES public.creator_categories(id) ON DELETE SET NULL,
    owner_user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    target_audience TEXT NOT NULL DEFAULT '',
    recommended_formats TEXT[] NOT NULL DEFAULT '{}',
    useful_skills TEXT[] NOT NULL DEFAULT '{}',
    equipment_needed TEXT NOT NULL DEFAULT '',
    creation_difficulty TEXT NOT NULL DEFAULT 'moderate',
    beginner_accessibility TEXT NOT NULL DEFAULT 'moderate',
    monetization_options TEXT[] NOT NULL DEFAULT '{}',
    apparent_competitiveness TEXT NOT NULL DEFAULT 'moderate',
    differentiation_opportunities TEXT[] NOT NULL DEFAULT '{}',
    what_to_learn_first TEXT[] NOT NULL DEFAULT '{}',
    data_label TEXT NOT NULL DEFAULT 'ai_suggestion' CHECK (data_label IN ('ai_suggestion', 'verified_market')),
    source_citation TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_niches_category ON public.niches(category_id);
CREATE INDEX IF NOT EXISTS idx_niches_owner ON public.niches(owner_user_id);

-- 8. content_ideas
CREATE TABLE IF NOT EXISTS public.content_ideas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    niche_id UUID REFERENCES public.niches(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    topic_description TEXT NOT NULL DEFAULT '',
    target_audience TEXT NOT NULL DEFAULT '',
    value_rationale TEXT NOT NULL DEFAULT '',
    recommended_format TEXT NOT NULL DEFAULT '',
    suggested_platform TEXT NOT NULL DEFAULT '',
    opening_hook TEXT NOT NULL DEFAULT '',
    estimated_duration TEXT NOT NULL DEFAULT '',
    difficulty TEXT NOT NULL DEFAULT 'beginner',
    style TEXT NOT NULL DEFAULT 'Educational',
    required_resources TEXT[] NOT NULL DEFAULT '{}',
    thumbnail_concept TEXT NOT NULL DEFAULT '',
    follow_up_topics TEXT[] NOT NULL DEFAULT '{}',
    data_label TEXT NOT NULL DEFAULT 'ai_suggestion',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_content_ideas_user ON public.content_ideas(user_id);

-- 9. saved_ideas
CREATE TABLE IF NOT EXISTS public.saved_ideas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    idea_id UUID NOT NULL REFERENCES public.content_ideas(id) ON DELETE CASCADE,
    is_favourite BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, idea_id)
);
CREATE INDEX IF NOT EXISTS idx_saved_ideas_user ON public.saved_ideas(user_id);

-- 10. scripts
CREATE TABLE IF NOT EXISTS public.scripts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    idea_id UUID REFERENCES public.content_ideas(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    script_type TEXT NOT NULL DEFAULT 'short_form',
    language TEXT NOT NULL DEFAULT 'en',
    tone TEXT NOT NULL DEFAULT 'Conversational',
    target_duration_sec INTEGER,
    sections JSONB NOT NULL DEFAULT '{}'::jsonb, -- hook, intro, main, examples, transitions, conclusion, cta
    full_text TEXT NOT NULL DEFAULT '',
    fact_check_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
    sources JSONB NOT NULL DEFAULT '[]'::jsonb,
    current_version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_scripts_user ON public.scripts(user_id);

-- 11. script_versions
CREATE TABLE IF NOT EXISTS public.script_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    script_id UUID NOT NULL REFERENCES public.scripts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    change_summary TEXT NOT NULL DEFAULT '',
    sections JSONB NOT NULL DEFAULT '{}'::jsonb,
    full_text TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_script_versions_script ON public.script_versions(script_id);

-- 12. content_projects
CREATE TABLE IF NOT EXISTS public.content_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    script_id UUID REFERENCES public.scripts(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    format_type TEXT NOT NULL DEFAULT 'talking_head',
    aspect_ratio TEXT NOT NULL DEFAULT '9:16' CHECK (aspect_ratio IN ('9:16', '16:9', '1:1')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_progress', 'ready', 'archived')),
    timeline_state JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_content_projects_user ON public.content_projects(user_id);

-- 13. project_scenes
CREATE TABLE IF NOT EXISTS public.project_scenes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.content_projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    order_index INTEGER NOT NULL DEFAULT 0,
    title TEXT NOT NULL DEFAULT '',
    duration_sec NUMERIC(8,2) NOT NULL DEFAULT 5.0,
    visual_asset_id UUID,
    narration_text TEXT NOT NULL DEFAULT '',
    subtitle_text TEXT NOT NULL DEFAULT '',
    transition TEXT NOT NULL DEFAULT 'none',
    overlays JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_project_scenes_project ON public.project_scenes(project_id);

-- 14. uploaded_media (stores license, source, AI flags, consent flags)
CREATE TABLE IF NOT EXISTS public.uploaded_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.content_projects(id) ON DELETE SET NULL,
    purpose TEXT NOT NULL DEFAULT 'media', -- 'onboarding_document' | 'video' | 'audio' | 'image' | 'music' | 'font'
    original_filename TEXT NOT NULL,
    storage_key TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    license_type TEXT NOT NULL DEFAULT 'user_owned',
    license_permits_export BOOLEAN NOT NULL DEFAULT TRUE,
    attribution_text TEXT NOT NULL DEFAULT '',
    source_name TEXT NOT NULL DEFAULT 'user_upload',
    is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
    consent_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    consent_confirmed_at TIMESTAMPTZ,
    derived_summary TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_uploaded_media_user ON public.uploaded_media(user_id);

-- 15. generated_assets
CREATE TABLE IF NOT EXISTS public.generated_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.content_projects(id) ON DELETE SET NULL,
    asset_type TEXT NOT NULL, -- 'voiceover' | 'subtitle' | 'image' | 'thumbnail' | 'video_clip' | 'logo_concept'
    provider TEXT NOT NULL,
    storage_key TEXT NOT NULL DEFAULT '',
    license_type TEXT NOT NULL DEFAULT 'provider_generated',
    license_permits_export BOOLEAN NOT NULL DEFAULT TRUE,
    attribution_text TEXT NOT NULL DEFAULT '',
    is_ai_generated BOOLEAN NOT NULL DEFAULT TRUE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_generated_assets_user ON public.generated_assets(user_id);

-- 16. video_exports
CREATE TABLE IF NOT EXISTS public.video_exports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES public.content_projects(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'cancelled')),
    aspect_ratio TEXT NOT NULL DEFAULT '9:16',
    resolution TEXT NOT NULL DEFAULT '1080p',
    fps INTEGER NOT NULL DEFAULT 30,
    preset TEXT NOT NULL DEFAULT 'youtube_shorts',
    progress_percent INTEGER NOT NULL DEFAULT 0,
    output_storage_key TEXT NOT NULL DEFAULT '',
    output_validated BOOLEAN NOT NULL DEFAULT FALSE,
    error_message TEXT NOT NULL DEFAULT '',
    ffmpeg_log TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_video_exports_user ON public.video_exports(user_id);
CREATE INDEX IF NOT EXISTS idx_video_exports_project ON public.video_exports(project_id);

-- 17. social_accounts (OAuth tokens only, encrypted, NEVER passwords)
CREATE TABLE IF NOT EXISTS public.social_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('youtube', 'instagram')),
    account_handle TEXT NOT NULL DEFAULT '',
    external_account_id TEXT NOT NULL DEFAULT '',
    connection_status TEXT NOT NULL DEFAULT 'disconnected' CHECK (connection_status IN ('connected', 'disconnected', 'expired', 'revoked')),
    encrypted_access_token TEXT,
    encrypted_refresh_token TEXT,
    granted_scopes TEXT[] NOT NULL DEFAULT '{}',
    token_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_social_accounts_user ON public.social_accounts(user_id);

-- 18. published_content
CREATE TABLE IF NOT EXISTS public.published_content (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.content_projects(id) ON DELETE SET NULL,
    social_account_id UUID REFERENCES public.social_accounts(id) ON DELETE SET NULL,
    platform TEXT NOT NULL,
    publish_mode TEXT NOT NULL DEFAULT 'manual' CHECK (publish_mode IN ('official_api', 'manual')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'pending_confirmation', 'published', 'failed')),
    external_post_id TEXT NOT NULL DEFAULT '',
    external_url TEXT NOT NULL DEFAULT '',
    published_at TIMESTAMPTZ,
    platform_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_published_content_user ON public.published_content(user_id);

-- 19. analytics
CREATE TABLE IF NOT EXISTS public.analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    published_content_id UUID REFERENCES public.published_content(id) ON DELETE SET NULL,
    platform TEXT NOT NULL,
    data_source TEXT NOT NULL CHECK (data_source IN ('youtube_api', 'instagram_api', 'manual_entry', 'csv_import')),
    metric_date DATE NOT NULL,
    views INTEGER NOT NULL DEFAULT 0,
    watch_time_minutes NUMERIC(12,2) NOT NULL DEFAULT 0,
    avg_retention_percent NUMERIC(5,2),
    likes INTEGER NOT NULL DEFAULT 0,
    comments INTEGER NOT NULL DEFAULT 0,
    shares INTEGER NOT NULL DEFAULT 0,
    impressions INTEGER,
    ctr_percent NUMERIC(5,2),
    followers_delta INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_analytics_user_date ON public.analytics(user_id, metric_date DESC);

-- 20. content_calendar
CREATE TABLE IF NOT EXISTS public.content_calendar (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    script_id UUID REFERENCES public.scripts(id) ON DELETE SET NULL,
    project_id UUID REFERENCES public.content_projects(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'published')),
    scheduled_date DATE NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_content_calendar_user_date ON public.content_calendar(user_id, scheduled_date);

-- 21. mentor_conversations
CREATE TABLE IF NOT EXISTS public.mentor_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'New conversation',
    mode TEXT NOT NULL DEFAULT 'beginner' CHECK (mode IN ('beginner', 'advanced')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_mentor_conversations_user ON public.mentor_conversations(user_id);

-- 22. mentor_messages
CREATE TABLE IF NOT EXISTS public.mentor_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.mentor_conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    is_saved BOOLEAN NOT NULL DEFAULT FALSE,
    source_label TEXT NOT NULL DEFAULT 'ai_suggestion',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mentor_messages_conv ON public.mentor_messages(conversation_id);

-- 23. learning_progress
CREATE TABLE IF NOT EXISTS public.learning_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    module_key TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
    notes TEXT NOT NULL DEFAULT '',
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, module_key)
);
CREATE INDEX IF NOT EXISTS idx_learning_progress_user ON public.learning_progress(user_id);

-- 24. brand_kits
CREATE TABLE IF NOT EXISTS public.brand_kits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    channel_name TEXT NOT NULL DEFAULT '',
    tagline TEXT NOT NULL DEFAULT '',
    primary_color TEXT NOT NULL DEFAULT '#6257E8',
    secondary_color TEXT NOT NULL DEFAULT '#16B8A6',
    font_family TEXT NOT NULL DEFAULT 'Inter',
    tone_notes TEXT NOT NULL DEFAULT '',
    logo_concept TEXT NOT NULL DEFAULT '',
    banner_concept TEXT NOT NULL DEFAULT '',
    similarity_warning TEXT NOT NULL DEFAULT '',
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_brand_kits_user ON public.brand_kits(user_id);

-- 25. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    category TEXT NOT NULL DEFAULT 'system', -- 'system' | 'onboarding' | 'export' | 'calendar' | 'safety'
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    action_url TEXT NOT NULL DEFAULT '',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read);

-- 26. subscriptions
CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    plan_code TEXT NOT NULL DEFAULT 'free' CHECK (plan_code IN ('free', 'creator', 'pro', 'business')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trialing', 'past_due', 'cancelled')),
    credits_remaining INTEGER NOT NULL DEFAULT 0,
    current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    current_period_end TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 27. usage_records
CREATE TABLE IF NOT EXISTS public.usage_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    feature TEXT NOT NULL,
    provider TEXT NOT NULL,
    credits_used NUMERIC(10,4) NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_usage_records_user ON public.usage_records(user_id, created_at DESC);

-- ============================================================
-- ROW-LEVEL SECURITY (RLS) — Owner-only by default (SRD §5.2)
-- ============================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.niches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_ideas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_ideas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.script_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generated_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.published_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_calendar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_kits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_self ON public.users FOR ALL USING (auth.uid() = id);
CREATE POLICY creator_profiles_owner ON public.creator_profiles FOR ALL USING (auth.uid() = user_id);
CREATE POLICY user_interests_owner ON public.user_interests FOR ALL USING (auth.uid() = user_id);
CREATE POLICY skills_owner ON public.skills FOR ALL USING (auth.uid() = user_id);
CREATE POLICY creator_goals_owner ON public.creator_goals FOR ALL USING (auth.uid() = user_id);
CREATE POLICY creator_categories_read ON public.creator_categories FOR SELECT USING (owner_user_id IS NULL OR auth.uid() = owner_user_id);
CREATE POLICY creator_categories_write ON public.creator_categories FOR ALL USING (auth.uid() = owner_user_id);
CREATE POLICY niches_read ON public.niches FOR SELECT USING (owner_user_id IS NULL OR auth.uid() = owner_user_id);
CREATE POLICY niches_write ON public.niches FOR ALL USING (auth.uid() = owner_user_id);
CREATE POLICY content_ideas_owner ON public.content_ideas FOR ALL USING (auth.uid() = user_id);
CREATE POLICY saved_ideas_owner ON public.saved_ideas FOR ALL USING (auth.uid() = user_id);
CREATE POLICY scripts_owner ON public.scripts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY script_versions_owner ON public.script_versions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY content_projects_owner ON public.content_projects FOR ALL USING (auth.uid() = user_id);
CREATE POLICY project_scenes_owner ON public.project_scenes FOR ALL USING (auth.uid() = user_id);
CREATE POLICY uploaded_media_owner ON public.uploaded_media FOR ALL USING (auth.uid() = user_id);
CREATE POLICY generated_assets_owner ON public.generated_assets FOR ALL USING (auth.uid() = user_id);
CREATE POLICY video_exports_owner ON public.video_exports FOR ALL USING (auth.uid() = user_id);
CREATE POLICY social_accounts_owner ON public.social_accounts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY published_content_owner ON public.published_content FOR ALL USING (auth.uid() = user_id);
CREATE POLICY analytics_owner ON public.analytics FOR ALL USING (auth.uid() = user_id);
CREATE POLICY content_calendar_owner ON public.content_calendar FOR ALL USING (auth.uid() = user_id);
CREATE POLICY mentor_conversations_owner ON public.mentor_conversations FOR ALL USING (auth.uid() = user_id);
CREATE POLICY mentor_messages_owner ON public.mentor_messages FOR ALL USING (auth.uid() = user_id);
CREATE POLICY learning_progress_owner ON public.learning_progress FOR ALL USING (auth.uid() = user_id);
CREATE POLICY brand_kits_owner ON public.brand_kits FOR ALL USING (auth.uid() = user_id);
CREATE POLICY notifications_owner ON public.notifications FOR ALL USING (auth.uid() = user_id);
CREATE POLICY subscriptions_owner ON public.subscriptions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY usage_records_owner ON public.usage_records FOR SELECT USING (auth.uid() = user_id);
