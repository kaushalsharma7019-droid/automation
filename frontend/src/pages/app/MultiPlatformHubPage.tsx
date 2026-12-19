import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, EmptyState, Input, Select, Skeleton, Textarea } from '../../components/ui';
import { ShareSheet } from '../../components/ui/ShareSheet';

interface PlatformProfileDTO {
  code: string;
  name: string;
  supported_assets: string[];
  aspect_ratios: string[];
  max_duration_sec: number | null;
  max_caption_chars: number;
  tone_guidance: string;
  audience_summary: string;
  hashtag_rules: string;
  style_adaptation_rule: string;
  insight_level: 'exact' | 'approximate' | 'basic';
  eligibility_notes: string;
  monetization_paths: string[];
  api_configured: boolean;
}

interface VariantDTO {
  id: string;
  platform_code: string;
  asset_type: 'video' | 'photo' | 'post';
  source_style: string;
  language: string;
  aspect_ratio: string;
  title: string;
  caption: string;
  hashtags: string[];
  cta_line: string;
  adaptation_reason: string;
  status: string;
}

interface PublishJobDTO {
  id: string;
  variant_id: string | null;
  variant_title: string;
  variant_caption: string;
  platform_code: string;
  publish_mode: string;
  status: string;
  error_message: string;
  platform_post_url: string;
  user_confirmed_at: string | null;
}

interface LessonDTO {
  id: string;
  platform_code: string;
  insight_level: string;
  steepest_drop_second: number;
  steepest_drop_pct: number;
  weak_scene_title: string;
  suggested_fix: string;
  next_video_lesson: string;
}

interface EngineStatus {
  name: string;
  ownership: string;
  status: string;
  message: string;
}

interface ProjectOption {
  id: string;
  title: string;
  scenes: Array<{ id: string; order_index: number; title: string; start_sec?: number; end_sec?: number; duration_sec: number }>;
}

const STYLES = ['Educational', 'Conversational', 'Storytelling', 'Humorous', 'Professional', 'Documentary', 'Informative', 'Inspirational'];

