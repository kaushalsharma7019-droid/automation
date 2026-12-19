import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, ShieldAlert, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, Input, Modal, Select, Skeleton } from '../../components/ui';

interface ProviderInfo {
  name: string;
  category: string;
  configured: boolean;
  mode: string;
  message: string;
  required_env: string[];
}

interface SettingsSummary {
  user: {
    id: string;
    email: string;
    full_name: string;
    preferred_language: 'en' | 'hi';
    font_scale: 'normal' | 'large' | 'xl';
    high_contrast: boolean;
    created_at: string;
  };
  subscription: {
    plan_code: string;
    status: string;
    credits_remaining: number;
  };
  usage_records_count: number;
  providers: ProviderInfo[];
}

export function SettingsPage() {
  const { applyUserPrefs, logout, refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<SettingsSummary | null>(null);
  const [fullName, setFullName] = useState('');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [fontScale, setFontScale] = useState<'normal' | 'large' | 'xl'>('normal');
  const [highContrast, setHighContrast] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    apiRequest<SettingsSummary>('/api/settings')
      .then((res) => {
        setSummary(res);
        setFullName(res.user.full_name);
        setLanguage(res.user.preferred_language);
        setFontScale(res.user.font_scale);
        setHighContrast(res.user.high_contrast);
      })
      .catch((err) => toast.show(err?.message || 'Failed to load settings.', 'error'));
  }, [toast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiRequest<any>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName.trim(),
          preferred_language: language,
          font_scale: fontScale,
          high_contrast: highContrast,
        }),
      });
      applyUserPrefs(updated);
      await refreshUser();
      toast.show('Settings saved.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not update settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await apiRequest<any>('/api/settings/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `creatorpilot-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.show('Data export downloaded.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Export failed.', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/settings/account', {
        method: 'DELETE',
        body: JSON.stringify({ confirm_email: confirmEmail }),
      });
      toast.show(res.message, 'info');
      setDeleteOpen(false);
      logout();
      navigate('/');
    } catch (err: any) {
      toast.show(err?.message || 'Could not delete account.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (!summary) {
    return (
      <div className="space-y-4 max-w-4xl">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Settings & Privacy</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Manage your profile, language, accessibility, connected providers, and personal data.
        </p>
      </div>

      {/* Account & Accessibility */}
      <Card>
        <form onSubmit={handleSave} className="space-y-5">
          <h2 className="text-base font-semibold text-ink">Account, Language & Accessibility</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <Input label="Email address" value={summary.user.email} disabled hint="Account identifier" />
            <Select label="Interface language" value={language} onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}>
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </Select>
            <Select label="Readable font size" value={fontScale} onChange={(e) => setFontScale(e.target.value as any)}>
              <option value="normal">Normal (16px)</option>
              <option value="large">Large (17.5px)</option>
              <option value="xl">Extra large (19px)</option>
            </Select>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setHighContrast(e.target.checked)}
              className="rounded border-line text-primary focus:ring-primary"
            />
            Enable high-contrast mode (WCAG 2.1 AA target)
          </label>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>Save preferences</Button>
          </div>
        </form>
      </Card>

      {/* Integration & Provider Status (SRD Honest Configuration Disclosure) */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Integration & Provider Readiness</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            All API keys stay exclusively on the server. Unconfigured services show honest status instead of simulated outputs.
          </p>
        </div>
        <div className="divide-y divide-line">
          {summary.providers.map((p) => (
            <div key={p.name} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-ink">{p.name}</p>
                <p className="text-xs text-ink-secondary">{p.message}</p>
              </div>
              <div className="shrink-0">
                {p.mode === 'live' ? (
                  <Badge tone="success"><CheckCircle2 className="h-3 w-3" /> Configured</Badge>
                ) : p.mode === 'fallback' ? (
                  <Badge tone="warning">Local / Fallback Mode</Badge>
                ) : (
                  <Badge tone="neutral">Configuration Required</Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Data Export & Deletion (SRD NFR-2 / NFR-11) */}
      <Card className="space-y-4">
        <h2 className="text-base font-semibold text-ink">Privacy, Data Export & Deletion</h2>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-control border border-line bg-canvas/50 p-4">
          <div>
            <p className="text-sm font-medium text-ink">Export your personal data</p>
            <p className="text-xs text-ink-secondary">Download a JSON copy of your profile, interests, skills, goals, and workspace items.</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" /> Export JSON
          </Button>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-control border border-error/30 bg-error-soft/50 p-4">
          <div>
            <p className="text-sm font-medium text-error">Delete account</p>
            <p className="text-xs text-ink-secondary">Deactivates your account immediately and schedules hard deletion after 30 days.</p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" /> Delete account
          </Button>
        </div>
      </Card>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Confirm account deletion">
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-control bg-error-soft p-3 text-xs text-error">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>This will immediately sign you out and schedule permanent data removal after 30 days.</span>
          </div>
          <Input
            label={`Type ${summary.user.email} to confirm`}
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            placeholder={summary.user.email}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              loading={deleting}
              disabled={confirmEmail.trim().toLowerCase() !== summary.user.email.toLowerCase()}
              onClick={handleDeleteAccount}
            >
              Confirm delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
