import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  FolderKanban,
  Home,
  Lightbulb,
  LogOut,
  MessageSquareText,
  Palette,
  Plus,
  Search,
  Settings,
  Share2,
  Sparkles,
  User,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { apiRequest } from '../../lib/api';
import { Badge, Button, Logo } from '../ui';

interface NotifItem {
  id: string;
  category: string;
  title: string;
  message: string;
  action_url: string;
  is_read: boolean;
  created_at: string;
}

interface SearchHit {
  type: string;
  title: string;
  subtitle: string;
  href: string;
}

const ROUTE_LABELS: Record<string, string> = {
  home: 'Home',
  prototype: 'Working Prototype',
  explore: 'Explore',
  ideas: 'Ideas',
  scripts: 'Scripts',
  'video-studio': 'Video Studio',
  'video-to-text': 'Video to Text',
  'text-to-video': 'Text to Video',
  projects: 'Projects',
  'publish-hub': 'Multi-Platform Hub',
  'video-pipeline': 'Video Pipeline & Repos',
  'setup-guide': 'Setup Guide & Links',
  'brand-studio': 'Brand Studio',
  calendar: 'Calendar',
  analytics: 'Analytics',
  mentor: 'AI Mentor',
  'social-accounts': 'Social Accounts',
  settings: 'Settings',
};

