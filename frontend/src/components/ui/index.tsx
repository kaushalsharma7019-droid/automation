import React from 'react';
import { cn } from '../../lib/cn';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="h-8 w-8 rounded-[10px] bg-primary flex items-center justify-center shadow-subtle shrink-0">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 17.5L12 4L20 17.5L12 14.2L4 17.5Z"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="14.2" r="1.8" fill="#16B8A6" />
        </svg>
      </div>
      {!compact && (
        <span className="font-semibold tracking-tight text-ink text-[15px]">
          CreatorPilot <span className="text-primary">AI</span>
        </span>
      )}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const variants = {
    primary: 'bg-primary text-white hover:bg-primary-hover shadow-subtle border border-transparent',
    secondary: 'bg-secondary text-white hover:opacity-95 border border-transparent',
    outline: 'bg-surface text-ink border border-line hover:bg-canvas',
    ghost: 'bg-transparent text-ink-secondary hover:bg-canvas hover:text-ink border border-transparent',
    danger: 'bg-error text-white hover:opacity-95 border border-transparent',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-[8px]',
    md: 'px-4 py-2 text-sm gap-2 rounded-control',
    lg: 'px-5 py-2.5 text-sm font-medium gap-2 rounded-control',
  };
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"
        />
      )}
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn('cp-card p-5', className)}>{children}</div>;
}

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: 'neutral' | 'primary' | 'secondary' | 'success' | 'warning' | 'error';
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    neutral: 'bg-canvas text-ink-secondary border-line',
    primary: 'bg-primary-soft text-primary border-primary/15',
    secondary: 'bg-secondary-soft text-secondary border-secondary/20',
    success: 'bg-success-soft text-success border-success/20',
    warning: 'bg-warning-soft text-warning border-warning/25',
    error: 'bg-error-soft text-error border-error/20',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  label,
  error,
  hint,
  className,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string; hint?: string }) {
  const inputId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <input
        id={inputId}
        {...props}
        className={cn(
          'w-full rounded-control border bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted transition-colors',
          error ? 'border-error focus-visible:outline-error' : 'border-line focus:border-primary',
          className,
        )}
      />
      {error && <p className="text-xs text-error">{error}</p>}
      {!error && hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Textarea({
  label,
  error,
  hint,
  className,
  id,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string; hint?: string }) {
  const areaId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={areaId} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        {...props}
        className={cn(
          'w-full rounded-control border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted transition-colors min-h-[92px]',
          error ? 'border-error' : 'border-line focus:border-primary',
          className,
        )}
      />
      {error && <p className="text-xs text-error">{error}</p>}
      {!error && hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Select({
  label,
  hint,
  className,
  id,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string; hint?: string }) {
  const selId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selId} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <select
        id={selId}
        {...props}
        className={cn(
          'w-full rounded-control border border-line bg-surface px-3.5 py-2 text-sm text-ink focus:border-primary',
          className,
        )}
      >
        {children}
      </select>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-2 w-full rounded-full bg-canvas border border-line overflow-hidden', className)}
    >
      <div
        className="h-full rounded-full bg-primary transition-all duration-300"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 rounded-card border border-dashed border-line bg-canvas/60">
      <div className="h-11 w-11 rounded-full bg-surface border border-line flex items-center justify-center text-ink-secondary mb-3">
        {icon}
      </div>
      <h4 className="text-sm font-semibold text-ink">{title}</h4>
      <p className="text-xs text-ink-secondary max-w-sm mt-1 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-control bg-line/70', className)} />;
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40" role="dialog" aria-modal="true" aria-label={title}>
      <div className="bg-surface border border-line rounded-card shadow-popover max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-ink-muted hover:text-ink text-xl leading-none px-1"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
