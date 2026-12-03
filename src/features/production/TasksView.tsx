import { useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/misc';
import { Select } from '@/components/ui/input';
import { useT, useCurrentUser } from '@/hooks';
import { useUI } from '@/stores/uiStore';
import { useData } from '@/stores/dataStore';
import { optTone } from '@/lib/options';
import { fmtDate, today, tx } from '@/lib/utils';
import { isOverdue, involves, DONE_STAGES } from '@/lib/workflow';
import type { Rec } from '@/types';

/** "My tasks": items assigned to the member currently selected in "Viewing as" (demo identity). */
export function TasksView({ items, onOpen }: { items: Rec[]; onOpen: (id: string) => void }) {
  const { t, L, lang, opt } = useT(); const user = useCurrentUser(); const setUser = useUI((s) => s.setCurrentUser); const team = useData((s) => s.db.team); const clients = useData((s) => s.db.clients);
  const mine = useMemo(() => items.filter((r) => user && involves(r, user.id) && !['published', 'analysis'].includes(r.stage)), [items, user]);
  const week = new Date(today()); week.setDate(week.getDate() + 7); const wk = week.toISOString().slice(0, 10);
  const groups = [
    { id: 'overdue', label: t('c.overdue'), rows: mine.filter(isOverdue) },
    { id: 'week', label: L({ en: 'Due within 7 days', ar: 'خلال 7 أيام' }), rows: mine.filter((r) => !isOverdue(r) && r.dueDate <= wk) },
    { id: 'later', label: L({ en: 'Later', ar: 'لاحقًا' }), rows: mine.filter((r) => !isOverdue(r) && r.dueDate > wk) },
  ];
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm"><span className="text-muted">{t('pr.currentUser')}:</span><Select aria-label={t('pr.currentUser')} className="w-auto" value={user?.id} onChange={(e) => setUser(e.target.value)}>{team.map((m) => <option key={m.id} value={m.id}>{m.name} — {opt('role', m.role)}</option>)}</Select><span className="text-xs text-muted">({L({ en: 'demo identity switch', ar: 'تبديل هوية تجريبي' })})</span></div>
      {mine.length === 0 ? <EmptyState title={L({ en: 'No open tasks for this member', ar: 'مفيش مهام مفتوحة للعضو ده' })} /> : groups.filter((g) => g.rows.length).map((g) => (
        <section key={g.id}><h3 className={`mb-2 text-sm font-semibold ${g.id === 'overdue' ? 'text-danger' : ''}`}>{g.label} <span className="text-muted num">({g.rows.length})</span></h3>
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">{g.rows.map((r) => (
            <li key={r.id}><button onClick={() => onOpen(r.id)} className="flex w-full flex-wrap items-center gap-3 px-3 py-2.5 text-start text-sm hover:bg-surface2/60"><span className="num w-20 shrink-0 text-xs text-muted">{fmtDate(r.dueDate, lang)}</span><span className="min-w-0 flex-1 truncate font-medium">{tx(r.title, lang)}</span><span className="text-xs text-muted">{clients.find((c) => c.id === r.clientId)?.name}</span><Badge tone={optTone('stage', r.stage)}>{opt('stage', r.stage)}</Badge></button></li>))}</ul></section>))}
      <span className="hidden">{DONE_STAGES.length}</span>
    </div>
  );
}
