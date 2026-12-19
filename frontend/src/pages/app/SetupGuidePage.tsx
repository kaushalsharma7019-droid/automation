import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, Wrench } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card } from '../../components/ui';

interface EngineInfo {
  name: string;
  ownership: string;
  status: string;
  message: string;
}

const SETUP_ITEMS = [
  {
    title: '1. Free Royalty-Free Songs & Music Libraries',
    purpose: 'Find safe background songs for YouTube, Shorts, Instagram Reels, Facebook, LinkedIn & X without copyright strikes.',
    links: [
      { label: 'YouTube Audio Library (official)', url: 'https://www.youtube.com/audiolibrary' },
      { label: 'Pixabay Music (check license per track)', url: 'https://pixabay.com/music/' },
      { label: 'Free Music Archive', url: 'https://freemusicarchive.org/' },
    ],
    steps: [
      'Pick a song matching the BPM & vibe suggested in Studio or Text-to-Video.',
      'Download the .mp3/.wav file and save any required attribution text.',
      'Upload it inside Studio → Audio → Upload Song, confirm license rights, and mix volume under your voice.',
    ],
    snippet: `# Tip: Keep music around 18–30% volume when voiceover is playing.`,
  },
  {
    title: '2. FFmpeg (Server-Side MP4 Video Rendering)',
    purpose: 'Required for server-side FFmpeg exports (SRD v2 FR-VID-11). Not currently installed on this Windows host.',
    links: [{ label: 'FFmpeg Official Download', url: 'https://ffmpeg.org/download.html' }],
    steps: [
      'Open Windows PowerShell and run the winget install command below.',
      'Restart your terminal and FastAPI server so `ffmpeg` is on PATH.',
      'Refresh `/api/health` — FFmpeg will automatically switch to Configured.',
    ],
    snippet: `winget install Gyan.FFmpeg\nffmpeg -version`,
  },
  {
    title: '3. Speech-to-Text (Video → Text / Whisper Captions)',
    purpose: 'Enables server-side video/audio file transcription in Video to Text.',
    links: [
      { label: 'OpenAI API Keys (Whisper)', url: 'https://platform.openai.com/api-keys' },
      { label: 'Groq Console (Fast Whisper)', url: 'https://console.groq.com/keys' },
    ],
    steps: [
      'Create a server-side API key on OpenAI or Groq.',
      'Add the variables below to `backend/.env` (never put secrets in frontend/.env).',
      'Restart FastAPI (`uvicorn`).',
    ],
    snippet: `STT_PROVIDER=groq   # or: openai\nSTT_API_KEY=your_server_key_here`,
  },
  {
    title: '4. Claude API (AI Ideas, Scripts & Scene Director)',
    purpose: 'Upgrades the transparent rule-based engine to live LLM generation for profiles, 30+ ideas, scripts, and scene direction.',
    links: [{ label: 'Anthropic Console', url: 'https://console.anthropic.com/' }],
    steps: [
      'Generate an API key in the Anthropic Console.',
      'Add `ANTHROPIC_API_KEY` to `backend/.env` and restart FastAPI.',
    ],
    snippet: `ANTHROPIC_API_KEY=sk-ant-...\nANTHROPIC_MODEL=claude-3-5-sonnet-latest`,
  },
  {
    title: '5. Official Social Publishing & Analytics (OAuth Only — Never Passwords)',
    purpose: 'Connect YouTube, YouTube Shorts, Instagram, Facebook, LinkedIn, and X safely through official APIs.',
    links: [
      { label: 'Google Cloud Console (YouTube Data & Analytics)', url: 'https://console.cloud.google.com/' },
      { label: 'Meta for Developers (Instagram & Facebook)', url: 'https://developers.facebook.com/' },
      { label: 'LinkedIn Developers', url: 'https://www.linkedin.com/developers/' },
      { label: 'X Developer Portal', url: 'https://developer.x.com/' },
    ],
    steps: [
      'Create an OAuth app on each official portal and add the callback URI shown in `backend/.env.example`.',
      'Apply early for YouTube API audit & Meta App Review (until approved, use the built-in manual fallback in 6-App Hub).',
      'Paste client ID & secret into `backend/.env` only.',
    ],
    snippet: `YOUTUBE_CLIENT_ID=...\nYOUTUBE_CLIENT_SECRET=...\nINSTAGRAM_APP_ID=...\nINSTAGRAM_APP_SECRET=...`,
  },
  {
    title: '6. Supabase PostgreSQL + Auth + RLS (Production Database)',
    purpose: 'Moves from local dev SQLite to production PostgreSQL with Row-Level Security across all 31 tables.',
    links: [{ label: 'Supabase Dashboard', url: 'https://supabase.com/dashboard' }],
    steps: [
      'Create a Supabase project and run `supabase/migrations/0001_initial_schema.sql` then `0002_srd_v2_loop.sql` in the SQL Editor.',
      'Add your project URL, anon key, JWT secret, and DATABASE_URL to `backend/.env`.',
    ],
    snippet: `SUPABASE_URL=https://<project>.supabase.co\nSUPABASE_ANON_KEY=...\nSUPABASE_JWT_SECRET=...\nDATABASE_URL=postgresql+psycopg://postgres:<pass>@db.<project>.supabase.co:5432/postgres`,
  },
];

