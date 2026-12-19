import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Compass,
  FileText,
  FolderKanban,
  Lightbulb,
  MessageSquareText,
  Sparkles,
  Target,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { Badge, Button, Card, EmptyState, ProgressBar, Skeleton } from '../../components/ui';

interface HomeData {
  welcome_name: string;
  profile_completeness: number;
  onboarding_completed: boolean;
  profile_summary: {
    experience_level: string;
    camera_preference: string;
    budget_tier: string;
    spoken_languages: string[];
    interests_count: number;
    skills_count: number;
    profile_source: string;
  };
  goals: Array<{ id: string; goal_type: string; title: string; status: string }>;
  next_action: { title: string; description: string; cta_label: string; href: string; tag: string };
  recent_projects: Array<{ id: string; title: string; format_type: string; aspect_ratio: string; status: string; updated_at: string }>;
  calendar_preview: Array<{ id: string; title: string; platform: string; status: string; scheduled_date: string }>;
  progress: {
    ideas_count: number;
    scripts_count: number;
    projects_count: number;
    connected_accounts_count: number;
    mentor_conversations_count: number;
  };
  recommendations: Array<{ kind: string; title: string; reason: string; source_label: string }>;
  subscription: {
    plan_code: string;
    plan_name: string;
    credits_remaining: number;
    credits_limit: number;
  };
}

