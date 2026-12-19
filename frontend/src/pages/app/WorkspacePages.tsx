import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarDays,
  FileText,
  FolderKanban,
  Lightbulb,
  MessageSquareText,
  Palette,
  Settings,
  Share2,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';

interface WorkspaceOverview {
  ideas_count: number;
  scripts_count: number;
  projects_count: number;
  brand_kits_count: number;
  calendar_count: number;
  analytics_count: number;
  mentor_conversations_count: number;
  social_accounts: Array<{ id: string; platform: string; account_handle: string; connection_status: string }>;
  providers: Array<{ name: string; mode: string; message: string }>;
}

function ModuleShell({
  milestone,
  title,
  description,
  icon: Icon,
  providerFilter,
  emptyTitle,
  emptyDescription,
  countLabel,
  countKey,
  extraNote,
}: {
  milestone: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  providerFilter?: string;
  emptyTitle: string;
  emptyDescription: string;
  countLabel: string;
  countKey: keyof Pick<
    WorkspaceOverview,
    'ideas_count' | 'scripts_count' | 'projects_count' | 'brand_kits_count' | 'calendar_count' | 'analytics_count' | 'mentor_conversations_count'
  >;
  extraNote?: string;
}) {
  const [overview, setOverview] = useState<WorkspaceOverview | null>(null);

  useEffect(() => {
    apiRequest<WorkspaceOverview>('/api/workspace/overview').then(setOverview).catch(() => {});
  }, []);

  if (!overview) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  const provider = providerFilter ? overview.providers.find((p) => p.name.includes(providerFilter)) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Badge tone="neutral" className="mb-1.5">{milestone}</Badge>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="text-sm text-ink-secondary mt-1 max-w-2xl">{description}</p>
        </div>
        <div className="rounded-control border border-line bg-surface px-4 py-2 text-center shrink-0">
          <p className="text-[11px] text-ink-muted">{countLabel}</p>
          <p className="text-lg font-bold text-ink">{overview[countKey]}</p>
        </div>
      </div>

      {provider && (
        <Card className="bg-canvas/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">{provider.name}</p>
            <p className="text-xs text-ink-secondary mt-0.5">{provider.message}</p>
          </div>
          <Badge tone={provider.mode === 'live' ? 'success' : provider.mode === 'fallback' ? 'warning' : 'neutral'}>
            {provider.mode === 'live' ? 'Configured' : provider.mode === 'fallback' ? 'Fallback active' : 'Configuration required'}
          </Badge>
        </Card>
      )}

      {extraNote && (
        <div className="flex items-start gap-2.5 rounded-card border border-secondary/25 bg-secondary-soft/50 px-4 py-3 text-xs text-ink">
          <ShieldCheck className="h-4 w-4 text-secondary shrink-0 mt-0.5" />
          <span>{extraNote}</span>
        </div>
      )}

      <Card>
        <EmptyState
          icon={<Icon className="h-5 w-5" />}
          title={emptyTitle}
          description={emptyDescription}
          action={
            <div className="flex flex-wrap gap-2 justify-center">
              <Link to="/onboarding">
                <Button size="sm" variant="outline">Review Creator Profile</Button>
              </Link>
              <Link to="/app/settings">
                <Button size="sm" variant="ghost">
                  <Settings className="h-3.5 w-3.5" /> Check providers
                </Button>
              </Link>
            </div>
          }
        />
      </Card>
    </div>
  );
}

export const IdeasPage = () => (
  <ModuleShell
    milestone="Milestone 3 · Planned"
    title="Content Idea Generator"
    description="Generate 30+ personalized ideas per request with hooks, formats, difficulty, thumbnail concepts, and save/favourite/reject filters."
    icon={Lightbulb}
    providerFilter="Claude"
    countLabel="Saved ideas"
    countKey="ideas_count"
    emptyTitle="No ideas generated yet"
    emptyDescription="Milestone 1 laid the database schema (content_ideas, saved_ideas) and your Creator Profile. Full 30-idea batch generation arrives in Milestone 3."
  />
);

export const ScriptsPage = () => (
  <ModuleShell
    milestone="Milestone 3 · Planned"
    title="Script Workspace"
    description="Write structured scripts in English, Hindi, and Hinglish with version history, fact-check flags, sources, and a teleprompter."
    icon={FileText}
    providerFilter="Claude"
    countLabel="Scripts"
    countKey="scripts_count"
    emptyTitle="No scripts drafted yet"
    emptyDescription="The scripts and script_versions tables are ready. Script generation, editing tools, and teleprompter controls arrive in Milestone 3."
  />
);

