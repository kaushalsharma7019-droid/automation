import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  FileText,
  Layers,
  Lightbulb,
  Menu,
  MessageSquareText,
  Mic,
  MonitorPlay,
  Palette,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import { Badge, Button, Card, Logo } from '../../components/ui';

interface Plan {
  code: string;
  name: string;
  price_label: string;
  billing_note: string;
  highlight: boolean;
  credits_per_month: number;
  features: string[];
}

const FALLBACK_PLANS: Plan[] = [
  {
    code: 'free',
    name: 'Free',
    price_label: '$0',
    billing_note: 'Start exploring with no card required',
    highlight: false,
    credits_per_month: 50,
    features: ['Personal creator discovery & profile', 'Up to 30 content ideas per week', 'Basic script workspace & teleprompter', 'Up to 3 active content projects', 'Beginner AI Mentor guidance'],
  },
  {
    code: 'creator',
    name: 'Creator',
    price_label: '$19',
    billing_note: 'per month · planned tier',
    highlight: true,
    credits_per_month: 400,
    features: ['Higher AI reasoning & ideation limits', 'Multilingual scripts (EN / HI / Hinglish)', 'Video Studio credits, subtitles & voiceover', 'Channel branding kit & thumbnail concepts', 'Content calendar & reminders'],
  },
  {
    code: 'pro',
    name: 'Pro',
    price_label: '$49',
    billing_note: 'per month · planned tier',
    highlight: false,
    credits_per_month: 1500,
    features: ['Advanced video studio processing limits', 'Research assistance with source checks', 'Analytics workspace & AI performance insights', 'Cross-format repurposing workflows', 'Beginner & advanced AI Mentor modes'],
  },
  {
    code: 'business',
    name: 'Business',
    price_label: '$129',
    billing_note: 'per month · planned tier',
    highlight: false,
    credits_per_month: 5000,
    features: ['Team accounts & shared workspaces', 'Unlimited brand kits & multiple profiles', 'Business promo & approval workflows', 'Usage records by user, feature & provider', 'Priority support & security review'],
  },
];

const FORMATS = [
  { title: 'Talking-head', desc: 'Camera preview, teleprompter, retakes, trim, and subtitles.', icon: UserCheck },
  { title: 'Faceless video', desc: 'Licensed stock, AI visuals, motion overlays, and narration.', icon: Layers },
  { title: 'Educational slides', desc: 'Lesson decks, whiteboard explanations, and step-by-step demos.', icon: BookOpen },
  { title: 'Tutorials & screen', desc: 'Walkthroughs for software, skills, and practical workflows.', icon: MonitorPlay },
  { title: 'Podcast & interview', desc: 'Multi-speaker clips, labels, audio cleanup, and highlights.', icon: Mic },
  { title: 'Vlog & lifestyle', desc: 'Multi-clip sequencing, location captions, and pacing.', icon: Video },
  { title: 'Animation & story', desc: 'Scene-based storytelling with illustrated visual beats.', icon: Sparkles },
  { title: 'Product & business', desc: 'Honest demos, reviews, promos, and explainer assets.', icon: Palette },
];

const FAQS = [
  {
    q: 'Do I need to know my niche before signing up?',
    a: 'No. CreatorPilot AI is designed for complete beginners as well as experienced creators. Every onboarding question is skippable so your profile can grow gradually.',
  },
  {
    q: 'Do I have to appear on camera?',
    a: 'Never. During onboarding you can choose on-camera, voice-only, faceless, mixed, or undecided—and change it anytime.',
  },
  {
    q: 'Does CreatorPilot AI guarantee views, followers, or income?',
    a: 'No. We never promise growth or earnings. Every suggestion is clearly labelled as an AI-generated suggestion rather than guaranteed market outcomes.',
  },
  {
    q: 'Do you ever ask for my YouTube or Instagram password?',
    a: 'Never. Official social connections use OAuth authorization only. When an integration is not configured, you get a guided manual publishing workflow.',
  },
  {
    q: 'What languages are supported?',
    a: 'The interface supports English and Hindi today, and the script roadmap covers English, Hindi, Hinglish, and extensible regional languages.',
  },
  {
    q: 'Can I export or delete my personal data?',
    a: 'Yes. Settings includes a one-click JSON export of your profile and workspace data, plus document-level and full account deletion controls.',
  },
];

