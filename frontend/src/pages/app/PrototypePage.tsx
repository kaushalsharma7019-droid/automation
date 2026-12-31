import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Download,
  FileText,
  Film,
  Lightbulb,
  Play,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Square,
  TrendingDown,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import {
  CameraMotion,
  drawMotionSceneFrame,
  MOTION_WORLDS,
  MotionWorld,
} from '../../lib/motionScenes';
import { MUSIC_MOODS, MoodPlayer, MusicMood, startMoodSynth } from '../../lib/videoAudio';
import { Badge, Button, Card, Input, Logo, ProgressBar, Select, Textarea } from '../../components/ui';
import { ShareSheet } from '../../components/ui/ShareSheet';

const STEP_META = [
  { num: 1, title: 'Discover', icon: Compass },
  { num: 2, title: 'Ideas', icon: Lightbulb },
  { num: 3, title: 'Script', icon: FileText },
  { num: 4, title: 'Video', icon: Film },
  { num: 5, title: '6 Platforms', icon: Sparkles },
  { num: 6, title: 'Publish', icon: Send },
  { num: 7, title: 'Improve', icon: TrendingDown },
];

const QUICK_TOPICS = [
  'Space Technology',
  'Home Cooking & Meal Prep',
  'Practical AI & Productivity',
  'Science Explainers',
  'Personal Finance Basics',
];

interface ProtoIdea {
  id: string;
  title: string;
  opening_hook: string;
  style: string;
  estimated_duration: string;
  suggested_platform: string;
}

interface ProtoScript {
  id: string;
  angle: string;
  hook: string;
  sections: Record<string, string>;
  pacing_note: string;
}

interface ProtoScene {
  heading: string;
  narration: string;
  short_caption: string;
  world: MotionWorld;
  camera_motion: CameraMotion;
  duration_sec: number;
  visual_reason: string;
}

interface ProtoVariant {
  id: string;
  platform_code: string;
  aspect_ratio: string;
  title: string;
  caption: string;
  hashtags: string[];
  adaptation_reason: string;
  status: string;
}

interface ProtoRetention {
  insight_level: string;
  insight_disclaimer: string;
  steepest_drop_second: number;
  steepest_drop_pct: number;
  weak_scene_title: string;
  suggested_fix: string;
  next_video_lesson: string;
}

