import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Heart,
  Lightbulb,
  RefreshCw,
  Search,
  Sparkles,
  ThumbsDown,
  Undo2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, EmptyState, Input, Select, Skeleton } from '../../components/ui';
import { WorkflowChain } from '../../components/ui/WorkflowChain';

export interface IdeaItem {
  id: string;
  title: string;
  topic_description: string;
  target_audience: string;
  value_rationale: string;
  recommended_format: string;
  suggested_platform: string;
  opening_hook: string;
  estimated_duration: string;
  difficulty: string;
  style: string;
  required_resources: string[];
  thumbnail_concept: string;
  follow_up_topics: string[];
  data_label: string;
  status: string;
  is_saved: boolean;
  is_favourite: boolean;
  notes: string;
  created_at: string;
}

interface IdeasResponse {
  items: IdeaItem[];
  styles: string[];
  counts: { active: number; saved: number; favourites: number; rejected: number };
  ai_provider_mode: string;
  trending_status: { enabled: boolean; message: string };
}

export function IdeasPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [data, setData] = useState<IdeasResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const [filter, setFilter] = useState<'all' | 'saved' | 'favourites' | 'rejected'>('all');
  const [styleFilter, setStyleFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Generation controls
  const [topic, setTopic] = useState('');
  const [genStyle, setGenStyle] = useState('Educational');
  const [genPlatform, setGenPlatform] = useState('');

  const loadIdeas = useCallback(async () => {
    try {
      const params = new URLSearchParams({ filter });
      if (styleFilter !== 'All') params.set('style', styleFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await apiRequest<IdeasResponse>(`/api/ideas?${params.toString()}`);
      setData(res);
    } catch (err: any) {
      toast.show(err?.message || 'Could not load ideas.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, styleFilter, search, toast]);

  useEffect(() => {
    loadIdeas();
  }, [loadIdeas]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await apiRequest<{ generated_count: number; source_mode: string }>('/api/ideas/generate', {
        method: 'POST',
        body: JSON.stringify({
          topic: topic.trim() || null,
          style: genStyle,
          platform: genPlatform.trim() || null,
          count: 30,
        }),
      });
      toast.show(
        `Generated ${res.generated_count} personalized ideas (${res.source_mode === 'ai_claude' ? 'Claude API' : 'transparent template engine'}). Click any idea to open script & text-only video plans.`,
        'success',
      );
      setFilter('all');
      await loadIdeas();
    } catch (err: any) {
      toast.show(err?.message || 'Failed to generate ideas.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const toggleSave = async (idea: IdeaItem) => {
    try {
      const updated = await apiRequest<IdeaItem>(`/api/ideas/${idea.id}/save`, {
        method: 'POST',
        body: JSON.stringify({
          saved: !idea.is_saved,
          is_favourite: !idea.is_saved ? idea.is_favourite : false,
        }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((x) => (x.id === idea.id ? updated : x)),
            }
          : prev,
      );
      loadIdeas();
    } catch (err: any) {
      toast.show(err?.message || 'Could not update saved state.', 'error');
    }
  };

  const toggleFavourite = async (idea: IdeaItem) => {
    try {
      const updated = await apiRequest<IdeaItem>(`/api/ideas/${idea.id}/save`, {
        method: 'POST',
        body: JSON.stringify({ saved: true, is_favourite: !idea.is_favourite }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((x) => (x.id === idea.id ? updated : x)),
            }
          : prev,
      );
      loadIdeas();
    } catch (err: any) {
      toast.show(err?.message || 'Could not update favourite.', 'error');
    }
  };

  const toggleReject = async (idea: IdeaItem) => {
    try {
      await apiRequest<IdeaItem>(`/api/ideas/${idea.id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ rejected: idea.status !== 'rejected' }),
      });
      toast.show(idea.status === 'rejected' ? 'Idea restored.' : 'Idea moved to rejected.', 'info');
      loadIdeas();
    } catch (err: any) {
      toast.show(err?.message || 'Action failed.', 'error');
    }
  };

  const styles = data?.styles || ['Educational', 'Conversational', 'Storytelling', 'Professional', 'Entertaining', 'Documentary', 'Informative', 'Inspirational', 'Humorous'];

  return (
    <div className="space-y-6">
      <WorkflowChain activeStep="idea" />
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge tone="warning">AI-generated suggestions</Badge>
            <Badge tone="neutral">
              {data?.ai_provider_mode === 'live' ? 'Claude API connected' : 'Transparent rule-based generator'}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Content Idea Generator</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Generate 30 tailored ideas at once. Click any idea to open it for viral-style script concepts and a text-only video generation plan.
          </p>
        </div>
      </div>

      {/* Honest Trend Notice (SRD FR-IDEA-6) */}
      {data && !data.trending_status.enabled && (
        <div className="rounded-card border border-line bg-canvas px-4 py-3 text-xs text-ink-secondary">
          <strong className="text-ink">Live trends status:</strong> {data.trending_status.message}
        </div>
      )}

      {/* Generator Bar */}
      <Card>
        <form onSubmit={handleGenerate} className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <Input
              label="Focus topic (optional — uses your onboarding profile if blank)"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Space technology, Indian cooking, study tips"
            />
          </div>
          <div className="sm:col-span-3">
            <Select label="Style" value={genStyle} onChange={(e) => setGenStyle(e.target.value)}>
              {styles.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Platform (opt.)"
              value={genPlatform}
              onChange={(e) => setGenPlatform(e.target.value)}
              placeholder="YouTube Shorts"
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" loading={generating} className="w-full">
              <Sparkles className="h-4 w-4" />
              Generate 30
            </Button>
          </div>
        </form>
      </Card>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'all', label: `All (${data?.counts.active ?? 0})` },
            { key: 'saved', label: `Saved (${data?.counts.saved ?? 0})` },
            { key: 'favourites', label: `Favourites (${data?.counts.favourites ?? 0})` },
            { key: 'rejected', label: `Rejected (${data?.counts.rejected ?? 0})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as any)}
              className={`px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
                filter === tab.key
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface border-line text-ink-secondary hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter ideas…"
              className="rounded-control border border-line bg-surface pl-8 pr-3 py-1.5 text-xs text-ink focus:border-primary"
            />
          </div>
          <select
            aria-label="Filter by style"
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
            className="rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-primary"
          >
            <option value="All">All styles</option>
            {styles.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Idea List */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Lightbulb className="h-5 w-5" />}
            title={filter === 'all' ? 'No ideas yet' : `No ${filter} ideas`}
            description={
              filter === 'all'
                ? 'Click "Generate 30" above to create personalized ideas, then open any idea to unlock script concepts and a text-only video plan.'
                : 'Switch tabs or generate a fresh batch of ideas to see items here.'
            }
            action={
              filter === 'all' ? (
                <Button size="sm" loading={generating} onClick={handleGenerate}>
                  <RefreshCw className="h-3.5 w-3.5" /> Generate 30 ideas
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setFilter('all')}>View all ideas</Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.items.map((idea) => (
            <Card key={idea.id} className="flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="primary">{idea.style}</Badge>
                    <Badge tone="neutral">{idea.estimated_duration}</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleSave(idea)}
                      aria-label={idea.is_saved ? 'Remove bookmark' : 'Save idea'}
                      className={`p-1 rounded-[6px] hover:bg-canvas ${idea.is_saved ? 'text-primary' : 'text-ink-muted'}`}
                    >
                      {idea.is_saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavourite(idea)}
                      aria-label={idea.is_favourite ? 'Remove favourite' : 'Favourite idea'}
                      className={`p-1 rounded-[6px] hover:bg-canvas ${idea.is_favourite ? 'text-error' : 'text-ink-muted'}`}
                    >
                      <Heart className={`h-4 w-4 ${idea.is_favourite ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleReject(idea)}
                      aria-label={idea.status === 'rejected' ? 'Restore idea' : 'Reject idea'}
                      className="p-1 rounded-[6px] text-ink-muted hover:text-ink hover:bg-canvas"
                    >
                      {idea.status === 'rejected' ? <Undo2 className="h-4 w-4" /> : <ThumbsDown className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Link to={`/app/ideas/${idea.id}`} className="block group">
                  <h2 className="text-sm font-semibold text-ink group-hover:text-primary transition-colors leading-snug">
                    {idea.title}
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1.5 line-clamp-2 leading-relaxed">
                    {idea.opening_hook}
                  </p>
                </Link>

                <p className="text-[11px] text-ink-muted">
                  {idea.suggested_platform} · {idea.difficulty}
                </p>
              </div>

              <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                <span className="text-[11px] text-ink-muted truncate">{idea.recommended_format}</span>
                <Button size="sm" variant="outline" onClick={() => navigate(`/app/ideas/${idea.id}`)}>
                  Open idea
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