export function AppShell() {
  const { user, logout } = useAuth();
  const { t, lang, setLang } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotifItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    try {
      const res = await apiRequest<{ unread_count: number; items: NotifItem[] }>('/api/notifications');
      setNotifications(res.items);
      setUnreadCount(res.unread_count);
    } catch {
      // ignore quietly on shell mount
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ results: SearchHit[] }>(`/api/search?q=${encodeURIComponent(trimmed)}`);
        setSearchResults(res.results);
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const markAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read', { method: 'POST', body: JSON.stringify({ ids: [] }) });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const segments = location.pathname.split('/').filter(Boolean);
  const currentKey = segments[1] || 'home';
  const currentLabel = ROUTE_LABELS[currentKey] || currentKey;

  const isCreateActive = ['/app/ideas', '/app/scripts', '/app/video-studio', '/app/video-to-text', '/app/text-to-video', '/app/brand-studio'].some((p) =>
    location.pathname.startsWith(p),
  );
  const isContentActive = ['/app/projects', '/app/publish-hub', '/app/calendar', '/app/analytics', '/app/social-accounts'].some((p) =>
    location.pathname.startsWith(p),
  );

  const initials = (user?.full_name || user?.email || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen bg-canvas flex flex-col md:flex-row">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Desktop Collapsible Sidebar — Five primary destinations (SRD FR-NAV-1) */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:flex flex-col border-r border-line bg-surface shrink-0 transition-all duration-200 sticky top-0 h-screen ${collapsed ? 'w-[76px]' : 'w-[252px]'
          }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-line">
          <Link to="/app/home" className="overflow-hidden">
            <Logo compact={collapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-[8px] text-ink-muted hover:text-ink hover:bg-canvas"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <SidebarLink to="/app/home" icon={<Home className="h-[18px] w-[18px]" />} label={t('nav.home')} collapsed={collapsed} />
          <SidebarLink to="/app/prototype" icon={<Sparkles className="h-[18px] w-[18px]" />} label="Live Prototype" collapsed={collapsed} />
          <SidebarLink to="/app/explore" icon={<Compass className="h-[18px] w-[18px]" />} label={t('nav.explore')} collapsed={collapsed} />

          {/* Destination 3: Create group */}
          <div className="pt-2">
            {!collapsed && (
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {t('nav.create')}
              </div>
            )}
            <SidebarLink to="/app/ideas" icon={<Lightbulb className="h-[18px] w-[18px]" />} label={t('nav.ideas')} collapsed={collapsed} />
            <SidebarLink to="/app/scripts" icon={<FileText className="h-[18px] w-[18px]" />} label={t('nav.scripts')} collapsed={collapsed} />
            <SidebarLink to="/app/video-studio" icon={<Video className="h-[18px] w-[18px]" />} label={t('nav.videoStudio')} collapsed={collapsed} />
            <SidebarLink to="/app/video-to-text" icon={<FileText className="h-[18px] w-[18px]" />} label="Video to Text" collapsed={collapsed} />
            <SidebarLink to="/app/text-to-video" icon={<Video className="h-[18px] w-[18px]" />} label="Text to Video" collapsed={collapsed} />
            <SidebarLink to="/app/video-pipeline" icon={<FolderKanban className="h-[18px] w-[18px]" />} label="10-Step Repo Hub" collapsed={collapsed} />
            <SidebarLink to="/app/brand-studio" icon={<Palette className="h-[18px] w-[18px]" />} label={t('nav.brandStudio')} collapsed={collapsed} />
          </div>

          {/* Destination 4: My Content group */}
          <div className="pt-2">
            {!collapsed && (
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {t('nav.myContent')}
              </div>
            )}
            <SidebarLink to="/app/projects" icon={<FolderKanban className="h-[18px] w-[18px]" />} label={t('nav.projects')} collapsed={collapsed} />
            <SidebarLink to="/app/publish-hub" icon={<Share2 className="h-[18px] w-[18px]" />} label="6-App Hub & Loop" collapsed={collapsed} />
            <SidebarLink to="/app/calendar" icon={<CalendarDays className="h-[18px] w-[18px]" />} label={t('nav.calendar')} collapsed={collapsed} />
            <SidebarLink to="/app/analytics" icon={<BarChart3 className="h-[18px] w-[18px]" />} label={t('nav.analytics')} collapsed={collapsed} />
            <SidebarLink to="/app/social-accounts" icon={<Share2 className="h-[18px] w-[18px]" />} label={t('nav.socialAccounts')} collapsed={collapsed} />
          </div>

          {/* Destination 5: AI Mentor */}
          <div className="pt-2 border-t border-line/70 mt-2">
            <SidebarLink to="/app/mentor" icon={<MessageSquareText className="h-[18px] w-[18px]" />} label={t('nav.mentor')} collapsed={collapsed} />
          </div>
        </nav>

        <div className="border-t border-line p-3 space-y-1">
          <SidebarLink to="/onboarding" icon={<Sparkles className="h-[18px] w-[18px]" />} label={t('nav.onboarding')} collapsed={collapsed} />
          <SidebarLink to="/app/setup-guide" icon={<FileText className="h-[18px] w-[18px]" />} label="Setup Guide" collapsed={collapsed} />
          <SidebarLink to="/app/settings" icon={<Settings className="h-[18px] w-[18px]" />} label={t('nav.settings')} collapsed={collapsed} />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-surface/95 backdrop-blur border-b border-line px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/app/home" className="md:hidden">
              <Logo compact />
            </Link>
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-sm text-ink-secondary truncate">
              <Link to="/app/home" className="hover:text-ink">
                Studio
              </Link>
              <span className="text-ink-muted">/</span>
              <span className="font-medium text-ink truncate">{currentLabel}</span>
            </nav>
          </div>

          {/* Search */}
          <div ref={searchRef} className="relative flex-1 max-w-md hidden sm:block">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
              placeholder={t('action.search')}
              aria-label="Global workspace search"
              className="w-full rounded-control border border-line bg-canvas pl-9 pr-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-primary"
            />
            {searchOpen && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-card border border-line bg-surface shadow-popover py-2 z-40">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-2 text-xs text-ink-muted">No matching items found.</p>
                ) : (
                  searchResults.map((hit, idx) => (
                    <button
                      key={`${hit.type}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        navigate(hit.href);
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-canvas flex items-center justify-between gap-2"
                    >
                      <span className="text-sm font-medium text-ink truncate">{hit.title}</span>
                      <Badge tone="neutral">{hit.type}</Badge>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {/* Quick language toggle */}
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              aria-label="Toggle language between English and Hindi"
              className="hidden lg:inline-flex items-center px-2.5 py-1.5 rounded-[8px] border border-line text-xs font-medium text-ink-secondary hover:text-ink hover:bg-canvas"
            >
              {lang === 'en' ? 'EN / हिं' : 'हिं / EN'}
            </button>

            {/* Create Dropdown */}
            <div className="relative">
              <Button size="sm" onClick={() => setCreateOpen((o) => !o)} aria-expanded={createOpen}>
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">{t('action.create')}</span>
                <ChevronDown className="h-3.5 w-3.5 hidden sm:inline" />
              </Button>
              {createOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setCreateOpen(false)} />
                  <div className="absolute right-0 mt-2 w-52 rounded-card border border-line bg-surface shadow-popover py-1.5 z-40">
                    {[
                      { label: 'Generate ideas', to: '/app/ideas', icon: Lightbulb },
                      { label: 'Write a script', to: '/app/scripts', icon: FileText },
                      { label: 'Open Video Studio', to: '/app/video-studio', icon: Video },
                      { label: 'Video to Text', to: '/app/video-to-text', icon: FileText },
                      { label: 'Text to Video', to: '/app/text-to-video', icon: Video },
                      { label: 'Create brand kit', to: '/app/brand-studio', icon: Palette },
                      { label: 'Schedule content', to: '/app/calendar', icon: CalendarDays },
                    ].map((item) => (
                      <button
                        key={item.to}
                        type="button"
                        onClick={() => {
                          setCreateOpen(false);
                          navigate(item.to);
                        }}
                        className="w-full px-3.5 py-2 text-sm text-ink hover:bg-canvas flex items-center gap-2.5"
                      >
                        <item.icon className="h-4 w-4 text-ink-secondary" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => {
                setNotifOpen(true);
                loadNotifications();
              }}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative p-2 rounded-[10px] text-ink-secondary hover:text-ink hover:bg-canvas"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary" />
              )}
            </button>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                aria-expanded={profileOpen}
                aria-label="Open profile menu"
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-full border border-line hover:bg-canvas"
              >
                <span className="h-7 w-7 rounded-full bg-primary-soft text-primary text-xs font-semibold flex items-center justify-center">
                  {initials}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-ink-muted hidden sm:block" />
              </button>
              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-60 rounded-card border border-line bg-surface shadow-popover py-2 z-40">
                    <div className="px-4 py-2 border-b border-line">
                      <p className="text-sm font-semibold text-ink truncate">{user?.full_name || 'Creator'}</p>
                      <p className="text-xs text-ink-muted truncate">{user?.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/onboarding/results');
                      }}
                      className="w-full px-4 py-2 text-sm text-ink hover:bg-canvas flex items-center gap-2.5"
                    >
                      <User className="h-4 w-4 text-ink-secondary" />
                      {t('nav.onboarding')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/app/settings');
                      }}
                      className="w-full px-4 py-2 text-sm text-ink hover:bg-canvas flex items-center gap-2.5"
                    >
                      <Settings className="h-4 w-4 text-ink-secondary" />
                      {t('nav.settings')}
                    </button>
                    <div className="border-t border-line mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          logout();
                          navigate('/');
                        }}
                        className="w-full px-4 py-2 text-sm text-error hover:bg-error-soft flex items-center gap-2.5"
                      >
                        <LogOut className="h-4 w-4" />
                        {t('action.signOut')}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main id="main-content" className="flex-1 p-4 md:p-6 lg:p-8 pb-24 md:pb-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile 5-item Bottom Navigation (SRD FR-NAV-1 & FR-NAV-3) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-surface border-t border-line grid grid-cols-5"
      >
        <MobileTab to="/app/home" icon={<Home className="h-5 w-5" />} label={t('nav.home')} />
        <MobileTab to="/app/explore" icon={<Compass className="h-5 w-5" />} label={t('nav.explore')} />
        <MobileTab to="/app/ideas" icon={<Plus className="h-5 w-5" />} label={t('nav.create')} activeOverride={isCreateActive} />
        <MobileTab to="/app/projects" icon={<FolderKanban className="h-5 w-5" />} label="Content" activeOverride={isContentActive} />
        <MobileTab to="/app/mentor" icon={<MessageSquareText className="h-5 w-5" />} label="Mentor" />
      </nav>

      {/* Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/30" role="dialog" aria-modal="true" aria-label="Notifications">
          <div className="w-full max-w-sm bg-surface h-full border-l border-line shadow-popover flex flex-col">
            <div className="h-16 px-5 border-b border-line flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">Notifications</h2>
                {unreadCount > 0 && <Badge tone="primary">{unreadCount}</Badge>}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button type="button" onClick={markAllRead} className="text-xs font-medium text-primary hover:underline">
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="p-1 text-ink-muted hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {notifications.length === 0 ? (
                <p className="text-sm text-ink-muted text-center py-10">You are all caught up.</p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      if (n.action_url) navigate(n.action_url);
                    }}
                    className={`w-full text-left p-3.5 rounded-card border transition-colors ${n.is_read ? 'bg-surface border-line' : 'bg-primary-soft/50 border-primary/20'
                      }`}
                  >
                    <p className="text-sm font-medium text-ink">{n.title}</p>
                    <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{n.message}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SidebarLink({
  to,
  icon,
  label,
  collapsed,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  collapsed: boolean;
}) {
  return (
    <NavLink
      to={to}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors ${isActive
          ? 'bg-primary-soft text-primary'
          : 'text-ink-secondary hover:bg-canvas hover:text-ink'
        } ${collapsed ? 'justify-center' : ''}`
      }
    >
      <span className="shrink-0">{icon}</span>
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  );
}

function MobileTab({
  to,
  icon,
  label,
  activeOverride,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  activeOverride?: boolean;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive || activeOverride ? 'text-primary' : 'text-ink-secondary'
        }`
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  );
}
