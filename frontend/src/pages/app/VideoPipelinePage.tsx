import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  GitBranch,
  Terminal,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';

interface RepoEntry {
  id: number;
  name: string;
  repo: string;
  url: string;
  role: string;
  license: string;
  status: 'installed' | 'cloned' | 'not_installed' | 'not_cloned' | 'not_found' | 'reference_only';
  local_path: string;
}

interface PipelineStep {
  step: number;
  title: string;
  goal: string;
  summary: string;
  href: string;
}

interface PipelineStatus {
  ffmpeg_available: boolean;
  ffmpeg_path: string;
  tools_dir: string;
  installed_or_cloned_count: number;
  total_entries: number;
  repos: RepoEntry[];
  steps: PipelineStep[];
}

interface Recipe {
  label: string;
  cmd: string;
}

export function VideoPipelinePage() {
  const toast = useToast();
  const [data, setData] = useState<PipelineStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const [inputFile, setInputFile] = useState('raw_clip.mp4');
  const [outputFile, setOutputFile] = useState('reel_final.mp4');
  const [trimStart, setTrimStart] = useState('00:00:05');
  const [trimEnd, setTrimEnd] = useState('00:00:45');
  const [preset, setPreset] = useState<'reel_9_16' | 'youtube_16_9' | 'linkedin_1_1'>('reel_9_16');
  const [recipes, setRecipes] = useState<Recipe[]>([]);

  useEffect(() => {
    apiRequest<PipelineStatus>('/api/v2/pipeline/status')
      .then(setData)
      .catch((err) => toast.show(err?.message || 'Could not load pipeline status.', 'error'))
      .finally(() => setLoading(false));
  }, [toast]);

  const buildCommands = async () => {
    try {
      const res = await apiRequest<{ recipes: Recipe[] }>('/api/v2/pipeline/commands', {
        method: 'POST',
        body: JSON.stringify({
          input_file: inputFile,
          output_file: outputFile,
          trim_start: trimStart,
          trim_end: trimEnd,
          preset,
        }),
      });
      setRecipes(res.recipes);
    } catch (err: any) {
      toast.show(err?.message || 'Could not generate commands.', 'error');
    }
  };

  useEffect(() => {
    buildCommands();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  const copyCmd = (cmd: string) => {
    navigator.clipboard.writeText(cmd).then(() => toast.show('Command copied.', 'success'));
  };

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge tone="primary">Raw Clip → Reel & Long-Form</Badge>
            <Badge tone="success">{data.installed_or_cloned_count} verified tools local</Badge>
            <Badge tone={data.ffmpeg_available ? 'success' : 'warning'}>
              {data.ffmpeg_available ? 'FFmpeg installed' : 'FFmpeg: install recommended'}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">10-Step Video Pipeline & Open-Source Repo Hub</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Verified GitHub tools cloned locally into <code>tools/video-pipeline/</code> (gitignored so your main repo stays clean), mapped across all 10 steps from raw clip to Reel &amp; long-form video.
          </p>
        </div>
        <Link to="/app/setup-guide">
          <Button variant="outline" size="sm">Setup guide</Button>
        </Link>
      </div>

      {/* 10-Step Visual Map */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {data.steps.map((s) => (
          <Link
            key={s.step}
            to={s.href}
            className="cp-card p-3.5 space-y-1.5 hover:border-primary/40 transition-colors block"
          >
            <div className="flex items-center justify-between">
              <span className="h-6 w-6 rounded-full bg-primary-soft text-primary text-xs font-bold flex items-center justify-center">
                {s.step}
              </span>
              <Badge tone="neutral">{s.goal}</Badge>
            </div>
            <h2 className="text-sm font-semibold text-ink">{s.title}</h2>
            <p className="text-[11px] text-ink-secondary leading-snug">{s.summary}</p>
            <span className="text-[11px] font-medium text-primary inline-flex items-center gap-1 pt-1">
              Open <ArrowRight className="h-3 w-3" />
            </span>
          </Link>
        ))}
      </div>

      {/* Live FFmpeg One-Liner Builder */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-ink">FFmpeg One-Liner Generator</h2>
        </div>
        <div className="grid sm:grid-cols-5 gap-3 items-end">
          <Input label="Input file" value={inputFile} onChange={(e) => setInputFile(e.target.value)} />
          <Input label="Output file" value={outputFile} onChange={(e) => setOutputFile(e.target.value)} />
          <Input label="Trim start" value={trimStart} onChange={(e) => setTrimStart(e.target.value)} />
          <Input label="Trim end" value={trimEnd} onChange={(e) => setTrimEnd(e.target.value)} />
          <Select label="Platform preset" value={preset} onChange={(e) => setPreset(e.target.value as any)}>
            <option value="reel_9_16">9:16 Reels / Shorts</option>
            <option value="youtube_16_9">16:9 YouTube Long</option>
            <option value="linkedin_1_1">1:1 LinkedIn / Feed</option>
          </Select>
        </div>
        <Button size="sm" variant="outline" onClick={buildCommands}>Refresh commands</Button>
        <div className="grid md:grid-cols-2 gap-3">
          {recipes.map((r) => (
            <div key={r.label} className="rounded-control border border-line bg-canvas/60 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">{r.label}</p>
                <button
                  type="button"
                  onClick={() => copyCmd(r.cmd)}
                  className="text-[11px] font-medium text-primary hover:underline inline-flex items-center gap-1"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
              </div>
              <pre className="text-[11px] font-mono text-ink-secondary bg-surface border border-line rounded-[6px] p-2 overflow-x-auto whitespace-pre-wrap break-all">
                {r.cmd}
              </pre>
            </div>
          ))}
        </div>
      </Card>

      {/* Verified GitHub Repos Status Matrix */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold text-ink">Verified GitHub Repositories (Live Disk Status)</h2>
          </div>
          <span className="text-[11px] text-ink-muted">Edit only footage you own or hold permission to use.</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-line text-ink-muted">
                <th className="py-2 pr-3 font-medium">Tool</th>
                <th className="py-2 pr-3 font-medium">Role</th>
                <th className="py-2 pr-3 font-medium">License note</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 font-medium">Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.repos.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-3 font-semibold text-ink whitespace-nowrap">{r.name}</td>
                  <td className="py-2.5 pr-3 text-ink-secondary">{r.role}</td>
                  <td className="py-2.5 pr-3 text-[11px] text-ink-muted">{r.license}</td>
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    {r.status === 'installed' || r.status === 'cloned' ? (
                      <Badge tone="success">
                        <CheckCircle2 className="h-3 w-3" /> {r.status}
                      </Badge>
                    ) : r.status === 'not_found' ? (
                      <Badge tone="error">Not publicly found</Badge>
                    ) : r.status === 'reference_only' ? (
                      <Badge tone="neutral">Reference</Badge>
                    ) : (
                      <Badge tone="warning">{r.status.replace('_', ' ')}</Badge>
                    )}
                  </td>
                  <td className="py-2.5 whitespace-nowrap">
                    {r.url ? (
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        GitHub <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-ink-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
