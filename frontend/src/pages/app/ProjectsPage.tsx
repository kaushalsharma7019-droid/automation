import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, FolderKanban, Lightbulb } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

interface ProjectSceneDTO {
  id: string;
  order_index: number;
  title: string;
  duration_sec: number;
  narration_text: string;
  subtitle_text: string;
  transition: string;
  overlays: Array<{ type: string; text: string }>;
}

interface ProjectDTO {
  id: string;
  title: string;
  format_type: string;
  aspect_ratio: string;
  status: string;
  timeline_state: { mode?: string };
  scenes_count: number;
  scenes: ProjectSceneDTO[];
  updated_at: string;
}

export function ProjectsPage() {
  const toast = useToast();
  const [items, setItems] = useState<ProjectDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ items: ProjectDTO[] }>('/api/projects')
      .then((res) => setItems(res.items))
      .catch((err) => toast.show(err?.message || 'Could not load projects.', 'error'))
      .finally(() => setLoading(false));
  }, [toast]);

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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="neutral" className="mb-1.5">My Projects</Badge>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Content Projects</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Saved text-only video blueprints and production projects stored in your workspace database.
          </p>
        </div>
        <Link to="/app/ideas">
          <Button size="sm" variant="outline">
            <Lightbulb className="h-4 w-4" /> Create from idea
          </Button>
        </Link>
      </div>

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title="No content projects created yet"
            description="Open any idea, build its Text-Only Video Generation Plan, and click 'Save to Projects' to store the scene-by-scene blueprint here."
            action={
              <Link to="/app/ideas">
                <Button size="sm">Open Idea Generator</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((p) => {
            const open = expandedId === p.id;
            const plain = p.scenes
              .map((sc) => {
                const prompt = sc.overlays?.find((o) => o.type === 'text_to_video_prompt')?.text || '';
                return `Scene ${sc.order_index}: ${sc.title} (${sc.duration_sec}s)\nNarration: ${sc.narration_text}\nPrompt: ${prompt}`;
              })
              .join('\n\n');
            return (
              <Card key={p.id} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap gap-1.5 mb-1">
                      <Badge tone="secondary">
                        {p.timeline_state?.mode === 'text_only_blueprint' ? 'Text-only blueprint' : p.format_type}
                      </Badge>
                      <Badge tone="neutral">{p.aspect_ratio}</Badge>
                      <Badge tone="neutral">{p.scenes_count} scenes</Badge>
                      <Badge tone="neutral">{p.status}</Badge>
                    </div>
                    <h2 className="text-base font-semibold text-ink">{p.title}</h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => setExpandedId(open ? null : p.id)}>
                      {open ? 'Hide text plan' : 'View text plan'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigator.clipboard.writeText(plain).then(() => toast.show('Scene text copied.', 'success'))}
                      aria-label="Copy scene text"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {open && (
                  <div className="space-y-2.5 pt-2 border-t border-line">
                    {p.scenes.map((sc) => {
                      const prompt = sc.overlays?.find((o) => o.type === 'text_to_video_prompt')?.text || '';
                      const dir = sc.overlays?.find((o) => o.type === 'visual_direction')?.text || '';
                      return (
                        <div key={sc.id} className="rounded-control border border-line bg-canvas/60 p-3 text-xs space-y-1">
                          <p className="font-semibold text-ink">
                            Scene {sc.order_index}: {sc.title} <span className="text-ink-muted font-normal">({sc.duration_sec}s · {sc.transition})</span>
                          </p>
                          <p className="text-ink-secondary"><strong>Narration:</strong> {sc.narration_text}</p>
                          {dir && <p className="text-ink-secondary"><strong>Visual direction:</strong> {dir}</p>}
                          {prompt && <p className="text-primary"><strong>Text-to-video prompt:</strong> {prompt}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
