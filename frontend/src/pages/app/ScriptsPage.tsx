import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, Copy, FileText, Film, Lightbulb, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';
import { WorkflowChain } from '../../components/ui/WorkflowChain';

interface SavedScript {
  id: string;
  idea_id: string | null;
  title: string;
  script_type: string;
  language: string;
  tone: string;
  target_duration_sec: number | null;
  sections: Record<string, string>;
  full_text: string;
  current_version: number;
  updated_at: string;
}

export function ScriptsPage() {
  const toast = useToast();
  const [items, setItems] = useState<SavedScript[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ items: SavedScript[] }>('/api/scripts')
      .then((res) => setItems(res.items))
      .catch((err) => toast.show(err?.message || 'Could not load scripts.', 'error'))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/scripts/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((s) => s.id !== id));
      toast.show('Script removed.', 'info');
    } catch (err: any) {
      toast.show(err?.message || 'Could not remove script.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkflowChain activeStep="text" activeScriptId={items[0]?.id} />
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="neutral" className="mb-1.5">Script Workspace</Badge>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Saved Scripts</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Scripts saved from your opened ideas appear here in English, Hindi, or Hinglish.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/app/text-to-video">
            <Button size="sm">
              <Film className="h-4 w-4" /> Text to Video
            </Button>
          </Link>
          <Link to="/app/ideas">
            <Button size="sm" variant="outline">
              <Lightbulb className="h-4 w-4" /> Browse ideas
            </Button>
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No scripts saved yet"
            description="Open any idea in Ideas, choose a viral-style script concept, and click 'Save to Scripts' to store it here."
            action={
              <Link to="/app/ideas">
                <Button size="sm">Open Idea Generator</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((s) => {
            const open = expandedId === s.id;
            return (
              <Card key={s.id} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap gap-1.5 mb-1">
                      <Badge tone="primary">{s.language.toUpperCase()}</Badge>
                      <Badge tone="neutral">{s.tone}</Badge>
                      {s.target_duration_sec && <Badge tone="neutral">~{s.target_duration_sec}s</Badge>}
                      <Badge tone="neutral">v{s.current_version}</Badge>
                    </div>
                    <h2 className="text-base font-semibold text-ink">{s.title}</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link to={`/app/text-to-video?scriptId=${encodeURIComponent(s.id)}`}>
                      <Button size="sm">
                        <Film className="h-3.5 w-3.5" /> Animate video
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    <Link to={`/app/video-studio?scriptId=${encodeURIComponent(s.id)}`}>
                      <Button size="sm" variant="outline">
                        <Camera className="h-3.5 w-3.5" /> Record video
                      </Button>
                    </Link>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setExpandedId(open ? null : s.id)}
                    >
                      {open ? 'Hide' : 'Read'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        navigator.clipboard.writeText(s.full_text).then(() => toast.show('Script copied.', 'success'));
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(s.id)} aria-label="Delete script">
                      <Trash2 className="h-4 w-4 text-error" />
                    </Button>
                  </div>
                </div>
                {open && (
                  <pre className="text-xs text-ink bg-canvas border border-line rounded-control p-4 whitespace-pre-wrap leading-relaxed font-sans">
                    {s.full_text}
                  </pre>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
