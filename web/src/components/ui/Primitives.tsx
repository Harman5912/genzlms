import React from 'react';
import { Loader2, X } from 'lucide-react';

export function Badge({
  children,
  variant = 'neutral',
}: {
  children: React.ReactNode;
  variant?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'dark';
}) {
  const styles = {
    neutral: 'bg-white/[0.07] text-[#F1EEF8]/85 border-white/15',
    primary: 'bg-[#7B42F6]/20 text-[#A98BFF] border-[#7B42F6]/45',
    success: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    warning: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
    danger: 'bg-rose-500/15 text-rose-200 border-rose-400/35',
    dark: 'bg-[#050816]/90 text-[#1CB5FF] border-[#1CB5FF]/40',
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'cyan' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const variantCls = {
    primary: 'gz-glow-btn text-white disabled:opacity-50',
    cyan: 'gz-cyan-cta disabled:opacity-50',
    secondary:
      'bg-white/[0.09] text-[#F8F7FB] border border-[#A98BFF]/35 hover:bg-white/[0.16] hover:border-[#1CB5FF]/55 shadow-sm disabled:opacity-50',
    outline:
      'border border-[#A98BFF]/35 bg-[#080c1f]/75 text-[#F8F7FB]/90 hover:bg-white/[0.09] hover:border-[#1CB5FF]/60 disabled:opacity-50',
    danger:
      'bg-rose-600/90 text-white border border-rose-400/40 hover:bg-rose-500 shadow-[0_0_24px_-6px_rgba(244,63,94,0.6)] disabled:opacity-50',
    ghost:
      'text-[#F1EEF8]/75 hover:bg-white/[0.08] hover:text-white disabled:opacity-50',
  }[variant];

  const sizeCls = {
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-4 py-2 text-sm rounded-xl',
    lg: 'px-5 py-2.5 text-sm rounded-xl',
  }[size];

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#1CB5FF]/60 focus:ring-offset-1 focus:ring-offset-[#05050B] cursor-pointer ${variantCls} ${sizeCls} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`gz-glow-card rounded-2xl ${className}`}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {eyebrow && (
            <span className="gz-glow-pill mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#1CB5FF]">
              {eyebrow}
            </span>
          )}
          <h1 className="font-display text-2xl font-bold text-[#F8F7FB] sm:text-3xl">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-sm text-[#F1EEF8]/75">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="gz-aurora-divider" aria-hidden="true" />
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
    <div className="gz-glow-card flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#A98BFF]/35 px-6 py-12 text-center">
      <div className="mb-3 rounded-2xl border border-[#1CB5FF]/30 bg-gradient-to-br from-[#1CB5FF]/15 to-[#7B42F6]/20 p-3 text-[#1CB5FF] shadow-[0_0_24px_-6px_rgba(28,181,255,0.45)]">
        {icon}
      </div>
      <h3 className="font-display text-base font-bold text-[#F8F7FB]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#F1EEF8]/70">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="gz-glow-card animate-pulse rounded-2xl p-5">
      <div className="h-36 w-full rounded-xl bg-white/[0.06]" />
      <div className="mt-4 h-4 w-2/3 rounded bg-white/[0.09]" />
      <div className="mt-2 h-3 w-full rounded bg-white/[0.05]" />
      <div className="mt-1 h-3 w-4/5 rounded bg-white/[0.05]" />
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div
        role="dialog"
        aria-modal="true"
        className={`gz-glow-card max-h-[90vh] w-full ${maxWidth} overflow-hidden rounded-2xl border border-[#A98BFF]/35 shadow-[0_24px_80px_rgba(0,0,0,0.9)]`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h3 className="font-display text-lg font-bold text-[#F8F7FB]">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#F1EEF8]/65 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[calc(90vh-4.5rem)] overflow-y-auto p-6 text-[#F8F7FB]">
          {children}
        </div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm text-[#F1EEF8]/80">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
