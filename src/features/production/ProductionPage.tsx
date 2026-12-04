import { useMemo, useState } from 'react';
import { Layers, MessageSquare, ListChecks, AlarmClock } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Kanban } from '@/components/shared/Kanban';
import { EmptyState, Avatar } from '@/components/ui/misc';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/input';
import { Segmented } from '@/components/ui/tabs';
import { EntityForm } from '@/components/forms/EntityForm';
import { ContentPreview } from '@/features/content-calendar/ContentPage';
import { TaskDrawer } from './TaskDrawer';
import { TasksView } from './TasksView';
import { useT, useClientId, useCollection, useCan } from '@/hooks';
import { useView, useFilters } from '@/hooks/useFilters';
import { useData } from '@/stores/dataStore';
import { OPTIONS, optTone } from '@/lib/options';
import { fmtDate, tx, cn } from '@/lib/utils';
import { isOverdue, assigneeOf, involves } from '@/lib/workflow';
import { useWorkflow } from './useWorkflow';
import type { Rec } from '@/types';

export function CardBody({ r, open }: { r: Rec; open: () => void }) {
  const { lang, opt, t } = useT(); const team = useData((s) => s.db.team); const { can } = useCan(); const wf = useWorkflow();
  const a = team.find((m) => m.id === assigneeOf(r));
  const done = (r.checklist ?? []).filter((c: any) => c.done).length;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-muted"><span className="num">{r.contentId}</span><Badge tone={optTone('priority', r.priority)}>{opt('priority', r.priority)}</Badge></div>
      <button onClick={open} className="text-start text-sm font-medium leading-snug hover:text-brand">{tx(r.title, lang)}</button>
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]"><Badge tone="info">{opt('platform', r.platform)}</Badge><Badge>{opt('format', r.format)}</Badge></div>
      <div className="flex items-center gap-2 text-[11px] text-muted"><span className={cn('flex items-center gap-1 num', isOverdue(r) && 'font-semibold text-danger')}>{isOverdue(r) && <AlarmClock size={12} />}{fmtDate(r.dueDate, lang)}</span>
        <span className="flex items-center gap-0.5"><ListChecks size={12} />{done}/{(r.checklist ?? []).length}</span><span className="flex items-center gap-0.5"><MessageSquare size={12} />{(r.comments ?? []).length}</span><span className="ms-auto">{a && <Avatar name={a.name} size={20} />}</span></div>
      <Select aria-label={t('pr.moveTo')} className="h-7 text-xs" value={r.stage} disabled={!can('production', 'edit')} onChange={(e) => { if (wf.move(r, e.target.value)) toast.success(t('c.saved')); }}>{OPTIONS.stage.map((o) => <option key={o.value} value={o.value}>{opt('stage', o.value)}</option>)}</Select>
    </div>
  );
}

export default function ProductionPage() {
  const { t, L, opt } = useT(); const cid = useClientId()!; const { can } = useCan();
  const items = useCollection('content', cid); const team = useData((s) => s.db.team);
  const [view, setView] = useView(`prod:${cid}`, 'board');
  const { f, set } = useFilters(`prodf:${cid}`);
  const [open, setOpen] = useState<string | null>(null); const [edit, setEdit] = useState<Rec | null>(null);
  const wf = useWorkflow();
  const filtered = useMemo(() => items.filter((r) => (!f.member || f.member === 'all' || involves(r, f.member)) && (!f.priority || f.priority === 'all' || r.priority === f.priority) && (f.overdue !== 'yes' || isOverdue(r))), [items, f]);
  const cols = OPTIONS.stage.map((o) => ({ id: o.value, label: L(o.label) }));
  return (
    <div className="space-y-3">
      <PageHeader icon={<Layers size={20} />} title={t('nav.production')} sub={`${items.length} ${t('c.records')} · 11 ${L({ en: 'workflow stages', ar: 'مرحلة إنتاج' })}`}
        actions={<Segmented value={view} onChange={setView} items={[{ value: 'board', label: t('pr.board') }, { value: 'mine', label: t('pr.myTasks') }]} />} />
      {view === 'board' && <>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <Select aria-label={t('c.member')} className="w-auto" value={f.member ?? 'all'} onChange={(e) => set('member', e.target.value)}><option value="all">{t('c.member')}: {t('c.all')}</option>{team.filter((m) => m.role !== 'client').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select>
          <Select aria-label={t('c.priority')} className="w-auto" value={f.priority ?? 'all'} onChange={(e) => set('priority', e.target.value)}><option value="all">{t('c.priority')}: {t('c.all')}</option>{OPTIONS.priority.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select>
          <label className="flex items-center gap-1.5 text-[13px] text-muted"><input type="checkbox" checked={f.overdue === 'yes'} onChange={(e) => set('overdue', e.target.checked ? 'yes' : 'no')} />{t('c.overdue')}</label></div>
        {items.length === 0 ? <EmptyState title={t('c.empty')} /> : <Kanban columns={cols} items={filtered} getColumn={(r) => r.stage} onMove={(r, c) => { if (can('production', 'edit')) { if (wf.move(r, c)) toast.success(t('c.saved')); } else toast.error('Permission (demo)'); }} renderCard={(r) => <CardBody r={r} open={() => setOpen(r.id)} />} />}</>}
      {view === 'mine' && <TasksView items={items} onOpen={setOpen} />}
      {open && <TaskDrawer id={open} onClose={() => setOpen(null)} onEditFull={(r) => { setOpen(null); setEdit(r); }} />}
      {edit && <EntityForm col="content" open record={edit} clientId={cid} aside={(v) => <ContentPreview v={v} />} onOpenChange={(o) => !o && setEdit(null)} />}
      <span className="hidden">{opt('stage', 'backlog')}</span>
    </div>
  );
}