export function HomePage() {
  const { t } = useI18n();
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<HomeData>('/api/dashboard/home')
      .then(setData)
      .catch((err) => setError(err?.message || 'Unable to load dashboard.'));
  }, []);

  if (error) {
    return (
      <Card className="text-center py-12 space-y-3">
        <p className="text-sm font-medium text-error">{error}</p>
        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>Retry</Button>
      </Card>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid md:grid-cols-3 gap-5">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">My Studio</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink mt-1">
            {t('home.welcome')}, {data.welcome_name}
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            All numbers below reflect your real workspace activity.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Badge tone="neutral">{data.subscription.plan_name} plan</Badge>
          <Badge tone="primary">{data.subscription.credits_remaining} credits remaining</Badge>
        </div>
      </div>

      {/* Recommended Next Action */}
      <Card className="bg-surface border-primary/25 p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <Badge tone="primary">{t('home.nextAction')}</Badge>
            <Badge tone="neutral">{data.next_action.tag}</Badge>
          </div>
          <h2 className="text-lg font-semibold text-ink pt-1">{data.next_action.title}</h2>
          <p className="text-sm text-ink-secondary leading-relaxed">{data.next_action.description}</p>
        </div>
        <Link to={data.next_action.href} className="shrink-0">
          <Button size="lg">
            {data.next_action.cta_label}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </Card>

      {/* Real Workspace Counts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Lightbulb} label="Saved & generated ideas" value={data.progress.ideas_count} to="/app/ideas" />
        <StatCard icon={FileText} label="Scripts in workspace" value={data.progress.scripts_count} to="/app/scripts" />
        <StatCard icon={FolderKanban} label="Content projects" value={data.progress.projects_count} to="/app/projects" />
        <StatCard icon={Compass} label="Connected social accounts" value={data.progress.connected_accounts_count} to="/app/social-accounts" />
      </div>

      {/* Profile Summary + Goals */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">Creator profile summary</h2>
              <p className="text-xs text-ink-secondary mt-0.5">Profile completeness: {data.profile_completeness}%</p>
            </div>
            <Link to={data.onboarding_completed ? '/onboarding/results' : '/onboarding'}>
              <Button variant="outline" size="sm">
                {data.onboarding_completed ? 'View / edit profile' : 'Continue onboarding'}
              </Button>
            </Link>
          </div>
          <ProgressBar value={data.profile_completeness} />
          <div className="grid sm:grid-cols-3 gap-3 pt-1">
            <MiniInfo label="Experience" value={data.profile_summary.experience_level.replace('_', ' ')} />
            <MiniInfo label="Camera comfort" value={data.profile_summary.camera_preference.replace('_', ' ')} />
            <MiniInfo label="Budget tier" value={data.profile_summary.budget_tier} />
            <MiniInfo label="Interests added" value={`${data.profile_summary.interests_count}`} />
            <MiniInfo label="Skills added" value={`${data.profile_summary.skills_count}`} />
            <MiniInfo
              label="Languages"
              value={data.profile_summary.spoken_languages.length ? data.profile_summary.spoken_languages.join(', ') : 'Not set'}
            />
          </div>
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">{t('home.goals')}</h2>
            <Link to="/onboarding/goals" className="text-xs font-medium text-primary hover:underline">Edit</Link>
          </div>
          {data.goals.length === 0 ? (
            <EmptyState
              icon={<Target className="h-5 w-5" />}
              title="No goals added yet"
              description="Add a simple creative goal so recommendations stay grounded in what matters to you."
              action={
                <Link to="/onboarding/goals">
                  <Button size="sm" variant="outline">Add a goal</Button>
                </Link>
              }
            />
          ) : (
            <ul className="space-y-2.5">
              {data.goals.map((g) => (
                <li key={g.id} className="rounded-control border border-line bg-canvas/50 px-3.5 py-2.5 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-ink">{g.title}</p>
                    <p className="text-xs text-ink-muted capitalize">{g.goal_type.replace('_', ' ')}</p>
                  </div>
                  <Badge tone="neutral">{g.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent Projects + Calendar Preview */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">{t('home.recentProjects')}</h2>
            <Link to="/app/projects" className="text-xs font-medium text-primary hover:underline">View all</Link>
          </div>
          {data.recent_projects.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No content projects yet"
              description="Once you start a video or script project, it will appear here with real draft status."
              action={
                <Link to="/app/video-studio">
                  <Button size="sm" variant="outline">Open Video Studio</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {data.recent_projects.map((p) => (
                <Link
                  key={p.id}
                  to="/app/projects"
                  className="flex items-center justify-between gap-3 rounded-control border border-line px-4 py-3 hover:bg-canvas transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">{p.title}</p>
                    <p className="text-xs text-ink-muted">{p.format_type} · {p.aspect_ratio}</p>
                  </div>
                  <Badge tone="neutral">{p.status}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">{t('home.calendar')}</h2>
            <Link to="/app/calendar" className="text-xs font-medium text-primary hover:underline">Open calendar</Link>
          </div>
          {data.calendar_preview.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title="Nothing scheduled yet"
              description="Add upcoming ideas or drafts to build a calm, sustainable publishing rhythm."
              action={
                <Link to="/app/calendar">
                  <Button size="sm" variant="outline">Plan content</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {data.calendar_preview.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 rounded-control border border-line px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-ink">{item.title}</p>
                    <p className="text-xs text-ink-muted">{item.scheduled_date} {item.platform ? `· ${item.platform}` : ''}</p>
                  </div>
                  <Badge tone="neutral">{item.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Tailored Recommendations + AI Mentor Entry */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">{t('home.recommendations')}</h2>
            <Badge tone="warning">AI-generated suggestions</Badge>
          </div>
          {data.recommendations.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="No profile recommendations yet"
              description="Complete or skip through onboarding to generate personalized suggestions with transparent explanations."
              action={
                <Link to="/onboarding">
                  <Button size="sm">Build my creator profile</Button>
                </Link>
              }
            />
          ) : (
            <div className="grid sm:grid-cols-3 gap-3">
              {data.recommendations.map((rec, i) => (
                <div key={i} className="rounded-card border border-line bg-canvas/50 p-3.5 space-y-1.5">
                  <Badge tone="secondary">{rec.kind}</Badge>
                  <p className="text-sm font-semibold text-ink">{rec.title}</p>
                  <p className="text-xs text-ink-secondary leading-relaxed">{rec.reason}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-4 flex flex-col justify-between bg-surface space-y-4">
          <div className="space-y-2">
            <div className="h-10 w-10 rounded-[10px] bg-secondary-soft text-secondary flex items-center justify-center">
              <MessageSquareText className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-ink">AI Mentor</h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Beginner and advanced guidance for picking niches, planning videos, understanding policies, and spotting fake sponsorships.
            </p>
          </div>
          <Link to="/app/mentor">
            <Button variant="outline" className="w-full">
              {t('home.mentorCta')}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  to,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  to: string;
}) {
  return (
    <Link to={to} className="cp-card p-4 hover:border-primary/40 transition-colors block">
      <div className="flex items-center justify-between text-ink-secondary mb-2">
        <span className="text-xs font-medium">{label}</span>
        <Icon className="h-4 w-4 text-ink-muted" />
      </div>
      <p className="text-2xl font-bold text-ink">{value}</p>
    </Link>
  );
}

function MiniInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-control border border-line bg-canvas/50 px-3 py-2.5">
      <p className="text-[11px] text-ink-muted">{label}</p>
      <p className="text-xs font-semibold text-ink capitalize mt-0.5 truncate">{value}</p>
    </div>
  );
}