export function PrototypePage({ embedded = false }: { embedded?: boolean }) {
  const { user, login, signup } = useAuth();
  const toast = useToast();

  const [step, setStep] = useState(1);
  const [authBusy, setAuthBusy] = useState(false);

  // Step 1: Discover
  const [topic, setTopic] = useState('Space Technology');
  const [audience, setAudience] = useState('Curious beginners & students in India');
  const [language, setLanguage] = useState<'en' | 'hi' | 'hinglish'>('en');
  const [style, setStyle] = useState('Educational');
  const [carryOverLesson, setCarryOverLesson] = useState<string>('');

  // Step 2: Ideas
  const [generatingIdeas, setGeneratingIdeas] = useState(false);
  const [ideas, setIdeas] = useState<ProtoIdea[]>([]);
  const [selectedIdea, setSelectedIdea] = useState<ProtoIdea | null>(null);

  // Step 3: Script
  const [loadingScripts, setLoadingScripts] = useState(false);
  const [scripts, setScripts] = useState<ProtoScript[]>([]);
  const [selectedScript, setSelectedScript] = useState<ProtoScript | null>(null);
  const [editedScriptText, setEditedScriptText] = useState('');
  const [savedScriptId, setSavedScriptId] = useState<string | null>(null);

  // Step 4: Animated Video + Real Export
  const [directing, setDirecting] = useState(false);
  const [scenes, setScenes] = useState<ProtoScene[]>([]);
  const [mood, setMood] = useState<MusicMood>('documentary');
  const [playingPreview, setPlayingPreview] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoSize, setVideoSize] = useState(0);
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewSynthRef = useRef<MoodPlayer | null>(null);
  const previewCtxRef = useRef<AudioContext | null>(null);

  // Step 5: 6 Platforms
  const [adapting, setAdapting] = useState(false);
  const [variants, setVariants] = useState<ProtoVariant[]>([]);

  // Step 6: Publish & Share
  const [queuedCount, setQueuedCount] = useState(0);
  const [queueBusy, setQueueBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  // Step 7: Retention -> Exact Scene Fix
  const [curveText, setCurveText] = useState('0:100\n3:91\n7:53\n12:47\n18:43');
  const [analyzing, setAnalyzing] = useState(false);
  const [retentionResult, setRetentionResult] = useState<ProtoRetention | null>(null);

  const stopPreviewAudio = () => {
    previewSynthRef.current?.stop();
    previewSynthRef.current = null;
    previewCtxRef.current?.close().catch(() => {});
    previewCtxRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopPreviewAudio();
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ensure a real authenticated demo session exists so every API writes to the real DB
  const ensureDemoSession = async () => {
    if (user) return true;
    setAuthBusy(true);
    const demoEmail = 'demo@creatorpilot.local';
    const demoPass = 'CreatorPilotDemo123!';
    try {
      try {
        await login(demoEmail, demoPass);
      } catch {
        await signup('Demo Creator', demoEmail, demoPass, 'en');
      }
      toast.show('Demo workspace ready! Every step now uses live backend APIs.', 'success');
      return true;
    } catch (err: any) {
      toast.show(err?.message || 'Could not start demo session.', 'error');
      return false;
    } finally {
      setAuthBusy(false);
    }
  };

  // Live animated preview loop on Step 4
  useEffect(() => {
    if (step !== 4 || scenes.length === 0 || exporting || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const w = 480;
    const h = 854;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalSec = scenes.reduce((s, x) => s + Math.max(2, x.duration_sec), 0);
    const totalMs = Math.max(2000, totalSec * 1000);
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = playingPreview ? (now - start) % totalMs : ((now - start) % 4500);
      const globalT = playingPreview ? elapsed / totalMs : 0.2;
      let activeIdx = 0;
      let localT = (now - start) % 4500 / 4500;
      if (playingPreview) {
        let acc = 0;
        for (let i = 0; i < scenes.length; i++) {
          const dMs = Math.max(2, scenes[i].duration_sec) * 1000;
          if (elapsed < acc + dMs) {
            activeIdx = i;
            localT = (elapsed - acc) / dMs;
            break;
          }
          acc += dMs;
        }
      }
      const sc = scenes[activeIdx];
      drawMotionSceneFrame(
        ctx,
        w,
        h,
        {
          heading: sc.heading,
          shortCaption: sc.short_caption,
          world: sc.world,
          cameraMotion: sc.camera_motion,
          emotion: 'raw',
          emotionIntensity: 0.55,
          showTextOverlay: showCaptions,
          fastMode: true,
        },
        localT,
        globalT,
        '@CreatorPilotAI',
        true,
        mood !== 'none',
      );
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [step, scenes, playingPreview, exporting, showCaptions, mood]);

  // Step 1 -> 2: Generate Ideas
  const runStepIdeas = async () => {
    const ok = await ensureDemoSession();
    if (!ok) return;
    setGeneratingIdeas(true);
    try {
      const res = await apiRequest<{ items: ProtoIdea[] }>('/api/ideas/generate', {
        method: 'POST',
        body: JSON.stringify({
          topic: topic.trim() || 'Space Technology',
          style,
          count: 30,
        }),
      });
      setIdeas(res.items.slice(0, 6));
      setSelectedIdea(res.items[0]);
      setStep(2);
      toast.show('Generated 30 real ideas (showing top 6 to pick from).', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not generate ideas.', 'error');
    } finally {
      setGeneratingIdeas(false);
    }
  };

  // Step 2 -> 3: Script Generation
  const runStepScripts = async (chosen: ProtoIdea) => {
    setSelectedIdea(chosen);
    setLoadingScripts(true);
    try {
      const res = await apiRequest<{ script_ideas: ProtoScript[] }>(`/api/ideas/${chosen.id}/script-ideas`, {
        method: 'POST',
        body: JSON.stringify({ language, target_duration_sec: 45, style: chosen.style }),
      });
      setScripts(res.script_ideas);
      const first = res.script_ideas[0];
      setSelectedScript(first);
      const combined = Object.entries(first.sections)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k.toUpperCase()}\n${v}`)
        .join('\n\n');
      setEditedScriptText(
        carryOverLesson ? `LESSON APPLIED\n${carryOverLesson}\n\n${combined}` : combined,
      );
      setStep(3);
      toast.show('Generated script angles in your chosen language.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not generate script ideas.', 'error');
    } finally {
      setLoadingScripts(false);
    }
  };

  // Step 3 -> 4: Save script + Direct animated scenes + Save timed project
  const runStepDirectVideo = async () => {
    if (!selectedIdea) return;
    setDirecting(true);
    try {
      // Save real script
      const svScript = await apiRequest<{ id: string }>(`/api/ideas/${selectedIdea.id}/save-script`, {
        method: 'POST',
        body: JSON.stringify({
          title: selectedIdea.title,
          language,
          tone: style,
          target_duration_sec: 30,
          sections: selectedScript?.sections || { main: editedScriptText },
          full_text: editedScriptText,
        }),
      });
      setSavedScriptId(svScript.id);

      // Direct real animated scenes
      const dir = await apiRequest<{ recommended_mood: MusicMood; scenes: ProtoScene[] }>(
        '/api/text-to-video/direct',
        {
          method: 'POST',
          body: JSON.stringify({ raw_text: editedScriptText, aspect_ratio: '9:16', language }),
        },
      );
      const directedScenes = dir.scenes.slice(0, 4).map((sc) => ({
        ...sc,
        world: MOTION_WORLDS.some((mw) => mw.id === sc.world) ? sc.world : 'journey',
        duration_sec: 3.5, // Fast crisp prototype pacing (~14s total!)
      }));
      setScenes(directedScenes);
      if (dir.recommended_mood && dir.recommended_mood !== 'none') setMood(dir.recommended_mood);

      // Save timed project (start_sec..end_sec) so Step 7 Retention maps accurately to exact scene!
      const svProj = await apiRequest<{ id: string }>('/api/text-to-video/save-project', {
        method: 'POST',
        body: JSON.stringify({
          title: selectedIdea.title,
          aspect_ratio: '9:16',
          theme: `prototype|${language}`,
          scenes: directedScenes.map((s) => ({
            title: s.heading,
            narration_text: s.narration,
            duration_sec: s.duration_sec,
          })),
        }),
      });
      setSavedProjectId(svProj.id);
      setStep(4);
      toast.show('Script saved, scenes directed, and timed project created!', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not direct video.', 'error');
    } finally {
      setDirecting(false);
    }
  };

  const togglePlayPreview = async () => {
    if (playingPreview) {
      stopPreviewAudio();
      setPlayingPreview(false);
      return;
    }
    setPlayingPreview(true);
    if (mood !== 'none') {
      const ctx = new AudioContext();
      await ctx.resume();
      previewCtxRef.current = ctx;
      previewSynthRef.current = startMoodSynth(ctx, ctx.destination, mood, 0.42);
    }
  };

  const exportFastWebm = async () => {
    const canvas = canvasRef.current;
    if (!canvas || scenes.length === 0) return;
    stopPreviewAudio();
    setPlayingPreview(false);
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }

    setExporting(true);
    setExportPct(0);
    const w = 480;
    const h = 854;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vStream = canvas.captureStream(15);
    const tracks: MediaStreamTrack[] = [...vStream.getVideoTracks()];
    let aCtx: AudioContext | null = null;
    let synth: MoodPlayer | null = null;
    if (mood !== 'none') {
      aCtx = new AudioContext();
      await aCtx.resume();
      const dest = aCtx.createMediaStreamDestination();
      synth = startMoodSynth(aCtx, dest, mood, 0.45);
      tracks.push(...dest.stream.getAudioTracks());
    }

    const mixed = new MediaStream(tracks);
    const mime =
      ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) =>
        MediaRecorder.isTypeSupported(m),
      ) || 'video/webm';
    const chunks: Blob[] = [];
    const mr = new MediaRecorder(mixed, { mimeType: mime, videoBitsPerSecond: 1_200_000 });
    mr.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    const done = new Promise<Blob>((resolve) => {
      mr.onstop = () => resolve(new Blob(chunks, { type: mime }));
    });
    mr.start(250);

    const totalSec = scenes.reduce((s, x) => s + Math.max(2, x.duration_sec), 0);
    const totalMs = totalSec * 1000;
    const startTs = performance.now();

    await new Promise<void>((resolve) => {
      const tick = (now: number) => {
        const elapsed = now - startTs;
        const globalT = Math.min(1, elapsed / totalMs);
        let acc = 0;
        let idx = scenes.length - 1;
        let localT = 1;
        for (let i = 0; i < scenes.length; i++) {
          const dMs = Math.max(2, scenes[i].duration_sec) * 1000;
          if (elapsed < acc + dMs) {
            idx = i;
            localT = (elapsed - acc) / dMs;
            break;
          }
          acc += dMs;
        }
        const sc = scenes[idx];
        drawMotionSceneFrame(
          ctx,
          w,
          h,
          {
            heading: sc.heading,
            shortCaption: sc.short_caption,
            world: sc.world,
            cameraMotion: sc.camera_motion,
            emotion: 'raw',
            emotionIntensity: 0.55,
            showTextOverlay: showCaptions,
            fastMode: true,
          },
          localT,
          globalT,
          '@CreatorPilotAI',
          true,
          mood !== 'none',
        );
        setExportPct(Math.round(globalT * 100));
        if (elapsed >= totalMs) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    synth?.stop();
    mr.stop();
    vStream.getTracks().forEach((tr) => tr.stop());
    const blob = await done;
    await aCtx?.close().catch(() => {});

    setVideoUrl(URL.createObjectURL(blob));
    setVideoSize(blob.size);
    setExporting(false);
    setExportPct(100);
    toast.show(`Real .webm exported (${(blob.size / (1024 * 1024)).toFixed(2)} MB)!`, 'success');
  };

  // Step 4 -> 5: Generate 6 Platform Variants
  const runStepAdapt = async () => {
    if (!selectedIdea) return;
    setAdapting(true);
    stopPreviewAudio();
    setPlayingPreview(false);
    try {
      const res = await apiRequest<{ items: ProtoVariant[] }>('/api/v2/variants/generate', {
        method: 'POST',
        body: JSON.stringify({
          project_id: savedProjectId,
          script_id: savedScriptId,
          master_title: selectedIdea.title,
          master_text: editedScriptText,
          asset_type: 'video',
          source_style: style,
          language,
        }),
      });
      setVariants(res.items);
      setStep(5);
      toast.show('Adapted into 6 platform-specific versions (TikTok excluded)!', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not adapt variants.', 'error');
    } finally {
      setAdapting(false);
    }
  };

  // Step 5 -> 6: Queue isolated publish jobs (honest manual fallback)
  const runStepQueueAll = async () => {
    setQueueBusy(true);
    try {
      let count = 0;
      for (const v of variants) {
        await apiRequest('/api/v2/publish-jobs', {
          method: 'POST',
          body: JSON.stringify({ variant_id: v.id }),
        });
        count += 1;
      }
      setQueuedCount(count);
      setStep(6);
      toast.show(`Queued ${count} isolated publish jobs (manual fallback ready).`, 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not queue publish jobs.', 'error');
    } finally {
      setQueueBusy(false);
    }
  };

  // Step 7: Map steepest retention drop-off to exact scene
  const runStepAnalyze = async () => {
    const pts = curveText
      .split(/\n+/)
      .map((ln) => ln.trim().split(/[:,\s]+/).map(Number))
      .filter((p) => p.length >= 2 && !Number.isNaN(p[0]) && !Number.isNaN(p[1]))
      .map(([second_offset, retention_pct]) => ({ second_offset, retention_pct }));
    if (pts.length < 2) {
      toast.show('Enter at least 2 points like 0:100', 'error');
      return;
    }
    setAnalyzing(true);
    try {
      const res = await apiRequest<ProtoRetention>('/api/v2/retention/analyze', {
        method: 'POST',
        body: JSON.stringify({
          project_id: savedProjectId,
          platform_code: 'youtube',
          data_source: 'manual_entry',
          curve_points: pts,
        }),
      });
      setRetentionResult(res);
      toast.show('Drop-off mapped to exact weak scene!', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not analyze retention.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const applyLessonAndLoop = () => {
    if (retentionResult?.next_video_lesson) {
      setCarryOverLesson(retentionResult.next_video_lesson);
    }
    setStep(1);
    toast.show('Lesson carried forward into your next video!', 'success');
  };

  return (
    <div className={embedded ? 'space-y-6' : 'min-h-screen bg-canvas text-ink'}>
      {!embedded && (
        <header className="sticky top-0 z-30 h-16 bg-surface border-b border-line px-4 sm:px-8 flex items-center justify-between">
          <Link to="/"><Logo /></Link>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to="/app/home"><Button size="sm" variant="outline">Open Full Studio</Button></Link>
            ) : (
              <Button size="sm" loading={authBusy} onClick={ensureDemoSession}>
                Launch Demo Workspace
              </Button>
            )}
          </div>
        </header>
      )}

      <div className={embedded ? 'space-y-6' : 'max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6'}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <Badge tone="primary">Working End-to-End Prototype</Badge>
              <Badge tone="secondary">Live FastAPI + SQLite</Badge>
              {user && <Badge tone="success">Signed in: {user.full_name || user.email}</Badge>}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Try the Complete 7-Step CreatorPilot AI Loop
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Click straight from choosing a topic → generating an idea &amp; script → playing/exporting a real `.webm` video → adapting for 6 platforms → mapping retention drop-off to the exact weak scene.
            </p>
          </div>
        </div>

        {/* 7-Step Stepper */}
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {STEP_META.map((s) => {
            const Icon = s.icon;
            const active = s.num === step;
            const done = s.num < step;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (done || (s.num <= 1)) setStep(s.num);
                }}
                className={`rounded-control border px-2 py-2.5 text-center transition-colors ${
                  active
                    ? 'bg-primary text-white border-primary'
                    : done
                      ? 'bg-success-soft/70 text-success border-success/25 hover:bg-success-soft'
                      : 'bg-surface text-ink-muted border-line cursor-default'
                }`}
              >
                <div className="flex items-center justify-center gap-1 mb-0.5">
                  {done ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                </div>
                <p className="text-[11px] font-semibold truncate">{s.num}. {s.title}</p>
              </button>
            );
          })}
        </div>

        {carryOverLesson && step === 1 && (
          <div className="rounded-card border border-success/30 bg-success-soft/60 px-4 py-3 text-xs text-ink">
            <strong>Improvement loop active!</strong> Lesson from your last video will be applied automatically in Step 3: <em>“{carryOverLesson}”</em>
          </div>
        )}

        {/* STEP 1: DISCOVER */}
        {step === 1 && (
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-ink">Step 1 — Pick Your Topic, Audience &amp; Language</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Start without knowing everything. If you aren’t signed in yet, clicking Next automatically starts a real local demo workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
                  className={`px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
                    topic === t ? 'bg-primary text-white border-primary' : 'bg-canvas border-line text-ink-secondary hover:text-ink'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input label="Chosen topic" value={topic} onChange={(e) => setTopic(e.target.value)} />
              <Input label="Target audience" value={audience} onChange={(e) => setAudience(e.target.value)} />
              <Select label="Language" value={language} onChange={(e) => setLanguage(e.target.value as any)}>
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="hinglish">Hinglish</option>
              </Select>
              <Select label="Content style (carried to all 6 platforms)" value={style} onChange={(e) => setStyle(e.target.value)}>
                <option value="Educational">Educational</option>
                <option value="Humorous">Humorous</option>
                <option value="Storytelling">Storytelling</option>
                <option value="Conversational">Conversational</option>
                <option value="Professional">Professional</option>
              </Select>
            </div>
            <div className="flex justify-end">
              <Button size="lg" loading={authBusy || generatingIdeas} onClick={runStepIdeas}>
                Generate Ideas <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 2: PICK IDEA */}
        {step === 2 && (
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-ink">Step 2 — Pick One Idea (AI-Suggested)</h2>
                <p className="text-xs text-ink-secondary">Generated 30 ideas in the real database — showing 6 here. Click one to write its script.</p>
              </div>
              <Badge tone="warning">AI-suggested · no guaranteed virality</Badge>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              {ideas.map((idea) => (
                <button
                  key={idea.id}
                  type="button"
                  disabled={loadingScripts}
                  onClick={() => runStepScripts(idea)}
                  className="text-left rounded-card border border-line bg-canvas/50 hover:border-primary hover:bg-primary-soft/30 p-4 space-y-1.5 transition-colors"
                >
                  <div className="flex gap-1.5">
                    <Badge tone="primary">{idea.style}</Badge>
                    <Badge tone="neutral">{idea.estimated_duration}</Badge>
                  </div>
                  <p className="text-sm font-semibold text-ink">{idea.title}</p>
                  <p className="text-xs text-ink-secondary line-clamp-2">{idea.opening_hook}</p>
                </button>
              ))}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" /> Back to Discover
            </Button>
          </Card>
        )}

        {/* STEP 3: SCRIPT */}
        {step === 3 && (
          <Card className="p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-ink">Step 3 — Choose &amp; Edit Script ({language.toUpperCase()})</h2>
              <p className="text-xs text-ink-secondary">Selected idea: <strong>{selectedIdea?.title}</strong></p>
            </div>
            <div className="flex flex-wrap gap-2">
              {scripts.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setSelectedScript(sc);
                    setEditedScriptText(
                      Object.entries(sc.sections).filter(([, v]) => v).map(([k, v]) => `${k.toUpperCase()}\n${v}`).join('\n\n'),
                    );
                  }}
                  className={`px-3 py-1.5 rounded-full border text-xs font-medium ${
                    selectedScript?.id === sc.id ? 'bg-primary text-white border-primary' : 'bg-canvas border-line text-ink-secondary'
                  }`}
                >
                  {sc.angle}
                </button>
              ))}
            </div>
            <Textarea
              label="Editable script text"
              value={editedScriptText}
              onChange={(e) => setEditedScriptText(e.target.value)}
              className="min-h-[190px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                <ArrowLeft className="h-4 w-4" /> Change idea
              </Button>
              <Button size="lg" loading={directing} onClick={runStepDirectVideo}>
                Save Script &amp; Direct Animated Video <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 4: ANIMATED VIDEO + EXPORT */}
        {step === 4 && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-ink">Step 4 — Animated Video Preview &amp; Export</h2>
                <p className="text-xs text-ink-secondary">Every scene stores exact `start_sec`–`end_sec` timings in the database for retention mapping in Step 7.</p>
              </div>
              <Badge tone="success">Fast 480p · 15 FPS (.webm)</Badge>
            </div>

            <div className="grid md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-5 flex flex-col items-center rounded-card bg-ink p-3 border border-line">
                <canvas ref={canvasRef} className="max-h-[340px] w-auto rounded-[10px]" />
                <div className="flex flex-wrap gap-2 mt-3">
                  <Button size="sm" variant="outline" onClick={togglePlayPreview}>
                    {playingPreview ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {playingPreview ? 'Stop preview' : 'Instant Play (0s wait)'}
                  </Button>
                </div>
              </div>

              <div className="md:col-span-7 space-y-4">
                <div className="space-y-2">
                  {scenes.map((sc, i) => {
                    const start = scenes.slice(0, i).reduce((sum, x) => sum + x.duration_sec, 0);
                    const end = start + sc.duration_sec;
                    return (
                      <div key={i} className="rounded-control border border-line bg-canvas/50 p-3 text-xs space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-ink">Scene {i + 1}: {sc.heading}</span>
                          <Badge tone="neutral">{start.toFixed(1)}s–{end.toFixed(1)}s · {sc.world}</Badge>
                        </div>
                        <p className="text-ink-secondary">{sc.short_caption}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <Select label="Matched mood music" value={mood} onChange={(e) => { stopPreviewAudio(); setMood(e.target.value as MusicMood); }}>
                    {MUSIC_MOODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </Select>
                  <label className="flex items-center gap-2 text-xs text-ink pt-6 cursor-pointer">
                    <input type="checkbox" checked={showCaptions} onChange={(e) => setShowCaptions(e.target.checked)} className="rounded border-line text-primary" />
                    Show short captions
                  </label>
                </div>

                {exporting && <ProgressBar value={exportPct} />}

                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" loading={exporting} onClick={exportFastWebm}>
                    <Download className="h-4 w-4" /> Export real .webm (~14s)
                  </Button>
                  <Button loading={adapting} onClick={runStepAdapt}>
                    Next: Adapt for 6 Platforms <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>

                {videoUrl && (
                  <div className="rounded-control border border-success/30 bg-success-soft/40 p-3 space-y-2">
                    <p className="text-xs font-semibold text-success">
                      Exported! {(videoSize / (1024 * 1024)).toFixed(2)} MB .webm ready
                    </p>
                    <video src={videoUrl} controls className="w-full max-h-48 rounded-[8px] bg-black" />
                    <a href={videoUrl} download="creatorpilot-prototype.webm" className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-1">
                      <Download className="h-3.5 w-3.5" /> Download .webm file
                    </a>
                  </div>
                )}
              </div>
            </div>
          </Card>
        )}

        {/* STEP 5: 6 PLATFORM VARIANTS */}
        {step === 5 && (
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-ink">Step 5 — Adapted for 6 Platforms (TikTok Excluded)</h2>
                <p className="text-xs text-ink-secondary">Your <strong>{style}</strong> voice is adapted for each platform’s format and audience — with transparent reasons.</p>
              </div>
              <Badge tone="secondary">6 real DB variants</Badge>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              {variants.map((v) => (
                <div key={v.id} className="rounded-control border border-line bg-canvas/50 p-3.5 text-xs space-y-1.5">
                  <div className="flex gap-1.5">
                    <Badge tone="primary">{v.platform_code.replace('_', ' ')}</Badge>
                    <Badge tone="neutral">{v.aspect_ratio}</Badge>
                  </div>
                  <p className="font-semibold text-ink">{v.title}</p>
                  <p className="text-ink-secondary line-clamp-2">{v.caption}</p>
                  <p className="text-primary">{v.hashtags.join(' ')}</p>
                  <p className="text-[11px] text-ink-muted italic">{v.adaptation_reason}</p>
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <Button variant="ghost" size="sm" onClick={() => setStep(4)}>
                <ArrowLeft className="h-4 w-4" /> Back to Video
              </Button>
              <Button size="lg" loading={queueBusy} onClick={runStepQueueAll}>
                Queue All 6 &amp; Share <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 6: PUBLISH & SHARE */}
        {step === 6 && (
          <Card className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-success shrink-0 mt-0.5" />
              <div>
                <h2 className="text-lg font-semibold text-ink">Step 6 — Ready to Publish &amp; Share ({queuedCount} Jobs Queued)</h2>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Stored honestly as <strong>ready_manual</strong> (official OAuth APIs are not configured yet — never fakes “published”!). Open Share Sheet or visit <strong>6-App Hub → Publish Queue</strong> to confirm after posting.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setShareOpen(true)}>
                <Share2 className="h-4 w-4" /> Open Share Sheet (WhatsApp / X / LinkedIn / FB)
              </Button>
              <Link to="/app/publish-hub">
                <Button variant="outline">View Publish Queue</Button>
              </Link>
              <Button variant="secondary" onClick={() => setStep(7)}>
                Next: Test Retention Fix Loop <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        )}

        {/* STEP 7: ANALYZE RETENTION -> WEAK SCENE FIX */}
        {step === 7 && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-ink">Step 7 — Retention Drop-Off → Exact Scene Fix</h2>
                <p className="text-xs text-ink-secondary">
                  Uses the real timed scenes saved in Step 4. Below is a <strong>sample walkthrough curve</strong> — replace it with your real YouTube Studio retention data anytime.
                </p>
              </div>
              <Badge tone="warning">Sample walkthrough curve</Badge>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              <div className="space-y-3">
                <Textarea
                  label="Retention curve (second:percent)"
                  value={curveText}
                  onChange={(e) => setCurveText(e.target.value)}
                  className="min-h-[140px] font-mono text-xs"
                />
                <Button loading={analyzing} onClick={runStepAnalyze} className="w-full">
                  <TrendingDown className="h-4 w-4" /> Find Weakest Scene &amp; Fix
                </Button>
              </div>

              <div className="space-y-3">
                {retentionResult ? (
                  <div className="rounded-card border border-primary/30 bg-primary-soft/35 p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="success">{retentionResult.insight_level} insight</Badge>
                      <Badge tone="error">-{retentionResult.steepest_drop_pct}% drop at {retentionResult.steepest_drop_second}s</Badge>
                    </div>
                    <p className="text-sm font-semibold text-ink">
                      Weakest scene: {retentionResult.weak_scene_title || 'Opening section'}
                    </p>
                    <p className="text-ink leading-relaxed">{retentionResult.suggested_fix}</p>
                    <div className="rounded-[8px] bg-surface border border-line p-2.5">
                      <strong>Reusable lesson:</strong> {retentionResult.next_video_lesson}
                    </div>
                    <Button size="sm" onClick={applyLessonAndLoop}>
                      <RotateCcw className="h-3.5 w-3.5" /> Apply Fix &amp; Start Next Video
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-card border border-dashed border-line bg-canvas/50 p-6 text-center text-xs text-ink-muted">
                    Click <strong>“Find Weakest Scene &amp; Fix”</strong> to run the real backend drop-off mapper against your Step 4 scenes.
                  </div>
                )}
              </div>
            </div>
          </Card>
        )}
      </div>

      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={selectedIdea?.title || 'CreatorPilot AI Short'}
        text={editedScriptText.slice(0, 220) || 'Created with CreatorPilot AI'}
        hashtags={['#Shorts', '#CreatorPilot']}
        videoBlobUrl={videoUrl}
      />
    </div>
  );
}
