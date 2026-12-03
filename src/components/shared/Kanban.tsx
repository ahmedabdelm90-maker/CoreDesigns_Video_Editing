import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Rec } from '@/types';

export interface KanbanColumn { id: string; label: string; tone?: string }
/** Native HTML5 drag & drop board. Cards also expose a keyboard/touch-friendly "move to" select (renderCard decides). */
export function Kanban({ columns, items, getColumn, onMove, renderCard, emptyLabel = '—' }: {
  columns: KanbanColumn[]; items: Rec[]; getColumn: (r: Rec) => string; onMove: (r: Rec, col: string) => void; renderCard: (r: Rec) => ReactNode; emptyLabel?: string;
}) {
  const [over, setOver] = useState<string | null>(null);
  return (
    <div className="flex gap-3 overflow-x-auto pb-3" data-testid="kanban">
      {columns.map((c) => {
        const col = items.filter((i) => getColumn(i) === c.id);
        return (
          <section key={c.id} aria-label={c.label} data-col={c.id}
            onDragOver={(e) => { e.preventDefault(); setOver(c.id); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/plain'); const r = items.find((i) => i.id === id); if (r && getColumn(r) !== c.id) onMove(r, c.id); }}
            className={cn('flex w-[264px] shrink-0 flex-col rounded-card border border-line bg-surface2/60 transition-colors', over === c.id && 'border-brand bg-primary-soft/30')}>
            <header className="flex items-center justify-between px-3 py-2.5 text-[13px] font-semibold"><span>{c.label}</span><span className="rounded bg-surface px-1.5 text-xs text-muted num">{col.length}</span></header>
            <div className="flex min-h-[80px] flex-1 flex-col gap-2 px-2 pb-2">
              {col.map((r) => (
                <div key={r.id} draggable data-card={r.id} onDragStart={(e) => { e.dataTransfer.setData('text/plain', r.id); e.dataTransfer.effectAllowed = 'move'; }}
                  className="cursor-grab rounded-btn border border-line bg-surface p-2.5 shadow-sm active:cursor-grabbing">{renderCard(r)}</div>
              ))}
              {col.length === 0 && <p className="py-4 text-center text-xs text-muted">{emptyLabel}</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
