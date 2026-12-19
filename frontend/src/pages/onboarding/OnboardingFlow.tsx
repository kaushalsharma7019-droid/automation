import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, Input, Logo, ProgressBar, Select, Skeleton, Textarea } from '../../components/ui';

export interface OnboardingState {
  onboarding_step: string;
  onboarding_completed: boolean;
  onboarding_skipped_steps: string[];
  interests: Array<{ name: string; category: string; intensity: 'curious' | 'interested' | 'passionate' }>;
  skills: Array<{ name: string; proficiency: 'beginner' | 'intermediate' | 'advanced' }>;
  goals: Array<{ goal_type: string; title: string; description?: string; status?: 'active' | 'completed' | 'paused' }>;
  education: string;
  professional_background: string;
  experience_level: string;
  expertise_summary: string;
  age_range?: string;
  qualification?: string;
  target_audience?: string;
  hobbies: string[];
  personal_experiences: string;
  discussion_topics: string[];
  spoken_languages: string[];
  camera_preference: 'on_camera' | 'voice_only' | 'faceless' | 'mixed' | 'undecided';
  available_time_hours_week: number | null;
  budget_tier: 'free' | 'low' | 'moderate' | 'flexible' | 'undecided';
  preferred_platforms: string[];
  preferred_formats: string[];
  generated_profile: any;
  profile_source: string;
  profile_generated_at: string | null;
  documents: Array<{
    id: string;
    filename: string;
    mime_type: string;
    file_size_bytes: number;
    consent_confirmed: boolean;
    derived_summary: string;
    created_at: string;
  }>;
}

const STEPS = [
  { key: 'interests', label: 'Interests', path: '/onboarding/interests' },
  { key: 'experience', label: 'Experience', path: '/onboarding/experience' },
  { key: 'goals', label: 'Goals', path: '/onboarding/goals' },
  { key: 'preferences', label: 'Preferences', path: '/onboarding/preferences' },
  { key: 'results', label: 'Profile Results', path: '/onboarding/results' },
];

const SUGGESTED_INTERESTS = [
  'Technology & AI', 'Science Communication', 'Cooking & Food', 'Personal Finance Basics',
  'Education & Study Tips', 'History & Documentaries', 'Design & Art', 'Health & Fitness',
  'Business & Startups', 'Automotive & Aerospace', 'Books & Storytelling', 'Environment & Agriculture',
];

const GOAL_TYPES = [
  { value: 'education', label: 'Educate & teach' },
  { value: 'entertainment', label: 'Entertain & tell stories' },
  { value: 'personal_brand', label: 'Build a personal brand' },
  { value: 'business', label: 'Grow a business or product' },
  { value: 'community', label: 'Build a niche community' },
  { value: 'income', label: 'Explore monetization carefully' },
];

const PLATFORMS = ['YouTube', 'YouTube Shorts', 'Instagram Reels', 'LinkedIn', 'Podcast platforms'];
const FORMATS = ['Talking-head', 'Faceless explainer', 'Slide lesson', 'Tutorial / screen recording', 'Podcast / interview', 'Vlog', 'Product demo', 'Animation / storytelling'];
const LANGUAGES = ['English', 'Hindi', 'Hinglish', 'Tamil', 'Telugu', 'Marathi', 'Bengali', 'Gujarati', 'Kannada', 'Malayalam'];

