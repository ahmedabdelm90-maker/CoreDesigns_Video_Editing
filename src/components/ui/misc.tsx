import { cn, initials } from '@/lib/utils';
import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { Button } from './button';

export const Progress = ({ value, className, tone = 'brand' }: { value: number; className?: string; tone?: 'brand' | 'success' | 'warning' | 'danger' }) => (
  <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-line', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <div className={cn('h-full rounded-full transition-all', { brand: 'bg-primary dark:bg-brand', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' }[tone])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);
export const Skeleton = ({ className }: { className?: string }) => <div className={cn('skeleton h-4', className)} aria-hidden />;
export const Avatar = ({ name, size = 28, color }: { name: string; size?: number; color?: string }) => (
  <span className="inline-flex shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white" style={{ width: size, height: size, background: color ?? '#743F53' }} title={name}>{initials(name)}</span>
);
export function EmptyState({ title, hint, action, onAction, icon }: { title: string; hint?: string; action?: string; onAction?: () => void; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-card border border-dashed border-line px-6 py-12 text-center">
      <div className="text-muted">{icon ?? <Inbox size={32} />}</div>
      <p className="font-medium">{title}</p>{hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
      {action && onAction && <Button size="sm" className="mt-2" onClick={onAction}>{action}</Button>}
    </div>
  );
}
export function ErrorState({ title, onRetry, retry }: { title: string; onRetry?: () => void; retry?: string }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 rounded-card border border-red-200 bg-red-50 px-6 py-10 text-center text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
      <p className="font-medium">{title}</p>{onRetry && <Button size="sm" variant="outline" onClick={onRetry}>{retry}</Button>}
    </div>
  );
}
export const Switch = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) => (
  <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-primary dark:bg-brand' : 'bg-line')}>
    <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all', checked ? 'start-[18px]' : 'start-0.5')} />
  </button>
);
export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="rounded border border-line bg-surface2 px-1.5 py-0.5 text-[11px] font-mono text-muted">{children}</kbd>;