export function MultiPlatformHubPage() {
  const toast = useToast();
  const [tab, setTab] = useState<'blueprint' | 'adapt' | 'publish' | 'retention'>('blueprint');

  const [platforms, setPlatforms] = useState<PlatformProfileDTO[]>([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [engines, setEngines] = useState<EngineStatus[]>([]);
  const [variants, setVariants] = useState<VariantDTO[]>([]);
  const [jobs, setJobs] = useState<PublishJobDTO[]>([]);
  const [lessons, setLessons] = useState<LessonDTO[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Adapt form
  const [masterTitle, setMasterTitle] = useState('');
  const [masterText, setMasterText] = useState('');
  const [assetType, setAssetType] = useState<'video' | 'photo' | 'post'>('video');
  const [sourceStyle, setSourceStyle] = useState('Educational');
  const [language, setLanguage] = useState('en');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [generating, setGenerating] = useState(false);

  // Retention analyzer form
  const [retProjectId, setRetProjectId] = useState('');
  const [retPlatform, setRetPlatform] = useState('youtube');
  const [curveInput, setCurveInput] = useState('0:100\n3:89\n7:54\n12:48\n20:44\n30:41');
  const [analyzing, setAnalyzing] = useState(false);
  const [lastResult, setLastResult] = useState<LessonDTO & { insight_disclaimer?: string } | null>(null);

  // Manual publish URL map
  const [urlInputs, setUrlInputs] = useState<Record<string, string>>({});
  const [shareVariant, setShareVariant] = useState<VariantDTO | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [pRes, eRes, vRes, jRes, lRes, projRes] = await Promise.all([
        apiRequest<{ platforms: PlatformProfileDTO[]; monetization_disclaimer: string }>('/api/v2/platforms'),
        apiRequest<{ engines: EngineStatus[] }>('/api/v2/health/engines'),
        apiRequest<{ items: VariantDTO[] }>('/api/v2/variants'),
        apiRequest<{ items: PublishJobDTO[] }>('/api/v2/publish-jobs'),
        apiRequest<{ items: LessonDTO[] }>('/api/v2/lessons'),
        apiRequest<{ items: ProjectOption[] }>('/api/projects'),
      ]);
      setPlatforms(pRes.platforms);
      setDisclaimer(pRes.monetization_disclaimer);
      setEngines(eRes.engines);
      setVariants(vRes.items);
      setJobs(jRes.items);
      setLessons(lRes.items);
      setProjects(projRes.items);
      if (projRes.items.length > 0 && !retProjectId) {
        setRetProjectId(projRes.items[0].id);
      }
    } catch (err: any) {
      toast.show(err?.message || 'Could not load Multi-Platform Hub.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast, retProjectId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleGenerateVariants = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterTitle.trim() || !masterText.trim()) {
      toast.show('Enter a title and content text to adapt across all 6 platforms.', 'error');
      return;
    }
    setGenerating(true);
    try {
      const res = await apiRequest<{ generated_count: number; items: VariantDTO[] }>('/api/v2/variants/generate', {
        method: 'POST',
        body: JSON.stringify({
          project_id: selectedProjectId || null,
          master_title: masterTitle.trim(),
          master_text: masterText.trim(),
          asset_type: assetType,
          source_style: sourceStyle,
          language,
        }),
      });
      setVariants((prev) => [...res.items, ...prev]);
      toast.show(`Generated ${res.generated_count} platform-adapted variants!`, 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not generate variants.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveVariant = async (v: VariantDTO) => {
    try {
      await apiRequest(`/api/v2/variants/${v.id}`, {
        method: 'PUT',
        body: JSON.stringify({ title: v.title, caption: v.caption, status: 'reviewed' }),
      });
      setVariants((prev) => prev.map((x) => (x.id === v.id ? { ...x, status: 'reviewed' } : x)));
      toast.show(`Saved ${v.platform_code} variant.`, 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not update variant.', 'error');
    }
  };

  const handleQueueJob = async (v: VariantDTO) => {
    try {
      const job = await apiRequest<{ publish_mode: string; status: string }>('/api/v2/publish-jobs', {
        method: 'POST',
        body: JSON.stringify({ variant_id: v.id }),
      });
      toast.show(
        job.publish_mode === 'official_api'
          ? 'Queued for official API publishing.'
          : 'Added to Publish Queue (manual fallback ready).',
        'success',
      );
      loadAll();
      setTab('publish');
    } catch (err: any) {
      toast.show(err?.message || 'Could not queue publish job.', 'error');
    }
  };

  const handleConfirmManual = async (jobId: string) => {
    try {
      await apiRequest(`/api/v2/publish-jobs/${jobId}/confirm-manual`, {
        method: 'POST',
        body: JSON.stringify({ platform_post_url: urlInputs[jobId] || '' }),
      });
      toast.show('Marked as published with your confirmation.', 'success');
      loadAll();
    } catch (err: any) {
      toast.show(err?.message || 'Could not confirm publish.', 'error');
    }
  };

  const handleAnalyzeRetention = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = curveInput
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const pts = lines
      .map((line) => {
        const parts = line.split(/[:,\s]+/).map(Number);
        return parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])
          ? { second_offset: parts[0], retention_pct: parts[1] }
          : null;
      })
      .filter(Boolean) as Array<{ second_offset: number; retention_pct: number }>;

    if (pts.length < 2) {
      toast.show('Enter at least 2 points formatted like second:retention (e.g. 0:100).', 'error');
      return;
    }

    setAnalyzing(true);
    try {
      const res = await apiRequest<LessonDTO & { insight_disclaimer: string }>('/api/v2/retention/analyze', {
        method: 'POST',
        body: JSON.stringify({
          project_id: retProjectId || null,
          platform_code: retPlatform,
          data_source: 'manual_entry',
          curve_points: pts,
        }),
      });
      setLastResult(res);
      setLessons((prev) => [res, ...prev]);
      toast.show('Mapped steepest drop-off to scene and saved lesson.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not analyze retention.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge tone="primary">SRD v2 Core Loop</Badge>
            <Badge tone="secondary">6 Platforms (TikTok excluded)</Badge>
            <Badge tone="neutral">Videos · Photos · Posts</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Multi-Platform Distribution & Improvement Hub</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Create once, adapt honestly for 6 platforms, publish via official APIs or manual fallback, and trace viewer drop-offs back to the exact weak scene.
          </p>
        </div>
        <Link to="/app/setup-guide">
          <Button variant="outline" size="sm">Setup guide &amp; API links</Button>
        </Link>
      </div>

      {/* Honesty & Monetization Principle Banner */}
      <div className="flex items-start gap-2.5 rounded-card border border-warning/30 bg-warning-soft p-3.5 text-xs text-ink leading-relaxed">
        <ShieldAlert className="h-4 w-4 text-warning shrink-0 mt-0.5" />
        <span>
          <strong>Honesty & Earnings Notice:</strong> {disclaimer} Platforms limit repetitive mass-produced spam — always include your own voice, perspective, or original edit.
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {[
          { key: 'blueprint', label: '1. Visual Model & 6 Apps', icon: Layers },
          { key: 'adapt', label: `2. Adapt Variants (${variants.length})`, icon: Sparkles },
          { key: 'publish', label: `3. Publish Queue (${jobs.length})`, icon: Send },
          { key: 'retention', label: `4. Retention → Scene Fix (${lessons.length})`, icon: TrendingDown },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as any)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-control text-xs font-medium transition-colors border ${
              tab === item.key
                ? 'bg-primary text-white border-primary'
                : 'bg-surface border-line text-ink-secondary hover:text-ink'
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: VISUAL 3-STAGE MODEL + 6 PLATFORMS + ENGINES */}
      {tab === 'blueprint' && (
        <div className="space-y-6">
          {/* 3-Stage Architecture inspired by your diagram */}
          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="border-primary/25 space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center">1</span>
                <h2 className="text-sm font-semibold text-ink">Content Creation</h2>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Start with audience discovery, generate ideas, write scripts in EN/HI/Hinglish, and produce **videos, photos, or posts**.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Link to="/app/ideas"><Badge tone="primary">Ideas</Badge></Link>
                <Link to="/app/scripts"><Badge tone="primary">Scripts</Badge></Link>
                <Link to="/app/video-studio"><Badge tone="primary">Video Studio</Badge></Link>
              </div>
            </Card>

            <Card className="border-secondary/30 space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-full bg-secondary text-white text-xs font-bold flex items-center justify-center">2</span>
                <h2 className="text-sm font-semibold text-ink">AI Processing & Adaptation</h2>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Scene-timed video (`start_sec–end_sec`), reusable voiceover + mood music, captions, and style-preserving adaptation for all 6 apps.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Link to="/app/text-to-video"><Badge tone="secondary">Text → Video</Badge></Link>
                <Link to="/app/video-to-text"><Badge tone="secondary">Video → Text</Badge></Link>
                <button type="button" onClick={() => setTab('adapt')}><Badge tone="secondary">6-App Adapter →</Badge></button>
              </div>
            </Card>

            <Card className="border-success/30 space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-full bg-success text-white text-xs font-bold flex items-center justify-center">3</span>
                <h2 className="text-sm font-semibold text-ink">Multi-Platform Publish & Loop</h2>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Publish via official APIs (or manual fallback), track real drop-off seconds, map to the exact weak scene, and improve the next video.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setTab('publish')}><Badge tone="success">Queue →</Badge></button>
                <button type="button" onClick={() => setTab('retention')}><Badge tone="success">Retention Mapper →</Badge></button>
              </div>
            </Card>
          </div>

          {/* 6 In-Scope Platform Cards with Honest Eligibility & Monetization Paths */}
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-ink">Supported Platforms & Legitimate Monetization Paths</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {platforms.map((p) => (
                <Card key={p.code} className="space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink">{p.name}</h3>
                      <Badge tone={p.api_configured ? 'success' : 'neutral'}>
                        {p.api_configured ? 'OAuth ready' : 'Manual fallback'}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {p.supported_assets.map((a) => (
                        <Badge key={a} tone="neutral">
                          {a === 'video' ? <Film className="h-3 w-3" /> : a === 'photo' ? <ImageIcon className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                          {a}
                        </Badge>
                      ))}
                      <Badge tone={p.insight_level === 'exact' ? 'success' : p.insight_level === 'approximate' ? 'warning' : 'neutral'}>
                        Analytics: {p.insight_level}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed">{p.style_adaptation_rule}</p>
                    <div className="rounded-control bg-canvas/70 border border-line p-2.5 space-y-1">
                      <p className="text-[11px] font-semibold text-ink flex items-center gap-1">
                        <Wallet className="h-3 w-3 text-success" /> Realistic monetization paths
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-ink-secondary">
                        {p.monetization_paths.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="text-[10px] text-ink-muted border-t border-line pt-2">{p.eligibility_notes}</p>
                </Card>
              ))}
            </div>
          </div>

          {/* 6 In-House Engine Health Statuses (SRD v2 §6) */}
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold text-ink">In-House Engines Status (SRD v2 §6)</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {engines.map((eng) => (
                <div key={eng.name} className="rounded-control border border-line bg-canvas/50 p-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-ink">{eng.name}</p>
                  </div>
                  <p className="text-[10px] text-primary font-medium">{eng.ownership} · {eng.status}</p>
                  <p className="text-[11px] text-ink-secondary leading-snug">{eng.message}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: ADAPT ONE MASTER PIECE INTO 6 PLATFORM VARIANTS */}
      {tab === 'adapt' && (
        <div className="space-y-6">
          <Card>
            <form onSubmit={handleGenerateVariants} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">Adapt one Video, Photo, or Post for all 6 platforms</h2>
                {projects.length > 0 && (
                  <select
                    aria-label="Load title from saved project"
                    value={selectedProjectId}
                    onChange={(e) => {
                      setSelectedProjectId(e.target.value);
                      const p = projects.find((x) => x.id === e.target.value);
                      if (p) setMasterTitle(p.title);
                    }}
                    className="rounded-control border border-line bg-surface px-3 py-1.5 text-xs text-ink"
                  >
                    <option value="">Link saved project (optional)…</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <Input label="Master title" value={masterTitle} onChange={(e) => setMasterTitle(e.target.value)} placeholder="e.g. 3 Simple Ways to Explain Science Clearly" />
                </div>
                <div className="sm:col-span-3">
                  <Select label="Asset type" value={assetType} onChange={(e) => setAssetType(e.target.value as any)}>
                    <option value="video">Video</option>
                    <option value="photo">Photo / Carousel</option>
                    <option value="post">Text Post</option>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Select label="Style" value={sourceStyle} onChange={(e) => setSourceStyle(e.target.value)}>
                    {STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Select label="Language" value={language} onChange={(e) => setLanguage(e.target.value)}>
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="hinglish">Hinglish</option>
                  </Select>
                </div>
              </div>

              <Textarea
                label="Master script, photo caption, or post text"
                value={masterText}
                onChange={(e) => setMasterText(e.target.value)}
                placeholder="Paste your core idea, script, or post message — we adapt tone, length, hashtags, and CTA for YouTube, Shorts, Instagram, Facebook, LinkedIn, and X."
              />

              <div className="flex justify-end">
                <Button type="submit" loading={generating}>
                  <Sparkles className="h-4 w-4" /> Generate 6 platform variants
                </Button>
              </div>
            </form>
          </Card>

          {variants.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Sparkles className="h-5 w-5" />}
                title="No platform variants yet"
                description="Generate your first set above to review and edit all 6 platform-specific versions side by side."
              />
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {variants.map((v) => (
                <Card key={v.id} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="primary">{v.platform_code.replace('_', ' ')}</Badge>
                      <Badge tone="neutral">{v.asset_type}</Badge>
                      <Badge tone="neutral">{v.aspect_ratio}</Badge>
                      <Badge tone={v.status === 'published' ? 'success' : v.status === 'reviewed' ? 'secondary' : 'neutral'}>
                        {v.status}
                      </Badge>
                    </div>
                  </div>
                  <Input
                    label="Title"
                    value={v.title}
                    onChange={(e) => setVariants((prev) => prev.map((x) => (x.id === v.id ? { ...x, title: e.target.value } : x)))}
                  />
                  <Textarea
                    label="Caption / Post text"
                    value={v.caption}
                    onChange={(e) => setVariants((prev) => prev.map((x) => (x.id === v.id ? { ...x, caption: e.target.value } : x)))}
                    className="min-h-[90px] text-xs"
                  />
                  <p className="text-[11px] text-primary">{v.hashtags.join(' ')}</p>
                  <p className="text-[11px] text-ink-secondary"><strong>Why adapted:</strong> {v.adaptation_reason}</p>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
                    <Button size="sm" variant="outline" onClick={() => handleSaveVariant(v)}>
                      <Check className="h-3.5 w-3.5" /> Save edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigator.clipboard.writeText(`${v.title}\n\n${v.caption}\n\n${v.hashtags.join(' ')}`).then(() => toast.show('Copied!', 'success'))}
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setShareVariant(v)}
                    >
                      <Share2 className="h-3.5 w-3.5" /> Share
                    </Button>
                    <Button size="sm" onClick={() => handleQueueJob(v)}>
                      <Send className="h-3.5 w-3.5" /> Send to Queue
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PUBLISH QUEUE (OFFICIAL API + HONEST MANUAL FALLBACK) */}
      {tab === 'publish' && (
        <div className="space-y-4">
          {jobs.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Send className="h-5 w-5" />}
                title="Publish queue is empty"
                description="Send any reviewed variant from the Adapt tab. Jobs stay isolated per platform and never show 'published' without confirmation."
                action={<Button size="sm" variant="outline" onClick={() => setTab('adapt')}>Adapt variants</Button>}
              />
            </Card>
          ) : (
            jobs.map((j) => (
              <Card key={j.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="primary">{j.platform_code.replace('_', ' ')}</Badge>
                    <Badge tone={j.status === 'published' ? 'success' : 'warning'}>{j.status}</Badge>
                    <Badge tone="neutral">{j.publish_mode}</Badge>
                  </div>
                  {j.user_confirmed_at && <span className="text-[11px] text-success flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Confirmed</span>}
                </div>
                <p className="text-sm font-semibold text-ink">{j.variant_title || 'Untitled variant'}</p>
                {j.error_message && <p className="text-xs text-ink-secondary">{j.error_message}</p>}
                {j.status !== 'published' ? (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-line">
                    <input
                      value={urlInputs[j.id] || ''}
                      onChange={(e) => setUrlInputs((prev) => ({ ...prev, [j.id]: e.target.value }))}
                      placeholder="Paste live post URL after posting manually (optional)…"
                      className="flex-1 rounded-control border border-line bg-surface px-3 py-1.5 text-xs text-ink"
                    />
                    <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(`${j.variant_title}\n\n${j.variant_caption}`).then(() => toast.show('Post text copied!', 'success'))}>
                      <Copy className="h-3.5 w-3.5" /> Copy text
                    </Button>
                    <Button size="sm" onClick={() => handleConfirmManual(j.id)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Confirm posted
                    </Button>
                  </div>
                ) : (
                  j.platform_post_url && (
                    <a href={j.platform_post_url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">
                      {j.platform_post_url}
                    </a>
                  )
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 4: RETENTION DROP-OFF -> EXACT SCENE FIX LOOP */}
      {tab === 'retention' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <Card className="lg:col-span-5">
            <form onSubmit={handleAnalyzeRetention} className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Map drop-off second to exact scene</h2>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Paste real retention curve points (`second:percent`, one per line). YouTube gives exact curves; other platforms are clearly labelled approximate/basic.
                </p>
              </div>
              <Select label="Platform" value={retPlatform} onChange={(e) => setRetPlatform(e.target.value)}>
                {platforms.map((p) => (
                  <option key={p.code} value={p.code}>{p.name} ({p.insight_level})</option>
                ))}
              </Select>
              <Select label="Linked project (with saved start/end seconds)" value={retProjectId} onChange={(e) => setRetProjectId(e.target.value)}>
                <option value="">No project linked</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title} ({p.scenes.length} scenes)</option>
                ))}
              </Select>
              <Textarea
                label="Retention points (second:retention%)"
                value={curveInput}
                onChange={(e) => setCurveInput(e.target.value)}
                className="min-h-[130px] font-mono text-xs"
              />
              <Button type="submit" loading={analyzing} className="w-full">
                <TrendingDown className="h-4 w-4" /> Find weak scene & suggest fix
              </Button>
            </form>
          </Card>

          <div className="lg:col-span-7 space-y-4">
            {lastResult && (
              <Card className="border-primary/30 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Badge tone={lastResult.insight_level === 'exact' ? 'success' : 'warning'}>
                    {lastResult.insight_level} insight
                  </Badge>
                  <Badge tone="error">Drop: -{lastResult.steepest_drop_pct}% at {lastResult.steepest_drop_second}s</Badge>
                </div>
                {lastResult.weak_scene_title && (
                  <p className="text-sm font-semibold text-ink">Weakest scene: {lastResult.weak_scene_title}</p>
                )}
                <p className="text-xs text-ink leading-relaxed">{lastResult.suggested_fix}</p>
                <div className="rounded-control bg-primary-soft/50 border border-primary/20 p-3 text-xs text-ink flex items-center justify-between gap-2">
                  <span><strong>Lesson for next video:</strong> {lastResult.next_video_lesson}</span>
                  <Link to="/app/ideas">
                    <Button size="sm" variant="outline">Apply in Ideas <ArrowRight className="h-3.5 w-3.5" /></Button>
                  </Link>
                </div>
              </Card>
            )}

            <Card className="space-y-3">
              <h3 className="text-sm font-semibold text-ink">Saved improvement lessons ({lessons.length})</h3>
              {lessons.length === 0 ? (
                <p className="text-xs text-ink-muted">No retention analyses saved yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {lessons.map((l) => (
                    <div key={l.id} className="rounded-control border border-line bg-canvas/50 p-3 text-xs space-y-1">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone="neutral">{l.platform_code}</Badge>
                        <Badge tone={l.insight_level === 'exact' ? 'success' : 'warning'}>{l.insight_level}</Badge>
                        <Badge tone="error">-{l.steepest_drop_pct}% @ {l.steepest_drop_second}s</Badge>
                      </div>
                      <p className="font-medium text-ink">{l.next_video_lesson}</p>
                      {l.weak_scene_title && <p className="text-[11px] text-ink-muted">{l.weak_scene_title}</p>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      <ShareSheet
        open={Boolean(shareVariant)}
        onClose={() => setShareVariant(null)}
        title={shareVariant?.title || ''}
        text={shareVariant?.caption || ''}
        hashtags={shareVariant?.hashtags || []}
      />
    </div>
  );
}