const PREVIEW_TABS = [
  {
    id: 'profile',
    label: 'Creator Profile',
    heading: 'Clear recommendations with transparent reasoning',
    body: 'Every suggested format, platform, and roadmap step explains why it was chosen from your own interests, skills, language, and weekly time budget.',
    bullets: [
      'Grounded strictly in your saved onboarding answers',
      'Edit answers and regenerate anytime',
      'Upload notes or resumes only with explicit consent',
    ],
  },
  {
    id: 'explore',
    label: 'Explore & Compare',
    heading: 'Compare content fields side by side',
    body: 'Browse eight core categories—from Education and Technology to Specialized fields like aerospace and agriculture—and clearly separate suggestions from verified data.',
    bullets: [
      'Equipment, difficulty, and beginner accessibility overview',
      'Differentiation angles and what to learn first',
      'Zero fake demand charts or inflated earnings claims',
    ],
  },
  {
    id: 'studio',
    label: 'Script & Studio',
    heading: 'From idea to structured script and real FFmpeg export',
    body: 'Plan hooks, sections, examples, and CTAs in one calm workspace, then move to the multi-format Video Studio with license tracking built in.',
    bullets: [
      'English, Hindi, and Hinglish script workflows',
      'Teleprompter and version history roadmap',
      'Exports only report success after real output validation',
    ],
  },
];

