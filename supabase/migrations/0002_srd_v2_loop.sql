-- CreatorPilot AI — SRD v2 Core Loop Migration
-- Version: 0002
-- Adds: audience fields, scene start/end timestamps, platform_profiles, platform_variants,
-- publish_jobs, and video_retention (all owner-RLS protected where user-owned).

ALTER TABLE public.creator_profiles
    ADD COLUMN IF NOT EXISTS age_range TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS qualification TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS target_audience TEXT NOT NULL DEFAULT '';

ALTER TABLE public.project_scenes
    ADD COLUMN IF NOT EXISTS start_sec NUMERIC(8,2) NOT NULL DEFAULT 0.0,
    ADD COLUMN IF NOT EXISTS end_sec NUMERIC(8,2) NOT NULL DEFAULT 0.0;

-- 1. platform_profiles (6 in-scope platforms; TikTok excluded per SRD v2)
CREATE TABLE IF NOT EXISTS public.platform_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE, -- 'youtube' | 'youtube_shorts' | 'instagram' | 'facebook' | 'linkedin' | 'x'
    name TEXT NOT NULL,
    supported_assets TEXT[] NOT NULL DEFAULT '{}', -- 'video' | 'photo' | 'post'
    aspect_ratios TEXT[] NOT NULL DEFAULT '{}',
    max_duration_sec INTEGER,
    max_caption_chars INTEGER NOT NULL DEFAULT 2200,
    tone_guidance TEXT NOT NULL DEFAULT '',
    audience_summary TEXT NOT NULL DEFAULT '',
    hashtag_rules TEXT NOT NULL DEFAULT '',
    style_adaptation_rule TEXT NOT NULL DEFAULT '',
    insight_level TEXT NOT NULL DEFAULT 'basic' CHECK (insight_level IN ('exact', 'approximate', 'basic')),
    eligibility_notes TEXT NOT NULL DEFAULT '',
    monetization_paths TEXT[] NOT NULL DEFAULT '{}',
    api_configured BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. platform_variants (one adapted version per platform from a master video/photo/post)
CREATE TABLE IF NOT EXISTS public.platform_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.content_projects(id) ON DELETE SET NULL,
    script_id UUID REFERENCES public.scripts(id) ON DELETE SET NULL,
    platform_code TEXT NOT NULL REFERENCES public.platform_profiles(code) ON DELETE RESTRICT,
    asset_type TEXT NOT NULL DEFAULT 'video' CHECK (asset_type IN ('video', 'photo', 'post')),
    source_style TEXT NOT NULL DEFAULT 'Educational',
    language TEXT NOT NULL DEFAULT 'en',
    aspect_ratio TEXT NOT NULL DEFAULT '9:16',
    title TEXT NOT NULL DEFAULT '',
    caption TEXT NOT NULL DEFAULT '',
    hashtags TEXT[] NOT NULL DEFAULT '{}',
    cta_line TEXT NOT NULL DEFAULT '',
    adaptation_reason TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed', 'ready_manual', 'published')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_platform_variants_user ON public.platform_variants(user_id);
CREATE INDEX IF NOT EXISTS idx_platform_variants_project ON public.platform_variants(project_id);

-- 3. publish_jobs (isolated per-platform publishing queue; never marks published without confirmation)
CREATE TABLE IF NOT EXISTS public.publish_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.platform_variants(id) ON DELETE SET NULL,
    platform_code TEXT NOT NULL REFERENCES public.platform_profiles(code) ON DELETE RESTRICT,
    publish_mode TEXT NOT NULL DEFAULT 'manual_fallback' CHECK (publish_mode IN ('official_api', 'manual_fallback')),
    status TEXT NOT NULL DEFAULT 'ready_manual' CHECK (status IN ('queued', 'scheduled', 'ready_manual', 'published', 'failed')),
    scheduled_for TIMESTAMPTZ,
    retry_count INTEGER NOT NULL DEFAULT 0,
    error_message TEXT NOT NULL DEFAULT '',
    platform_post_url TEXT NOT NULL DEFAULT '',
    user_confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_publish_jobs_user ON public.publish_jobs(user_id);

-- 4. video_retention (retention curve points + steepest drop-off mapped to exact project_scene)
CREATE TABLE IF NOT EXISTS public.video_retention (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.content_projects(id) ON DELETE SET NULL,
    platform_code TEXT NOT NULL REFERENCES public.platform_profiles(code) ON DELETE RESTRICT,
    data_source TEXT NOT NULL DEFAULT 'manual_entry' CHECK (data_source IN ('youtube_api', 'manual_entry', 'csv_import')),
    insight_level TEXT NOT NULL DEFAULT 'approximate' CHECK (insight_level IN ('exact', 'approximate', 'basic')),
    curve_points JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{second_offset, retention_pct}]
    steepest_drop_second NUMERIC(8,2),
    steepest_drop_pct NUMERIC(5,2),
    weak_scene_id UUID REFERENCES public.project_scenes(id) ON DELETE SET NULL,
    weak_scene_title TEXT NOT NULL DEFAULT '',
    suggested_fix TEXT NOT NULL DEFAULT '',
    next_video_lesson TEXT NOT NULL DEFAULT '',
    applied_to_next_video BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_video_retention_user ON public.video_retention(user_id);

ALTER TABLE public.platform_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publish_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_retention ENABLE ROW LEVEL SECURITY;

CREATE POLICY platform_profiles_read ON public.platform_profiles FOR SELECT USING (TRUE);
CREATE POLICY platform_variants_owner ON public.platform_variants FOR ALL USING (auth.uid() = user_id);
CREATE POLICY publish_jobs_owner ON public.publish_jobs FOR ALL USING (auth.uid() = user_id);
CREATE POLICY video_retention_owner ON public.video_retention FOR ALL USING (auth.uid() = user_id);