export function SetupGuidePage() {
  const toast = useToast();
  const [engines, setEngines] = useState<EngineInfo[]>([]);

  useEffect(() => {
    apiRequest<{ engines: EngineInfo[] }>('/api/v2/health/engines')
      .then((res) => setEngines(res.engines))
      .catch(() => {});
  }, []);

  const copySnippet = (txt: string) => {
    navigator.clipboard.writeText(txt).then(() => toast.show('Copied to clipboard.', 'success'));
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <Badge tone="primary">Setup & Official Links</Badge>
          <Badge tone="neutral">Secrets stay in backend/.env only</Badge>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">How to Set Up Songs, Voice, FFmpeg & Social APIs</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Everything needed to unlock optional paid/cloud services alongside the features that already work free inside your browser.
        </p>
      </div>

      {/* Live Engine Status */}
      {engines.length > 0 && (
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-ink">Current Server Readiness</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {engines.map((e) => (
              <div key={e.name} className="rounded-control border border-line bg-canvas/50 p-3 text-xs space-y-1">
                <p className="font-semibold text-ink">{e.name}</p>
                <Badge tone={e.status.startsWith('ready') ? 'success' : 'warning'}>{e.status}</Badge>
                <p className="text-[11px] text-ink-secondary">{e.message}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Step-by-step cards with official links */}
      <div className="space-y-4">
        {SETUP_ITEMS.map((item) => (
          <Card key={item.title} className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-ink">{item.title}</h2>
              <p className="text-xs text-ink-secondary mt-0.5">{item.purpose}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {item.links.map((ln) => (
                <a
                  key={ln.url}
                  href={ln.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-control border border-line bg-canvas hover:border-primary hover:text-primary px-3 py-1.5 text-xs font-medium text-ink transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> {ln.label}
                </a>
              ))}
            </div>
            <ol className="list-decimal pl-5 space-y-1 text-xs text-ink-secondary">
              {item.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <div className="relative rounded-control border border-line bg-canvas p-3 pr-16 font-mono text-[11px] text-ink overflow-x-auto whitespace-pre">
              {item.snippet}
              <Button
                size="sm"
                variant="outline"
                onClick={() => copySnippet(item.snippet)}
                className="absolute top-2 right-2"
              >
                <Copy className="h-3 w-3" /> Copy
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex items-center gap-2 text-xs text-success">
        <CheckCircle2 className="h-4 w-4" />
        <span>All browser features (Text → Animated Video, Camera/Screen Recorder, Timeline Editor, Sound Check, Mood Music, Reusable Voice Library) already work without any API keys!</span>
      </div>
    </div>
  );
}
