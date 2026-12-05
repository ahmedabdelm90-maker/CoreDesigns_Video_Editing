import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';
const tones: Record<Tone, string> = {
  neutral: 'bg-surface2 text-muted border-line',
  success: 'bg-success-soft text-success-ink border-success/40',
  warning: 'bg-warning-soft text-warning-ink border-warning/40',
  danger: 'bg-danger-soft text-danger-ink border-danger/40',
  info: 'bg-info-soft text-info-ink border-info/40',
  brand: 'bg-primary-soft/60 text-primary border-primary-soft dark:text-brand',
};
export const Badge = ({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) => (
  <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap', tones[tone], className)}>{children}</span>
);
