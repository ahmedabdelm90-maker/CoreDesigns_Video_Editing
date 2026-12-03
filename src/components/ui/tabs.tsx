import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

export interface TabItem { value: string; label: ReactNode; count?: number }
export function Tabs({ items, value, onChange, className }: { items: TabItem[]; value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div role="tablist" className={cn('flex gap-1 overflow-x-auto border-b border-line', className)}>
      {items.map((i) => (
        <button key={i.value} role="tab" aria-selected={value === i.value} onClick={() => onChange(i.value)}
          className={cn('relative -mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors', value === i.value ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink')}>
          {i.label}{i.count != null && <span className="ms-1.5 rounded bg-surface2 px-1.5 text-[11px] text-muted">{i.count}</span>}
        </button>
      ))}
    </div>
  );
}
/** Compact segmented control used for view switchers. */
export function Segmented({ items, value, onChange, className }: { items: { value: string; label: ReactNode; title?: string }[]; value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-btn border border-line bg-surface2 p-0.5', className)} role="group">
      {items.map((i) => (
        <button key={i.value} title={i.title} aria-pressed={value === i.value} onClick={() => onChange(i.value)}
          className={cn('flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors', value === i.value ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink')}>{i.label}</button>
      ))}
    </div>
  );
}