export const VideoStudioPage = () => (
  <ModuleShell
    milestone="Milestone 4 · Planned"
    title="Video Studio"
    description="Adaptable multi-format editor supporting talking-head, faceless, slide lessons, tutorials, podcasts, vlogs, animation, and product promos."
    icon={Video}
    providerFilter="FFmpeg"
    countLabel="Projects"
    countKey="projects_count"
    emptyTitle="Video rendering pipeline awaits FFmpeg"
    emptyDescription="Per SRD FR-VID-11 and NFR-12, CreatorPilot AI never simulates exports. Install FFmpeg on the server PATH before running Milestone 4 renders."
    extraNote="Every stock clip, music track, font, and AI asset is license-tracked; exports are blocked when a license does not permit use."
  />
);

export const ProjectsPage = () => (
  <ModuleShell
    milestone="Milestone 4 · Ready for M1 DB"
    title="My Projects"
    description="Central workspace for all video, audio, and script projects linked to your calendar and exports."
    icon={FolderKanban}
    countLabel="Active projects"
    countKey="projects_count"
    emptyTitle="No content projects created yet"
    emptyDescription="All project counts come straight from your database. Once projects are created in Video Studio, they will be listed here."
  />
);

export const BrandStudioPage = () => (
  <ModuleShell
    milestone="Milestone 5 · Planned"
    title="Brand Studio"
    description="Generate channel names with similarity warnings, logo/banner/thumbnail concepts, color palettes, typography, and reusable brand kits."
    icon={Palette}
    countLabel="Brand kits"
    countKey="brand_kits_count"
    emptyTitle="No brand kits saved yet"
    emptyDescription="The brand_kits entity is provisioned in both local SQLite and Supabase PostgreSQL migrations. Full generation tools arrive in Milestone 5."
  />
);

export const CalendarPage = () => (
  <ModuleShell
    milestone="Milestone 5 · Planned"
    title="Content Calendar"
    description="Weekly and monthly publishing schedule with Planned, In-progress, and Published statuses linked to real scripts and projects."
    icon={CalendarDays}
    countLabel="Scheduled items"
    countKey="calendar_count"
    emptyTitle="Your calendar is currently clear"
    emptyDescription="Posts are never marked Published until confirmed by an official platform API or your manual confirmation."
  />
);

export const AnalyticsPage = () => (
  <ModuleShell
    milestone="Milestone 6 · Planned"
    title="Analytics"
    description="Track views, watch time, retention, engagement, and growth insights from authorized APIs or manual/CSV imports."
    icon={BarChart3}
    countLabel="Metric rows"
    countKey="analytics_count"
    emptyTitle="No analytics data connected or imported"
    emptyDescription="CreatorPilot AI never fabricates views, subscribers, or watch time. Connect an eligible account in Milestone 6 or import real CSV stats."
  />
);

export const MentorPage = () => (
  <ModuleShell
    milestone="Milestone 5 · Planned"
    title="AI Mentor"
    description="Context-aware guidance in beginner and advanced modes, covering niche choices, editing, platform policies, and scam/fake-sponsorship warnings."
    icon={MessageSquareText}
    providerFilter="Claude"
    countLabel="Conversations"
    countKey="mentor_conversations_count"
    emptyTitle="No mentor conversations yet"
    emptyDescription="Your mentor_conversations, mentor_messages, and learning_progress tables are ready. Full chat arrives in Milestone 5."
    extraNote="Platform policy and monetization statements will cite current official sources or explicitly note they may be out of date."
  />
);

export const SocialAccountsPage = () => (
  <ModuleShell
    milestone="Milestone 6 · Official OAuth Only"
    title="Social Accounts"
    description="Connect eligible YouTube and Instagram Business/Creator accounts via official OAuth authorization only."
    icon={Share2}
    providerFilter="YouTube"
    countLabel="Tracked metrics"
    countKey="analytics_count"
    emptyTitle="No social accounts connected"
    emptyDescription="CreatorPilot AI never asks for social media passwords and never marks an account connected without a real OAuth token exchange."
    extraNote="OAuth tokens are encrypted at rest inside social_accounts using server-side keys. Manual publishing workflow stays available when OAuth isn't configured."
  />
);
