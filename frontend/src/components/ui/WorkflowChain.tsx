import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, FileText, Film, Lightbulb } from 'lucide-react';

export type ChainStep = 'idea' | 'text' | 'video';

const CHAIN_STEPS: Array<{
  key: ChainStep;
  num: string;
  label: string;
  sublabel: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'idea', num: '1', label: 'Idea Generation', sublabel: 'Pick or generate topic', to: '/app/ideas', icon: Lightbulb },
  { key: 'text', num: '2', label: 'Text / Script', sublabel: 'Write viral-style script', to: '/app/scripts', icon: FileText },
  { key: 'video', num: '3', label: 'Video Creation', sublabel: 'Animate or record', to: '/app/text-to-video', icon: Film },
];

export function WorkflowChain({
  activeStep,
  activeScriptId,
}: {
  activeStep: ChainStep;
  activeScriptId?: string | null;
}) {
  const activeIdx = CHAIN_STEPS.findIndex((s) => s.key === activeStep);

  return (
    <nav
      aria-label="Creation workflow chain"
      className="rounded-card border border-line bg-surface px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex flex-wrap items-center gap-2 sm:gap-3 flex-1">
        {CHAIN_STEPS.map((step, idx) => {
          const isActive = idx === activeIdx;
          const isDone = idx < activeIdx;
          const target =
            step.key === 'video' && activeScriptId
              ? `/app/text-to-video?scriptId=${encodeURIComponent(activeScriptId)}`
              : step.to;
          const Icon = step.icon;
          return (
            <React.Fragment key={step.key}>
              <Link
                to={target}
                className={`flex items-center gap-2.5 rounded-control px-3 py-1.5 transition-colors border ${
                  isActive
                    ? 'bg-primary-soft border-primary/30 text-primary'
                    : isDone
                      ? 'bg-success-soft/60 border-success/20 text-success hover:bg-success-soft'
                      : 'bg-canvas/60 border-transparent text-ink-secondary hover:text-ink hover:border-line'
                }`}
              >
                <span
                  className={`h-6 w-6 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-primary text-white'
                      : isDone
                        ? 'bg-success text-white'
                        : 'bg-line text-ink-secondary'
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : step.num}
                </span>
                <div className="leading-tight">
                  <p className="text-xs font-semibold flex items-center gap-1">
                    <Icon className="h-3 w-3 hidden sm:inline" />
                    {step.label}
                  </p>
                  <p className="text-[10px] opacity-80 hidden md:block">{step.sublabel}</p>
                </div>
              </Link>
              {idx < CHAIN_STEPS.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-ink-muted shrink-0 hidden sm:block" />
              )}
            </React.Fragment>
          );
        })}
      </div>
      <span className="text-[11px] text-ink-muted hidden lg:inline shrink-0">
        Connected pipeline
      </span>
    </nav>
  );
}