function useSpeechDictation(onResult: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const supported = Boolean(SpeechRec);

  const toggle = () => {
    if (!supported) return;
    if (listening) {
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) onResult(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  };

  return { supported, listening, toggle };
}

export function OnboardingFlow() {
  const { step: routeStep } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const currentStep = STEPS.some((s) => s.key === routeStep) ? (routeStep as string) : 'interests';
  const stepIndex = STEPS.findIndex((s) => s.key === currentStep);

  const [data, setData] = useState<OnboardingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Local input states
  const [interestInput, setInterestInput] = useState('');
  const [hobbyInput, setHobbyInput] = useState('');
  const [topicInput, setTopicInput] = useState('');
  const [skillInput, setSkillInput] = useState('');
  const [skillProf, setSkillProf] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [goalType, setGoalType] = useState('education');
  const [goalTitle, setGoalTitle] = useState('');

  // Document upload consent state
  const [consentChecked, setConsentChecked] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<OnboardingState>('/api/onboarding');
      setData(res);
    } catch (err: any) {
      toast.show(err?.message || 'Could not load onboarding data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const dictation = useSpeechDictation((transcript) => {
    if (!data) return;
    if (currentStep === 'experience') {
      setData({ ...data, personal_experiences: (data.personal_experiences ? data.personal_experiences + ' ' : '') + transcript });
      toast.show('Voice note added to your text.', 'success');
    } else if (currentStep === 'interests') {
      setInterestInput(transcript);
      toast.show('Captured interest via voice.', 'success');
    }
  });

  const saveStep = async (opts?: { skipped?: boolean; nextPath?: string; generateAfter?: boolean }) => {
    if (!data) return;
    setSaving(true);
    try {
      const saved = await apiRequest<OnboardingState>('/api/onboarding', {
        method: 'PUT',
        body: JSON.stringify({
          step: currentStep,
          skipped: Boolean(opts?.skipped),
          interests: data.interests,
          hobbies: data.hobbies,
          discussion_topics: data.discussion_topics,
          education: data.education,
          professional_background: data.professional_background,
          experience_level: data.experience_level,
          expertise_summary: data.expertise_summary,
          age_range: data.age_range || '',
          qualification: data.qualification || '',
          target_audience: data.target_audience || '',
          personal_experiences: data.personal_experiences,
          skills: data.skills,
          goals: data.goals,
          spoken_languages: data.spoken_languages,
          camera_preference: data.camera_preference,
          available_time_hours_week: data.available_time_hours_week,
          budget_tier: data.budget_tier,
          preferred_platforms: data.preferred_platforms,
          preferred_formats: data.preferred_formats,
        }),
      });
      setData(saved);
      if (opts?.generateAfter) {
        await handleGenerateProfile();
        return;
      }
      if (opts?.nextPath) {
        navigate(opts.nextPath);
      } else {
        toast.show('Progress saved.', 'success');
      }
    } catch (err: any) {
      toast.show(err?.message || 'Could not save progress.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateProfile = async () => {
    setGenerating(true);
    try {
      const updated = await apiRequest<OnboardingState>('/api/onboarding/generate-profile', { method: 'POST' });
      setData(updated);
      toast.show('Your Creator Profile has been generated.', 'success');
      navigate('/onboarding/results');
    } catch (err: any) {
      toast.show(err?.message || 'Could not generate profile.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!consentChecked) {
      toast.show('Please confirm explicit consent before uploading a personal document.', 'error');
      e.target.value = '';
      return;
    }
    setUploadingDoc(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('consent_confirmed', 'true');
      const uploaded = await apiRequest<OnboardingState['documents'][number]>('/api/onboarding/documents', {
        method: 'POST',
        body: formData,
      });
      setData((prev) => (prev ? { ...prev, documents: [uploaded, ...prev.documents] } : prev));
      setConsentChecked(false);
      toast.show('Document uploaded privately.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Upload failed.', 'error');
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await apiRequest(`/api/onboarding/documents/${docId}`, { method: 'DELETE' });
      setData((prev) => (prev ? { ...prev, documents: prev.documents.filter((d) => d.id !== docId) } : prev));
      toast.show('Document and derived data removed.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not remove document.', 'error');
    }
  };

  const addInterest = (name: string) => {
    const clean = name.trim();
    if (!clean || !data) return;
    if (data.interests.some((i) => i.name.toLowerCase() === clean.toLowerCase())) return;
    setData({ ...data, interests: [...data.interests, { name: clean, category: 'general', intensity: 'interested' }] });
    setInterestInput('');
  };

  const addChip = (field: 'hobbies' | 'discussion_topics', value: string, clear: () => void) => {
    const clean = value.trim();
    if (!clean || !data) return;
    if (data[field].some((v) => v.toLowerCase() === clean.toLowerCase())) return;
    setData({ ...data, [field]: [...data[field], clean] });
    clear();
  };

  const toggleMulti = (field: 'spoken_languages' | 'preferred_platforms' | 'preferred_formats', value: string) => {
    if (!data) return;
    const list = data[field];
    const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
    setData({ ...data, [field]: next });
  };

  const progressPct = Math.round(((stepIndex + 1) / STEPS.length) * 100);

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-3xl space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-surface border-b border-line h-16 px-4 sm:px-6 flex items-center justify-between">
        <Link to="/app/home">
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-xs text-ink-muted">Every question is optional & skippable</span>
          <Button variant="outline" size="sm" onClick={() => navigate('/app/home')}>
            Go to Studio
          </Button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Stepper */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>Step {stepIndex + 1} of {STEPS.length}</span>
            <span>{progressPct}%</span>
          </div>
          <ProgressBar value={progressPct} />
          <div className="grid grid-cols-5 gap-2 pt-1">
            {STEPS.map((s, i) => (
              <button
                key={s.key}
                type="button"
                onClick={() => navigate(s.path)}
                className={`text-left px-2.5 py-2 rounded-[10px] border text-xs font-medium transition-colors truncate ${
                  s.key === currentStep
                    ? 'bg-primary-soft border-primary/30 text-primary'
                    : i < stepIndex
                      ? 'bg-surface border-line text-ink'
                      : 'bg-canvas border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                <span className="hidden sm:inline">{i + 1}. </span>{s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Step Body */}
        <Card className="p-6 sm:p-8 space-y-6">
          {currentStep === 'interests' && (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink">What sparks your curiosity?</h1>
                <p className="text-sm text-ink-secondary mt-1">Add interests, hobbies, or topics you enjoy discussing. Skip anything if you are unsure.</p>
              </div>

              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    label="Add an interest or passion"
                    value={interestInput}
                    onChange={(e) => setInterestInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addInterest(interestInput))}
                    placeholder="e.g. Space technology, Indian cooking, teaching math"
                    className="flex-1"
                  />
                  <div className="flex items-end gap-2">
                    <Button type="button" variant="outline" onClick={() => addInterest(interestInput)}>
                      <Plus className="h-4 w-4" /> Add
                    </Button>
                    {dictation.supported && (
                      <Button
                        type="button"
                        variant={dictation.listening ? 'danger' : 'ghost'}
                        onClick={dictation.toggle}
                        aria-label="Dictate interest using microphone"
                        title="Voice input (browser SpeechRecognition)"
                      >
                        {dictation.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      </Button>
                    )}
                  </div>
                </div>

                {data.interests.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {data.interests.map((item) => (
                      <span key={item.name} className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft text-primary border border-primary/20 px-3 py-1 text-xs font-medium">
                        {item.name}
                        <button
                          type="button"
                          onClick={() => setData({ ...data, interests: data.interests.filter((x) => x.name !== item.name) })}
                          aria-label={`Remove ${item.name}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  <p className="text-xs font-medium text-ink-muted mb-2">Quick suggestions</p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_INTERESTS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => addInterest(s)}
                        className="rounded-full border border-line bg-canvas px-3 py-1 text-xs text-ink-secondary hover:border-primary hover:text-primary transition-colors"
                      >
                        + {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-line">
                <div className="space-y-2">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Input
                        label="Hobbies (optional)"
                        value={hobbyInput}
                        onChange={(e) => setHobbyInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addChip('hobbies', hobbyInput, () => setHobbyInput('')))}
                        placeholder="e.g. Photography, chess"
                      />
                    </div>
                    <Button type="button" variant="outline" onClick={() => addChip('hobbies', hobbyInput, () => setHobbyInput(''))}>Add</Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {data.hobbies.map((h) => (
                      <Badge key={h} tone="neutral">
                        {h}
                        <button type="button" onClick={() => setData({ ...data, hobbies: data.hobbies.filter((x) => x !== h) })} className="ml-1">×</button>
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Input
                        label="Topics people ask you about"
                        value={topicInput}
                        onChange={(e) => setTopicInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addChip('discussion_topics', topicInput, () => setTopicInput('')))}
                        placeholder="e.g. Career advice, gadgets"
                      />
                    </div>
                    <Button type="button" variant="outline" onClick={() => addChip('discussion_topics', topicInput, () => setTopicInput(''))}>Add</Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {data.discussion_topics.map((t) => (
                      <Badge key={t} tone="neutral">
                        {t}
                        <button type="button" onClick={() => setData({ ...data, discussion_topics: data.discussion_topics.filter((x) => x !== t) })} className="ml-1">×</button>
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {currentStep === 'experience' && (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink">Your background, skills & knowledge</h1>
                <p className="text-sm text-ink-secondary mt-1">Students, professionals, homemakers, teachers, retirees—all experiences are valuable here.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  label="Education (optional)"
                  value={data.education}
                  onChange={(e) => setData({ ...data, education: e.target.value })}
                  placeholder="e.g. B.Sc Physics, self-taught designer"
                />
                <Select
                  label="Content creation experience"
                  value={data.experience_level}
                  onChange={(e) => setData({ ...data, experience_level: e.target.value })}
                >
                  <option value="beginner">Complete beginner</option>
                  <option value="some_experience">Tried posting a few times</option>
                  <option value="intermediate">Intermediate creator</option>
                  <option value="advanced">Advanced / experienced</option>
                </Select>
              </div>

              <Input
                label="Professional background or daily role (optional)"
                value={data.professional_background}
                onChange={(e) => setData({ ...data, professional_background: e.target.value })}
                placeholder="e.g. School teacher, software engineer, small business owner"
              />

              <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-line">
                <Select
                  label="Age range (optional — SRD v2)"
                  value={data.age_range || ''}
                  onChange={(e) => setData({ ...data, age_range: e.target.value })}
                >
                  <option value="">Prefer not to say</option>
                  <option value="under_18">Under 18</option>
                  <option value="18_24">18–24</option>
                  <option value="25_34">25–34</option>
                  <option value="35_44">35–44</option>
                  <option value="45_54">45–54</option>
                  <option value="55_plus">55+</option>
                </Select>
                <Input
                  label="Qualification (optional)"
                  value={data.qualification || ''}
                  onChange={(e) => setData({ ...data, qualification: e.target.value })}
                  placeholder="e.g. Graduate, Diploma, Self-taught"
                />
                <Input
                  label="Target audience you want to reach"
                  value={data.target_audience || ''}
                  onChange={(e) => setData({ ...data, target_audience: e.target.value })}
                  placeholder="e.g. College students in India"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-ink">Personal experiences or knowledge you want to share</label>
                  {dictation.supported && (
                    <Button type="button" size="sm" variant={dictation.listening ? 'danger' : 'ghost'} onClick={dictation.toggle}>
                      {dictation.listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      {dictation.listening ? 'Listening…' : 'Voice dictate'}
                    </Button>
                  )}
                </div>
                <Textarea
                  value={data.personal_experiences}
                  onChange={(e) => setData({ ...data, personal_experiences: e.target.value })}
                  placeholder="Briefly describe projects, life lessons, or subjects you feel comfortable explaining."
                />
              </div>

              {/* Skills */}
              <div className="space-y-2.5 pt-2 border-t border-line">
                <div className="grid sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-7">
                    <Input
                      label="Skills (optional)"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      placeholder="e.g. Teaching, video editing, storytelling"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Select label="Level" value={skillProf} onChange={(e) => setSkillProf(e.target.value as any)}>
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        const clean = skillInput.trim();
                        if (!clean) return;
                        setData({ ...data, skills: [...data.skills, { name: clean, proficiency: skillProf }] });
                        setSkillInput('');
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
                {data.skills.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {data.skills.map((sk, idx) => (
                      <Badge key={`${sk.name}-${idx}`} tone="secondary">
                        {sk.name} · {sk.proficiency}
                        <button type="button" onClick={() => setData({ ...data, skills: data.skills.filter((_, i) => i !== idx) })} className="ml-1">×</button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Consent-gated Document Upload (SRD FR-ONB-2 & FR-ONB-7) */}
              <div className="rounded-card border border-line bg-canvas p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-secondary shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-ink">Optional resume, notes, or portfolio upload</h3>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      Stored privately. You can permanently remove any uploaded file and its derived summary at any time.
                    </p>
                  </div>
                </div>
                <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-0.5 rounded border-line text-primary focus:ring-primary"
                  />
                  <span>
                    I explicitly consent to uploading this document to my private CreatorPilot AI workspace.
                  </span>
                </label>
                <div className="flex items-center gap-3">
                  <label className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-control border text-xs font-medium transition-colors ${
                    consentChecked ? 'bg-surface border-line text-ink hover:bg-primary-soft cursor-pointer' : 'bg-canvas border-line text-ink-muted cursor-not-allowed'
                  }`}>
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingDoc ? 'Uploading…' : 'Choose file (.pdf, .txt, .md, .docx)'}
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.txt,.md,.doc,.docx"
                      disabled={!consentChecked || uploadingDoc}
                      onChange={handleUploadDoc}
                    />
                  </label>
                </div>
                {data.documents.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {data.documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between gap-3 rounded-control bg-surface border border-line px-3 py-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 text-primary shrink-0" />
                          <span className="font-medium text-ink truncate">{doc.filename}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          aria-label={`Delete ${doc.filename}`}
                          className="text-error hover:underline inline-flex items-center gap-1 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {currentStep === 'goals' && (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink">What would you like to achieve?</h1>
                <p className="text-sm text-ink-secondary mt-1">Add one or more creator goals. CreatorPilot AI focuses on sustainable habits—never unrealistic promises.</p>
              </div>

              <div className="grid sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <Select label="Goal category" value={goalType} onChange={(e) => setGoalType(e.target.value)}>
                    {GOAL_TYPES.map((g) => (
                      <option key={g.value} value={g.value}>{g.label}</option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-6">
                  <Input
                    label="Your goal"
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    placeholder="e.g. Publish my first 5 clear explainer videos"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      const clean = goalTitle.trim();
                      if (!clean) return;
                      setData({ ...data, goals: [...data.goals, { goal_type: goalType, title: clean, status: 'active' }] });
                      setGoalTitle('');
                    }}
                  >
                    Add
                  </Button>
                </div>
              </div>

              {data.goals.length > 0 && (
                <div className="space-y-2">
                  {data.goals.map((g, idx) => (
                    <div key={`${g.title}-${idx}`} className="flex items-center justify-between gap-3 rounded-control border border-line bg-canvas/60 px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-ink">{g.title}</p>
                        <p className="text-xs text-ink-muted capitalize">{g.goal_type.replace('_', ' ')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setData({ ...data, goals: data.goals.filter((_, i) => i !== idx) })}
                        className="text-ink-muted hover:text-error"
                        aria-label={`Remove goal ${g.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-line">
                <Input
                  label="Available time per week (hours)"
                  type="number"
                  min={0}
                  max={100}
                  value={data.available_time_hours_week ?? ''}
                  onChange={(e) =>
                    setData({ ...data, available_time_hours_week: e.target.value === '' ? null : Number(e.target.value) })
                  }
                  placeholder="e.g. 5"
                  hint="Helps keep your recommended format realistic."
                />
                <Select
                  label="Starting budget comfort"
                  value={data.budget_tier}
                  onChange={(e) => setData({ ...data, budget_tier: e.target.value as any })}
                >
                  <option value="free">Free tools & smartphone only</option>
                  <option value="low">Low budget (basic mic / light)</option>
                  <option value="moderate">Moderate setup</option>
                  <option value="flexible">Flexible budget</option>
                  <option value="undecided">Undecided</option>
                </Select>
              </div>
            </>
          )}

          {currentStep === 'preferences' && (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink">How do you prefer to create?</h1>
                <p className="text-sm text-ink-secondary mt-1">Choose your languages, camera comfort, platforms, and formats.</p>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-ink">Camera preference</p>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {[
                    { value: 'on_camera', label: 'On camera', desc: 'Talking-head / direct video' },
                    { value: 'voice_only', label: 'Voice only', desc: 'Narration & screen recordings' },
                    { value: 'faceless', label: 'Faceless', desc: 'Slides, stock & visual essays' },
                    { value: 'mixed', label: 'Mixed', desc: 'Depends on the topic' },
                    { value: 'undecided', label: 'Undecided', desc: 'Help me explore options' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setData({ ...data, camera_preference: opt.value as any })}
                      className={`text-left rounded-card border p-3.5 transition-colors ${
                        data.camera_preference === opt.value
                          ? 'border-primary bg-primary-soft/60'
                          : 'border-line bg-surface hover:bg-canvas'
                      }`}
                    >
                      <p className="text-sm font-semibold text-ink">{opt.label}</p>
                      <p className="text-xs text-ink-secondary mt-0.5">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-line">
                <p className="text-sm font-medium text-ink">Spoken languages</p>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map((l) => {
                    const active = data.spoken_languages.includes(l);
                    return (
                      <button
                        key={l}
                        type="button"
                        onClick={() => toggleMulti('spoken_languages', l)}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                          active ? 'bg-primary text-white border-primary' : 'bg-surface border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {active && '✓ '}{l}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-line">
                <p className="text-sm font-medium text-ink">Preferred platforms</p>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => {
                    const active = data.preferred_platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggleMulti('preferred_platforms', p)}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                          active ? 'bg-secondary text-white border-secondary' : 'bg-surface border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {active && '✓ '}{p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-line">
                <p className="text-sm font-medium text-ink">Preferred content formats</p>
                <div className="flex flex-wrap gap-2">
                  {FORMATS.map((f) => {
                    const active = data.preferred_formats.includes(f);
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => toggleMulti('preferred_formats', f)}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                          active ? 'bg-primary text-white border-primary' : 'bg-surface border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {active && '✓ '}{f}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {currentStep === 'results' && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Badge tone="warning">AI-generated suggestion</Badge>
                    <Badge tone="neutral">
                      Source: {data.profile_source === 'ai_claude' ? 'Claude API' : 'Transparent rule engine'}
                    </Badge>
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-ink">Your Creator Profile</h1>
                  <p className="text-sm text-ink-secondary mt-1">
                    Every recommendation explains why it was made based on the answers you saved.
                  </p>
                </div>
                <Button variant="outline" size="sm" loading={generating} onClick={handleGenerateProfile}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Regenerate profile
                </Button>
              </div>

              {!data.generated_profile?.strengths ? (
                <div className="rounded-card border border-dashed border-line p-8 text-center space-y-3">
                  <Sparkles className="h-8 w-8 text-primary mx-auto" />
                  <h2 className="text-base font-semibold text-ink">Ready to build your profile</h2>
                  <p className="text-sm text-ink-secondary max-w-md mx-auto">
                    Generate your personalized summary using whatever answers you have shared so far. You can always refine and regenerate later.
                  </p>
                  <Button loading={generating} onClick={handleGenerateProfile}>
                    Generate Creator Profile
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {data.generated_profile.disclaimer && (
                    <div className="rounded-control border border-warning/30 bg-warning-soft p-3.5 text-xs text-ink leading-relaxed">
                      <strong>Transparency note:</strong> {data.generated_profile.disclaimer}
                    </div>
                  )}

                  <div className="grid md:grid-cols-2 gap-4">
                    <ProfileSection title="Strengths">
                      {(data.generated_profile.strengths || []).map((s: any, i: number) => (
                        <div key={i} className="space-y-0.5">
                          <p className="text-sm font-medium text-ink">{s.label}</p>
                          <p className="text-xs text-ink-secondary">Why: {s.reason}</p>
                        </div>
                      ))}
                    </ProfileSection>

                    <ProfileSection title="Suitable formats">
                      {(data.generated_profile.suitable_formats || []).map((f: any, i: number) => (
                        <div key={i} className="space-y-0.5">
                          <p className="text-sm font-medium text-ink">{f.format}</p>
                          <p className="text-xs text-ink-secondary">Why: {f.reason}</p>
                        </div>
                      ))}
                    </ProfileSection>

                    <ProfileSection title="Recommended platforms">
                      {(data.generated_profile.recommended_platforms || []).map((p: any, i: number) => (
                        <div key={i} className="space-y-0.5">
                          <p className="text-sm font-medium text-ink">{p.platform}</p>
                          <p className="text-xs text-ink-secondary">Why: {p.reason}</p>
                        </div>
                      ))}
                    </ProfileSection>

                    <ProfileSection title="Potential audience & difficulty">
                      <div>
                        <p className="text-sm font-medium text-ink">{data.generated_profile.potential_audience?.summary}</p>
                        <p className="text-xs text-ink-secondary mt-0.5">Why: {data.generated_profile.potential_audience?.reason}</p>
                      </div>
                      <div className="pt-2 border-t border-line">
                        <p className="text-sm font-medium text-ink">Difficulty: {data.generated_profile.difficulty_level?.level}</p>
                        <p className="text-xs text-ink-secondary mt-0.5">Why: {data.generated_profile.difficulty_level?.reason}</p>
                      </div>
                    </ProfileSection>
                  </div>

                  <ProfileSection title="Possible monetization pathways (no guarantees)">
                    <div className="grid sm:grid-cols-2 gap-3">
                      {(data.generated_profile.monetization_opportunities || []).map((m: any, i: number) => (
                        <div key={i} className="rounded-control border border-line bg-surface p-3">
                          <p className="text-sm font-medium text-ink">{m.option}</p>
                          <p className="text-xs text-ink-secondary mt-1">Why: {m.reason}</p>
                        </div>
                      ))}
                    </div>
                  </ProfileSection>

                  <ProfileSection title="Starter learning roadmap">
                    <div className="space-y-2.5">
                      {(data.generated_profile.learning_roadmap || []).map((step: any) => (
                        <div key={step.step} className="flex items-start gap-3">
                          <span className="h-6 w-6 rounded-full bg-primary-soft text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                            {step.step}
                          </span>
                          <div>
                            <p className="text-sm font-medium text-ink">{step.title}</p>
                            <p className="text-xs text-ink-secondary">{step.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ProfileSection>
                </div>
              )}
            </>
          )}

          {/* Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-line">
            <div>
              {stepIndex > 0 && (
                <Button variant="ghost" onClick={() => navigate(STEPS[stepIndex - 1].path)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {currentStep !== 'results' && (
                <Button
                  variant="ghost"
                  disabled={saving || generating}
                  onClick={() =>
                    saveStep({
                      skipped: true,
                      nextPath: stepIndex < STEPS.length - 2 ? STEPS[stepIndex + 1].path : undefined,
                      generateAfter: stepIndex === STEPS.length - 2,
                    })
                  }
                >
                  Skip step
                </Button>
              )}
              {currentStep === 'preferences' ? (
                <Button
                  loading={saving || generating}
                  onClick={() => saveStep({ generateAfter: true })}
                >
                  <Sparkles className="h-4 w-4" /> Save & generate profile
                </Button>
              ) : currentStep === 'results' ? (
                <Button onClick={() => navigate('/app/home')}>
                  <Check className="h-4 w-4" /> Continue to Home
                </Button>
              ) : (
                <Button
                  loading={saving}
                  onClick={() => saveStep({ nextPath: STEPS[stepIndex + 1].path })}
                >
                  Save & continue <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function ProfileSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-canvas/50 p-4 space-y-3">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
