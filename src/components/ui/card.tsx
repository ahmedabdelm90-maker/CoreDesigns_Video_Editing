import { cn } from '@/lib/utils';
import type { HTMLAttributes, ReactNode } from 'react';

export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div className={cn('rounded-card border border-line bg-surface shadow-card', className)} {...p} />;
export const CardHeader = ({ title, sub, action, className }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) => (
  <div className={cn('flex items-start justify-between gap-3 px-4 pt-4', className)}>
    <div className="min-w-0"><h3 className="text-sm font-semibold text-ink">{title}</h3>{sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}</div>
    {action}
  </div>
);
export const CardBody = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div className={cn('p-4', className)} {...p} />;
