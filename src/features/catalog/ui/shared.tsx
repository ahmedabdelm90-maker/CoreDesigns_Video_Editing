import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/hooks';
import { cn } from '@/lib/utils';

/** Tiny bilingual helper: `bi('English', 'عربي')` returns the string of the current UI language. */
export function useBi() { const { lang } = useT(); return { ar: lang === 'ar', lang, bi: (en: string, ar: string) => (lang === 'ar' ? ar : en) }; }

export function Stat({ label, value, tone, testid }: { label: string; value: React.ReactNode; tone?: 'danger' | 'warning' | 'success' | 'brand'; testid?: string }) {
  const c = tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : tone === 'success' ? 'text-success' : tone === 'brand' ? 'text-brand' : '';
  return <div className="rounded-card border border-line bg-surface p-3"><div className="text-xs text-muted">{label}</div><div className={cn('num text-xl font-semibold', c)} data-testid={testid}>{value}</div></div>;
}

/**
 * Windowed list: only the visible rows (+ a small buffer) are in the DOM, so 5,000+ rows scroll smoothly.
 * Rows have a fixed height; columns are described by one CSS grid template shared by header and rows.
 */
export function VirtualTable<T>({ rows, rowHeight = 46, height = 480, cols, header, render, rowKey, testid }: { rows: T[]; rowHeight?: number; height?: number; cols: string; header: React.ReactNode[]; render: (row: T, i: number) => React.ReactNode[]; rowKey: (r: T) => string; testid?: string }) {
  const [top, setTop] = useState(0); const ref = useRef<HTMLDivElement>(null);
  const start = Math.max(0, Math.floor(top / rowHeight) - 6); const end = Math.min(rows.length, Math.ceil((top + height) / rowHeight) + 6);
  return (
    <div className="overflow-x-auto rounded-card border border-line" data-testid={testid}>
      <div className="min-w-[860px]">
        <div className="grid items-center gap-2 border-b border-line bg-surface2 px-3 py-2 text-xs font-medium text-muted" style={{ gridTemplateColumns: cols }}>{header.map((h, i) => <div key={i} className="truncate">{h}</div>)}</div>
        <div ref={ref} className="overflow-y-auto" style={{ height: Math.min(height, Math.max(rowHeight, rows.length * rowHeight)) }} onScroll={(e) => setTop((e.target as HTMLDivElement).scrollTop)} data-testid={testid ? `${testid}-scroll` : undefined}>
          <div style={{ height: rows.length * rowHeight, position: 'relative' }}>
            {rows.slice(start, end).map((r, k) => (
              <div key={rowKey(r)} className="absolute inset-x-0 grid items-center gap-2 border-b border-line px-3 text-sm hover:bg-surface2/50" style={{ top: (start + k) * rowHeight, height: rowHeight, gridTemplateColumns: cols }} data-row>
                {render(r, start + k).map((c, i) => <div key={i} className="min-w-0 truncate">{c}</div>)}
              </div>))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Pager({ page, pages, onPage, total, size, onSize }: { page: number; pages: number; onPage: (p: number) => void; total: number; size: number; onSize?: (n: number) => void }) {
  const { bi } = useBi();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted" data-testid="pager">
      <span>{bi('Total', 'الإجمالي')}: <b className="num">{total}</b></span>
      <div className="flex items-center gap-2">
        {onSize && <select aria-label={bi('Rows per page', 'عدد الصفوف')} className="rounded-btn border border-line bg-surface px-1.5 py-1" value={size} onChange={(e) => onSize(Number(e.target.value))}>{[25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}</select>}
        <Button variant="outline" size="icon" aria-label={bi('Previous', 'السابق')} disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronRight size={14} className="ltr:rotate-180" /></Button>
        <span className="num">{page} / {Math.max(1, pages)}</span>
        <Button variant="outline" size="icon" aria-label={bi('Next', 'التالي')} disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronLeft size={14} className="ltr:rotate-180" /></Button>
      </div>
    </div>
  );
}
export const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