export function LandingPage() {
  const [plans, setPlans] = useState<Plan[]>(FALLBACK_PLANS);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewTab, setPreviewTab] = useState('profile');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/plans')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.plans?.length) setPlans(data.plans);
      })
      .catch(() => {
        // Fallback plans already rendered
      });
  }, []);

  const activePreview = PREVIEW_TABS.find((t) => t.id === previewTab) || PREVIEW_TABS[0];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Nav */}
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <Logo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-secondary">
            <a href="#features" className="hover:text-ink transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-ink transition-colors">How it works</a>
            <a href="#formats" className="hover:text-ink transition-colors">Formats</a>
            <a href="#pricing" className="hover:text-ink transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-ink transition-colors">FAQ</a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <Link to="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link to="/signup">
              <Button size="sm">
                Start free
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-[8px] text-ink-secondary hover:bg-canvas"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-line bg-surface px-4 py-4 space-y-3">
            {['features', 'how-it-works', 'formats', 'pricing', 'faq'].map((id) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-medium text-ink-secondary py-1 capitalize"
              >
                {id.replace('-', ' ')}
              </a>
            ))}
            <div className="pt-2 border-t border-line flex gap-2">
              <Link to="/login" className="flex-1"><Button variant="outline" className="w-full">Sign in</Button></Link>
              <Link to="/signup" className="flex-1"><Button className="w-full">Start free</Button></Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-14 lg:pt-24 lg:pb-20">
        <div className="max-w-3xl mx-auto text-center">
          <Badge tone="primary" className="mb-5">
            Discover Your Voice. Create Your Content. Build Your Audience.
          </Badge>
          <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-ink leading-[1.12]">
            Go from blank page to confident content creator.
          </h1>
          <p className="mt-5 text-base sm:text-lg text-ink-secondary leading-relaxed max-w-2xl mx-auto">
            CreatorPilot AI turns your real interests, knowledge, and goals into a clear content direction, structured scripts, multi-format videos, and honest growth guidance—all in one calm workspace.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/prototype" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto px-6">
                Try working prototype
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/signup" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">
                Create free account
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-xs text-ink-muted">
            No card required · Every onboarding step is skippable · OAuth-only social connections
          </p>
        </div>

        {/* Interactive Product Preview */}
        <div id="preview" className="mt-14 max-w-5xl mx-auto">
          <div className="rounded-[18px] border border-line bg-surface shadow-card overflow-hidden">
            <div className="border-b border-line bg-canvas/70 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-line" />
                <span className="ml-2 text-xs text-ink-muted font-medium">CreatorPilot AI Workspace Preview</span>
              </div>
              <div className="flex items-center gap-1 rounded-[10px] bg-surface border border-line p-1">
                {PREVIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewTab(tab.id)}
                    className={`px-3 py-1 rounded-[7px] text-xs font-medium transition-colors ${
                      previewTab === tab.id ? 'bg-primary text-white' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-12 gap-6 p-6 sm:p-8 items-center">
              <div className="md:col-span-6 space-y-4">
                <Badge tone="secondary">Interactive Preview</Badge>
                <h2 className="text-2xl font-semibold text-ink tracking-tight">{activePreview.heading}</h2>
                <p className="text-sm text-ink-secondary leading-relaxed">{activePreview.body}</p>
                <ul className="space-y-2.5 pt-1">
                  {activePreview.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-sm text-ink">
                      <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="md:col-span-6">
                <div className="rounded-card border border-line bg-canvas p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">Example Structure</span>
                    <Badge tone="warning">AI Suggestion Label</Badge>
                  </div>
                  <div className="bg-surface border border-line rounded-control p-3.5 space-y-1">
                    <p className="text-xs font-medium text-ink-muted">01 · Recommended Starting Lane</p>
                    <p className="text-sm font-semibold text-ink">Plain-Language Visual Explainers</p>
                    <p className="text-xs text-ink-secondary">Why: Matches your teaching skills and preference for faceless slide-based creation.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-surface border border-line rounded-control p-3">
                      <p className="text-[11px] text-ink-muted">Equipment</p>
                      <p className="text-xs font-medium text-ink mt-0.5">Phone mic + slides</p>
                    </div>
                    <div className="bg-surface border border-line rounded-control p-3">
                      <p className="text-[11px] text-ink-muted">Weekly pace</p>
                      <p className="text-xs font-medium text-ink mt-0.5">Fits ~4 hrs / week</p>
                    </div>
                  </div>
                  <div className="bg-surface border border-line rounded-control p-3 flex items-center justify-between">
                    <span className="text-xs text-ink-secondary">Transparency check</span>
                    <span className="text-xs font-medium text-success flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> No income guarantees
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section id="features" className="bg-surface border-y border-line py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <Badge tone="primary" className="mb-3">Core Modules</Badge>
            <h2 className="text-3xl font-bold tracking-tight text-ink">One connected workflow for serious creators</h2>
            <p className="text-ink-secondary mt-3">
              Designed for first-time creators who need clarity and experienced builders who want speed without clutter.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { icon: Compass, title: 'Discovery & Niche Explorer', desc: 'Explore categories, create custom subjects, and compare fields side by side with clear AI vs verified labels.' },
              { icon: Lightbulb, title: 'Personalized Idea Generator', desc: 'Generate batches of 30+ topic ideas tailored to your voice, goals, and difficulty level with opening hooks.' },
              { icon: FileText, title: 'Multilingual Script Workspace', desc: 'Structure scripts in English, Hindi, or Hinglish with source checks, versions, and a built-in teleprompter.' },
              { icon: Video, title: 'Adaptable Video Studio', desc: 'Assemble talking-head, faceless, slide, or podcast videos with license tracking and real FFmpeg export jobs.' },
              { icon: MessageSquareText, title: 'Context-Aware AI Mentor', desc: 'Beginner and advanced modes, learning roadmaps, platform policy notes, and fake-sponsorship warnings.' },
              { icon: CalendarDays, title: 'Calendar, Publishing & Analytics', desc: 'Plan calmly, connect official OAuth accounts when eligible, or use manual workflows and honest data imports.' },
            ].map((f) => (
              <Card key={f.title} className="space-y-3">
                <div className="h-10 w-10 rounded-[10px] bg-primary-soft text-primary flex items-center justify-center">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-ink">{f.title}</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">{f.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <Badge tone="secondary" className="mb-3">How It Works</Badge>
          <h2 className="text-3xl font-bold tracking-tight text-ink">A calm path from curiosity to publishing</h2>
        </div>
        <div className="grid md:grid-cols-4 gap-5">
          {[
            { step: '01', title: 'Discover yourself', desc: 'Share interests, skills, languages, time, and goals—skip anything anytime.' },
            { step: '02', title: 'Pick a direction', desc: 'Review your transparent creator profile and compare suitable fields.' },
            { step: '03', title: 'Create & edit', desc: 'Turn ideas into scripts, voiceovers, and scenes with real licensing checks.' },
            { step: '04', title: 'Publish & learn', desc: 'Schedule content, track real metrics, and refine with your AI Mentor.' },
          ].map((item) => (
            <div key={item.step} className="cp-card p-5 space-y-2.5">
              <span className="text-xs font-semibold text-primary tracking-wider">{item.step}</span>
              <h3 className="text-base font-semibold text-ink">{item.title}</h3>
              <p className="text-sm text-ink-secondary leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Formats */}
      <section id="formats" className="bg-surface border-y border-line py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <Badge tone="primary" className="mb-3">Multi-Format Studio</Badge>
            <h2 className="text-3xl font-bold tracking-tight text-ink">Create in the format that fits your comfort</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FORMATS.map((fmt) => (
              <div key={fmt.title} className="rounded-card border border-line bg-canvas/50 p-4 space-y-2">
                <fmt.icon className="h-5 w-5 text-secondary" />
                <h3 className="text-sm font-semibold text-ink">{fmt.title}</h3>
                <p className="text-xs text-ink-secondary leading-relaxed">{fmt.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing — Loaded from backend configuration (SRD FR-BIL-2) */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <Badge tone="primary" className="mb-3">Transparent Plans</Badge>
          <h2 className="text-3xl font-bold tracking-tight text-ink">Start free. Scale when your workflow grows.</h2>
          <p className="text-sm text-ink-secondary mt-3">
            Plans, quotas, and credits are server-configured. Expensive AI or video tasks always show credit usage before running.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((plan) => (
            <div
              key={plan.code}
              className={`rounded-card border p-6 flex flex-col bg-surface ${
                plan.highlight ? 'border-primary shadow-card ring-1 ring-primary/15' : 'border-line'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-base font-semibold text-ink">{plan.name}</h3>
                {plan.highlight && <Badge tone="primary">Popular</Badge>}
              </div>
              <div className="mt-1">
                <span className="text-3xl font-bold text-ink">{plan.price_label}</span>
              </div>
              <p className="text-xs text-ink-muted mt-1">{plan.billing_note}</p>
              <p className="text-xs font-medium text-secondary mt-3">{plan.credits_per_month} credits / month</p>
              <ul className="mt-5 space-y-2.5 flex-1">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2 text-xs text-ink-secondary leading-relaxed">
                    <Check className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
              <Link to="/signup" className="mt-6">
                <Button variant={plan.highlight ? 'primary' : 'outline'} className="w-full" size="sm">
                  {plan.code === 'free' ? 'Get started free' : `Choose ${plan.name}`}
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-surface border-t border-line py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold tracking-tight text-ink">Frequently asked questions</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="rounded-card border border-line bg-canvas/40 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4"
                  >
                    <span className="text-sm font-semibold text-ink">{item.q}</span>
                    <ChevronDown className={`h-4 w-4 text-ink-muted shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-ink-secondary leading-relaxed border-t border-line/60 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-canvas py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <Logo />
            <p className="text-xs text-ink-secondary">Discover Your Voice. Create Your Content. Build Your Audience.</p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-medium text-ink-secondary">
            <a href="#features" className="hover:text-ink">Features</a>
            <a href="#pricing" className="hover:text-ink">Pricing</a>
            <a href="#faq" className="hover:text-ink">FAQ</a>
            <Link to="/login" className="hover:text-ink">Sign in</Link>
            <Link to="/signup" className="hover:text-ink">Sign up</Link>
          </div>
          <p className="text-xs text-ink-muted">
            © {new Date().getFullYear()} CreatorPilot AI · Transparent AI, consent-first design.
          </p>
        </div>
      </footer>
    </div>
  );
}
