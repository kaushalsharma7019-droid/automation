import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Camera,
  Check,
  Copy,
  Download,
  FileText,
  Film,
  FolderPlus,
  Heart,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Text,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, Select, Skeleton } from '../../components/ui';
import { WorkflowChain } from '../../components/ui/WorkflowChain';
import type { IdeaItem } from './IdeasPage';

interface ScriptConcept {
  id: string;
  angle: string;
  format_tag: string;
  estimated_duration: string;
  language: string;
  hook: string;
  sections: Record<string, string>;
  pacing_note: string;
  virality_note: string;
}

interface TextVideoScene {
  order_index: number;
  time_range: string;
  duration_sec: number;
  title: string;
  narration_text: string;
  on_screen_text: string;
  subtitle_text: string;
  visual_direction: string;
  text_to_video_prompt: string;
  transition: string;
  audio_note: string;
}

interface TextVideoPlan {
  mode: string;
  render_status: string;
  honesty_notice: string;
  license_reminder: string;
  idea_title: string;
  format_type: string;
  aspect_ratio: string;
  language: string;
  estimated_total_sec: number;
  thumbnail_text_prompt: string;
  scenes: TextVideoScene[];
  plain_text: string;
}

export function IdeaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [idea, setIdea] = useState<IdeaItem | null>(null);
  const [linkedScripts, setLinkedScripts] = useState<Array<{ id: string; title: string; language: string; tone: string }>>([]);
  const [trendingMessage, setTrendingMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'scripts' | 'text-video'>('scripts');

  // Viral-style script concepts state
  const [scriptLang, setScriptLang] = useState<'en' | 'hi' | 'hinglish'>('en');
  const [scriptDuration, setScriptDuration] = useState(60);
  const [scriptIdeas, setScriptIdeas] = useState<ScriptConcept[]>([]);
  const [loadingScripts, setLoadingScripts] = useState(false);
  const [savingScriptId, setSavingScriptId] = useState<string | null>(null);

  // Text-only video blueprint state
  const [selectedScript, setSelectedScript] = useState<ScriptConcept | null>(null);
  const [vidFormat, setVidFormat] = useState('faceless');
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9' | '1:1'>('9:16');
  const [vidDuration, setVidDuration] = useState(60);
  const [textPlan, setTextPlan] = useState<TextVideoPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [savingProject, setSavingProject] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    try {
      const res = await apiRequest<{
        idea: IdeaItem;
        linked_scripts: Array<{ id: string; title: string; language: string; tone: string }>;
        script_ideas_preview: ScriptConcept[];
        trending_status: { enabled: boolean; message: string };
      }>(`/api/ideas/${id}`);
      setIdea(res.idea);
      setLinkedScripts(res.linked_scripts);
      setScriptIdeas(res.script_ideas_preview);
      setTrendingMessage(res.trending_status.message);
    } catch (err: any) {
      toast.show(err?.message || 'Idea not found.', 'error');
      navigate('/app/ideas');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const copyText = async (text: string, key: string, label = 'Copied to clipboard.') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
      toast.show(label, 'success');
    } catch {
      toast.show('Could not copy text. Select and copy manually.', 'error');
    }
  };

  const toggleSave = async (makeFav?: boolean) => {
    if (!idea) return;
    try {
      const updated = await apiRequest<IdeaItem>(`/api/ideas/${idea.id}/save`, {
        method: 'POST',
        body: JSON.stringify(
          makeFav
            ? { saved: true, is_favourite: !idea.is_favourite }
            : { saved: !idea.is_saved, is_favourite: !idea.is_saved ? idea.is_favourite : false },
        ),
      });
      setIdea(updated);
    } catch (err: any) {
      toast.show(err?.message || 'Could not update idea.', 'error');
    }
  };

  const handleRefreshScripts = async () => {
    if (!idea) return;
    setLoadingScripts(true);
    try {
      const res = await apiRequest<{ script_ideas: ScriptConcept[] }>(`/api/ideas/${idea.id}/script-ideas`, {
        method: 'POST',
        body: JSON.stringify({
          language: scriptLang,
          target_duration_sec: scriptDuration,
          style: idea.style,
        }),
      });
      setScriptIdeas(res.script_ideas);
      toast.show(`Generated ${res.script_ideas.length} viral-style script concepts.`, 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not refresh script ideas.', 'error');
    } finally {
      setLoadingScripts(false);
    }
  };

  const handleSaveScript = async (
    sc: ScriptConcept,
    redirectTo?: 'text-to-video' | 'video-studio',
  ) => {
    if (!idea) return;
    setSavingScriptId(sc.id);
    try {
      const saved = await apiRequest<{ id: string; title: string; language: string; tone: string }>(
        `/api/ideas/${idea.id}/save-script`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: `${idea.title} — ${sc.angle}`,
            language: sc.language as 'en' | 'hi' | 'hinglish',
            tone: idea.style,
            target_duration_sec: scriptDuration,
            sections: sc.sections,
          }),
        },
      );
      setLinkedScripts((prev) => [saved, ...prev]);
      if (redirectTo) {
        toast.show(
          redirectTo === 'text-to-video'
            ? 'Script saved! Opening Text to Animated Video…'
            : 'Script saved! Loading into Video Studio teleprompter…',
          'success',
        );
        navigate(`/app/${redirectTo}?scriptId=${encodeURIComponent(saved.id)}`);
        return;
      }
      toast.show('Saved to your Script Workspace.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not save script.', 'error');
    } finally {
      setSavingScriptId(null);
    }
  };

  const handleGenerateTextVideo = async (fromScript?: ScriptConcept | null) => {
    if (!idea) return;
    const chosen = fromScript !== undefined ? fromScript : selectedScript;
    if (fromScript) {
      setSelectedScript(fromScript);
      setActiveTab('text-video');
    }
    setLoadingPlan(true);
    try {
      const plan = await apiRequest<TextVideoPlan>(`/api/ideas/${idea.id}/text-video-plan`, {
        method: 'POST',
        body: JSON.stringify({
          language: (chosen?.language || scriptLang) as 'en' | 'hi' | 'hinglish',
          format_type: vidFormat,
          aspect_ratio: aspectRatio,
          target_duration_sec: vidDuration,
          script_angle: chosen?.angle || null,
          script_hook: chosen?.hook || idea.opening_hook,
          script_body: chosen?.sections?.main || idea.topic_description,
        }),
      });
      setTextPlan(plan);
      toast.show('Text-only video generation plan ready.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not generate text video plan.', 'error');
    } finally {
      setLoadingPlan(false);
    }
  };

  // Auto-generate an initial text-only video plan when user switches to that tab
  useEffect(() => {
    if (activeTab === 'text-video' && !textPlan && idea && !loadingPlan) {
      handleGenerateTextVideo(selectedScript);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, idea]);

  const handleDownloadTxt = () => {
    if (!textPlan || !idea) return;
    const blob = new Blob([textPlan.plain_text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${idea.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-text-video-plan.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.show('Downloaded text-only video plan (.txt).', 'success');
  };

  const handleSaveAsProject = async () => {
    if (!idea || !textPlan) return;
    setSavingProject(true);
    try {
      await apiRequest(`/api/ideas/${idea.id}/save-project`, {
        method: 'POST',
        body: JSON.stringify({
          title: `${idea.title} (Text Blueprint)`,
          format_type: textPlan.format_type,
          aspect_ratio: textPlan.aspect_ratio,
          scenes: textPlan.scenes,
        }),
      });
      toast.show('Saved to My Projects as a text-only blueprint.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not save project.', 'error');
    } finally {
      setSavingProject(false);
    }
  };

  if (loading || !idea) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkflowChain activeStep="text" activeScriptId={linkedScripts[0]?.id} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/app/ideas" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back to Ideas
        </Link>
        <div className="flex items-center gap-2">
          <Button size="sm" variant={idea.is_saved ? 'primary' : 'outline'} onClick={() => toggleSave(false)}>
            {idea.is_saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            {idea.is_saved ? 'Saved' : 'Save idea'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => toggleSave(true)}>
            <Heart className={`h-4 w-4 ${idea.is_favourite ? 'fill-error text-error' : ''}`} />
            {idea.is_favourite ? 'Favourited' : 'Favourite'}
          </Button>
        </div>
      </div>

      {/* Idea Summary Card */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="warning">AI-generated suggestion</Badge>
          <Badge tone="primary">{idea.style}</Badge>
          <Badge tone="neutral">{idea.suggested_platform}</Badge>
          <Badge tone="neutral">{idea.estimated_duration}</Badge>
          <Badge tone="neutral">{idea.difficulty}</Badge>
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{idea.title}</h1>
          <p className="text-sm text-ink-secondary mt-2 leading-relaxed">{idea.topic_description}</p>
        </div>
        <div className="grid sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-control border border-line bg-canvas/60 p-3 text-xs">
            <span className="text-ink-muted block mb-0.5">Opening hook</span>
            <p className="font-medium text-ink">{idea.opening_hook}</p>
          </div>
          <div className="rounded-control border border-line bg-canvas/60 p-3 text-xs">
            <span className="text-ink-muted block mb-0.5">Target audience</span>
            <p className="font-medium text-ink">{idea.target_audience}</p>
          </div>
          <div className="rounded-control border border-line bg-canvas/60 p-3 text-xs">
            <span className="text-ink-muted block mb-0.5">Thumbnail text concept</span>
            <p className="font-medium text-ink">{idea.thumbnail_concept || 'Minimal headline + high-contrast visual'}</p>
          </div>
        </div>
        {linkedScripts.length > 0 && (
          <div className="pt-2 border-t border-line flex flex-wrap items-center gap-2 text-xs">
            <span className="text-ink-muted font-medium">Saved scripts from this idea:</span>
            {linkedScripts.map((ls) => (
              <Link key={ls.id} to="/app/scripts" className="text-primary font-medium hover:underline">
                {ls.title}
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Tabs: Script Ideas vs Text-Only Video Generation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('scripts')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-control text-sm font-medium transition-colors ${
            activeTab === 'scripts'
              ? 'bg-primary text-white'
              : 'bg-surface border border-line text-ink-secondary hover:text-ink'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Viral-Style Script Ideas ({scriptIdeas.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('text-video')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-control text-sm font-medium transition-colors ${
            activeTab === 'text-video'
              ? 'bg-primary text-white'
              : 'bg-surface border border-line text-ink-secondary hover:text-ink'
          }`}
        >
          <Text className="h-4 w-4" />
          Text-Only Video Generation Plan
        </button>
      </div>

      {/* TAB 1: Viral-Style Script Ideas */}
      {activeTab === 'scripts' && (
        <div className="space-y-5">
          <div className="flex items-start gap-2.5 rounded-card border border-warning/30 bg-warning-soft p-3.5 text-xs text-ink leading-relaxed">
            <ShieldAlert className="h-4 w-4 text-warning shrink-0 mt-0.5" />
            <span>
              <strong>Transparency:</strong> {trendingMessage} Always replace example placeholders with real facts or personal observations before publishing.
            </span>
          </div>

          <Card className="flex flex-wrap items-end gap-3">
            <div className="w-40">
              <Select label="Language" value={scriptLang} onChange={(e) => setScriptLang(e.target.value as any)}>
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="hinglish">Hinglish</option>
              </Select>
            </div>
            <div className="w-40">
              <Select label="Target duration" value={scriptDuration} onChange={(e) => setScriptDuration(Number(e.target.value))}>
                <option value={30}>30 seconds</option>
                <option value={60}>60 seconds</option>
                <option value={90}>90 seconds</option>
                <option value={180}>3 minutes</option>
              </Select>
            </div>
            <Button loading={loadingScripts} onClick={handleRefreshScripts}>
              <RefreshCw className="h-4 w-4" /> Generate script ideas
            </Button>
          </Card>

          <div className="space-y-4">
            {scriptIdeas.map((sc) => {
              const fullText = Object.entries(sc.sections)
                .map(([k, v]) => `[${k.toUpperCase()}]\n${v}`)
                .join('\n\n');
              return (
                <Card key={sc.id} className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge tone="secondary">{sc.format_tag}</Badge>
                        <Badge tone="neutral">{sc.estimated_duration}</Badge>
                        <Badge tone="neutral">{sc.language.toUpperCase()}</Badge>
                      </div>
                      <h2 className="text-base font-semibold text-ink">{sc.angle}</h2>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => copyText(`${sc.angle}\n\n${fullText}`, sc.id, 'Script copied.')}
                      >
                        {copiedKey === sc.id ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                        Copy
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={savingScriptId === sc.id}
                        onClick={() => handleSaveScript(sc)}
                      >
                        <FileText className="h-3.5 w-3.5" /> Save script
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={savingScriptId === sc.id}
                        onClick={() => handleSaveScript(sc, 'video-studio')}
                      >
                        <Camera className="h-3.5 w-3.5" /> Record video
                      </Button>
                      <Button
                        size="sm"
                        loading={savingScriptId === sc.id}
                        onClick={() => handleSaveScript(sc, 'text-to-video')}
                      >
                        <Film className="h-3.5 w-3.5" /> Next: Animate video
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleGenerateTextVideo(sc)}>
                        <Text className="h-3.5 w-3.5" /> Text blueprint
                      </Button>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-3 text-xs">
                    {Object.entries(sc.sections).map(([secKey, secVal]) => (
                      <div key={secKey} className="rounded-control border border-line bg-canvas/50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-primary mb-1">{secKey}</p>
                        <p className="text-ink leading-relaxed">{secVal}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-line text-[11px] text-ink-secondary">
                    <span><strong>Pacing cue:</strong> {sc.pacing_note}</span>
                    <span className="text-ink-muted">{sc.virality_note}</span>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Text-Only Video Generation Plan */}
      {activeTab === 'text-video' && (
        <div className="space-y-5">
          <div className="rounded-card border border-primary/20 bg-primary-soft/50 p-3.5 text-xs text-ink leading-relaxed">
            <strong>Text-only video generation mode:</strong> This view presents your complete video generation blueprint purely as structured text (timestamps, voiceover narration, overlays, visual directions, and copyable AI text-to-video prompts). No video file is rendered until FFmpeg or an external video provider is configured.
          </div>

          <Card className="flex flex-wrap items-end gap-3">
            <div className="w-44">
              <Select label="Format" value={vidFormat} onChange={(e) => setVidFormat(e.target.value)}>
                <option value="faceless">Faceless explainer</option>
                <option value="talking_head">Talking-head</option>
                <option value="slide_lesson">Slide lesson</option>
                <option value="tutorial">Tutorial / screen</option>
                <option value="podcast">Podcast clip</option>
              </Select>
            </div>
            <div className="w-32">
              <Select label="Aspect ratio" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value as any)}>
                <option value="9:16">9:16 Vertical</option>
                <option value="16:9">16:9 Wide</option>
                <option value="1:1">1:1 Square</option>
              </Select>
            </div>
            <div className="w-36">
              <Select label="Duration" value={vidDuration} onChange={(e) => setVidDuration(Number(e.target.value))}>
                <option value={30}>~30 seconds</option>
                <option value={60}>~60 seconds</option>
                <option value={90}>~90 seconds</option>
                <option value={180}>~3 minutes</option>
              </Select>
            </div>
            <Button loading={loadingPlan} onClick={() => handleGenerateTextVideo(selectedScript)}>
              <RefreshCw className="h-4 w-4" /> Rebuild text plan
            </Button>
          </Card>

          {selectedScript && (
            <p className="text-xs text-ink-secondary">
              Using script angle: <strong className="text-ink">{selectedScript.angle}</strong>{' '}
              <button type="button" onClick={() => setSelectedScript(null)} className="text-primary hover:underline ml-1">
                Clear
              </button>
            </p>
          )}

          {loadingPlan || !textPlan ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge tone="neutral">Mode: Text-only blueprint</Badge>
                  <Badge tone="neutral">Render status: Not rendered</Badge>
                  <Badge tone="neutral">~{textPlan.estimated_total_sec}s · {textPlan.aspect_ratio}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => copyText(textPlan.plain_text, 'full-plan', 'Full text video plan copied.')}>
                    {copiedKey === 'full-plan' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy all text
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleDownloadTxt}>
                    <Download className="h-3.5 w-3.5" /> Download .txt
                  </Button>
                  <Button size="sm" loading={savingProject} onClick={handleSaveAsProject}>
                    <FolderPlus className="h-3.5 w-3.5" /> Save to Projects
                  </Button>
                </div>
              </div>

              {/* Structured Scene-by-Scene Text Blueprint */}
              <div className="space-y-3">
                {textPlan.scenes.map((scene) => (
                  <Card key={scene.order_index} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="h-6 w-6 rounded-full bg-primary-soft text-primary text-xs font-semibold flex items-center justify-center">
                          {scene.order_index}
                        </span>
                        <h3 className="text-sm font-semibold text-ink">{scene.title}</h3>
                        <Badge tone="neutral">{scene.time_range}</Badge>
                      </div>
                      <span className="text-[11px] text-ink-muted">Transition: {scene.transition}</span>
                    </div>

                    <div className="grid md:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-control bg-canvas/60 border border-line p-3 space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Narration / Voiceover (Text)</p>
                        <p className="text-ink leading-relaxed">{scene.narration_text}</p>
                      </div>
                      <div className="rounded-control bg-canvas/60 border border-line p-3 space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">On-Screen Text Overlay</p>
                        <p className="font-medium text-ink">{scene.on_screen_text}</p>
                        <p className="text-ink-muted mt-1">Subtitle: {scene.subtitle_text}</p>
                      </div>
                      <div className="rounded-control bg-canvas/60 border border-line p-3 space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Visual Direction (Plain Text)</p>
                        <p className="text-ink-secondary leading-relaxed">{scene.visual_direction}</p>
                      </div>
                      <div className="rounded-control bg-primary-soft/40 border border-primary/20 p-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">Text-to-Video Prompt</p>
                          <button
                            type="button"
                            onClick={() => copyText(scene.text_to_video_prompt, `prompt-${scene.order_index}`, 'Prompt copied.')}
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            {copiedKey === `prompt-${scene.order_index}` ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <p className="text-ink leading-relaxed">{scene.text_to_video_prompt}</p>
                      </div>
                    </div>
                    <p className="text-[11px] text-ink-muted"><strong>Audio note:</strong> {scene.audio_note}</p>
                  </Card>
                ))}
              </div>

              {/* Plain text preview box */}
              <Card className="space-y-2">
                <p className="text-xs font-semibold text-ink">Plain-text blueprint (ready to paste anywhere)</p>
                <pre className="text-xs text-ink-secondary bg-canvas border border-line rounded-control p-4 overflow-x-auto whitespace-pre-wrap leading-relaxed font-mono">
                  {textPlan.plain_text}
                </pre>
                <p className="text-[11px] text-ink-muted">{textPlan.license_reminder}</p>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
