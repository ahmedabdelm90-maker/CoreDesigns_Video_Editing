import { useMemo, useState } from 'react';
import { CheckSquare, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState, Avatar } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/tabs';
import { TaskDrawer } from './TaskDrawer';
import { TasksView } from './TasksView';
import { useT } from '@/hooks';
import { useFilters, useView } from '@/hooks/useFilters';
import { useData } from '@/stores/dataStore';
import { OPTIONS, optTone } from '@/lib/options';
import { fmtDate, tx } from '@/lib/utils';
import { isOverdue, involves, assigneeOf } from '@/lib/workflow';
import { useWorkflow } from './useWorkflow';
import { toast } from 'sonner';

export function AgencyTasksPage() {
  const { t, L, lang, opt } = useT(); const db = useData((s) => s.db);
  const { f, set, clear, active } = useFilters('tasks'); const [view, setView] = useView('agency-tasks', 'all');
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => db.content.filter((r) => (!f.client || f.client === 'all' || r.clientId === f.client) && (!f.member || f.member === 'all' || involves(r, f.member)) && (!f.stage || f.stage === 'all' || r.stage === f.stage) && (!f.priority || f.priority === 'all' || r.priority === f.priority) && (f.overdue !== 'yes' || isOverdue(r))).sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1)), [db.content, f]);
  return (
    <div className="space-y-3">
      <PageHeader icon={<CheckSquare size={20} />} title={t('nav.tasks')} sub={`${rows.length} ${t('c.records')}`} actions={<Segmented value={view} onChange={setView} items={[{ value: 'all', label: t('c.all') }, { value: 'mine', label: t('pr.myTasks') }]} />} />
      {view === 'mine' ? <TasksView items={db.content} onOpen={setOpen} /> : <>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label={t('c.client')} className="w-auto" value={f.client ?? 'all'} onChange={(e) => set('client', e.target.value)}><option value="all">{t('c.allClients')}</option>{db.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Select aria-label={t('c.member')} className="w-auto" value={f.member ?? 'all'} onChange={(e) => set('member', e.target.value)}><option value="all">{t('c.member')}: {t('c.all')}</option>{db.team.filter((m) => m.role !== 'client').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select>
          <Select aria-label={t('c.status')} className="w-auto" value={f.stage ?? 'all'} onChange={(e) => set('stage', e.target.value)}><option value="all">{t('c.status')}: {t('c.all')}</option>{OPTIONS.stage.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select>
          <Select aria-label={t('c.priority')} className="w-auto" value={f.priority ?? 'all'} onChange={(e) => set('priority', e.target.value)}><option value="all">{t('c.priority')}: {t('c.all')}</option>{OPTIONS.priority.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select>
          <label className="flex items-center gap-1.5 text-[13px] text-muted"><input type="checkbox" checked={f.overdue === 'yes'} onChange={(e) => set('overdue', e.target.checked ? 'yes' : 'no')} />{t('c.overdue')}</label>
          {active > 0 && <Button variant="ghost" size="sm" onClick={clear}>{t('c.clear')}</Button>}</div>
        {rows.length === 0 ? <EmptyState title={t('c.noResults')} action={t('c.clear')} onAction={clear} /> :
          <div className="overflow-x-auto rounded-card border border-line bg-surface"><table className="w-full min-w-[760px] text-sm"><thead className="bg-surface2 text-xs text-muted"><tr>{[t('c.due'), L({ en: 'Task', ar: 'المهمة' }), t('c.client'), t('pr.assignee'), t('c.priority'), t('c.status')].map((h) => <th key={h} className="px-3 py-2.5 text-start font-medium">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => { const a = db.team.find((m) => m.id === assigneeOf(r)); return (
              <tr key={r.id} className="cursor-pointer border-t border-line hover:bg-surface2/60" onClick={() => setOpen(r.id)}><td className={`px-3 py-2.5 num ${isOverdue(r) ? 'font-semibold text-danger' : ''}`}>{fmtDate(r.dueDate, lang)}</td><td className="px-3 font-medium">{tx(r.title, lang)}<div className="num text-[11px] font-normal text-muted">{r.contentId}</div></td><td className="px-3">{db.clients.find((c) => c.id === r.clientId)?.name}</td><td className="px-3"><span className="flex items-center gap-1.5">{a && <Avatar name={a.name} size={22} />}{a?.name}</span></td><td className="px-3"><Badge tone={optTone('priority', r.priority)}>{opt('priority', r.priority)}</Badge></td><td className="px-3"><Badge tone={optTone('stage', r.stage)}>{opt('stage', r.stage)}</Badge></td></tr>); })}</tbody></table></div>}</>}
      {open && <TaskDrawer id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export function ApprovalsPage() {
  const { t, L, lang, opt } = useT(); const db = useData((s) => s.db); const wf = useWorkflow(); const [open, setOpen] = useState<string | null>(null);
  const groups = [{ id: 'clientApproval', label: opt('stage', 'clientApproval') }, { id: 'internalReview', label: opt('stage', 'internalReview') }, { id: 'revision', label: opt('stage', 'revision') }];
  return (
    <div className="space-y-4">
      <PageHeader icon={<ShieldCheck size={20} />} title={t('nav.approvals')} sub={L({ en: 'Everything waiting for a decision, across all clients', ar: 'كل اللي مستني قرار، عبر كل العملاء' })} />
      {groups.map((g) => { const rows = db.content.filter((r) => r.stage === g.id); return (
        <section key={g.id}><h2 className="mb-2 text-sm font-semibold">{g.label} <span className="num text-muted">({rows.length})</span></h2>
          {rows.length === 0 ? <p className="rounded-card border border-dashed border-line p-4 text-sm text-muted">—</p> :
            <ul className="divide-y divide-line rounded-card border border-line bg-surface">{rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm"><button className="min-w-0 flex-1 truncate text-start font-medium hover:text-brand" onClick={() => setOpen(r.id)}>{tx(r.title, lang)}</button><span className="text-xs text-muted">{db.clients.find((c) => c.id === r.clientId)?.name}</span><span className="num text-xs text-muted">{fmtDate(r.dueDate, lang)}</span>
                {g.id !== 'revision' && <Button size="sm" onClick={() => { wf.approve(r); toast.success(t('pr.approve')); }}>{t('pr.approve')}</Button>}<Button size="sm" variant="outline" onClick={() => setOpen(r.id)}>{t('c.open')}</Button></li>))}</ul>}</section>); })}
      {open && <TaskDrawer id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
