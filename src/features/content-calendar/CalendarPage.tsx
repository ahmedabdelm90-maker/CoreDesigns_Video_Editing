import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CalendarDays, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { Segmented } from '@/components/ui/tabs';
import { Modal } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { EntityForm } from '@/components/forms/EntityForm';
import { TaskDrawer } from '@/features/production/TaskDrawer';
import { ContentPreview } from './ContentPage';
import { useT, useCan } from '@/hooks';
import { useView, useFilters } from '@/hooks/useFilters';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { OPTIONS, optTone } from '@/lib/options';
import { autoCode } from '@/lib/codes';
import { cn, iso, monthName, tx, today, fmtDate } from '@/lib/utils';
import { involves } from '@/lib/workflow';
import type { Rec } from '@/types';

const PCOL: Record<string, string> = { facebook: '#5876A3', instagram: '#AE6B61', tiktok: '#211C23', linkedin: '#9365A1', youtube: '#B94A48', snapchat: '#B88736', other: '#716971' };

export default function CalendarPage({ mode = 'client', defaultView = 'month' }: { mode?: 'client' | 'global'; defaultView?: string }) {
  const { t, L, lang, opt } = useT(); const { can } = useCan();
  const params = useParams(); const cid = mode === 'client' ? params.clientId : undefined;
  const scope = `cal:${cid ?? defaultView}`;
  const [view, setView] = useView(scope, defaultView);
  const { f, set, clear, active } = useFilters(scope);
  const year = useUI((s) => s.year); const month = useUI((s) => s.month); const setYear = useUI((s) => s.setYear); const setMonth = useUI((s) => s.setMonth);
  const db = useData((s) => s.db); const update = useData((s) => s.update);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ date: string; clientId?: string } | null>(null); const [pickClient, setPickClient] = useState<string | null>(null);
  const [anchor, setAnchor] = useState(0); // week offset within month view

  const clientsAll = db.clients.filter((c) => c.status !== 'archived');
  const clientFilter = cid ?? (f.client && f.client !== 'all' ? f.client : undefined);
  const items = useMemo(() => db.content.filter((c) => (!clientFilter || c.clientId === clientFilter) && c.publishDate
    && (!f.platform || f.platform === 'all' || c.platform === f.platform) && (!f.format || f.format === 'all' || c.format === f.format) && (!f.campaign || f.campaign === 'all' || c.campaignId === f.campaign)
    && (!f.member || f.member === 'all' || involves(c, f.member)) && (!f.stage || f.stage === 'all' || c.stage === f.stage)), [db.content, clientFilter, f]);
  const events = db.events.filter((e) => !clientFilter || e.clientId === clientFilter);
  const campaigns = db.campaigns.filter((c) => !clientFilter || c.clientId === clientFilter);
  const campOpts = campaigns.filter((c) => !f.client || f.client === 'all' || c.clientId === f.client || cid);

  const byDate = (d: string) => items.filter((i) => i.publishDate === d);
  const evOn = (d: string) => events.filter((e) => e.date <= d && (e.endDate || e.date) >= d);
  const campMarks = (d: string) => campaigns.filter((c) => c.startDate === d || c.endDate === d);
  const colorOf = (c: Rec) => PCOL[c.platform] ?? '#716971';
  const weekStart = lang === 'ar' ? 6 : 1;

  const monthCells = useMemo(() => {
    const first = new Date(year, month, 1); const lead = (first.getDay() - weekStart + 7) % 7; const start = new Date(year, month, 1 - lead);
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [year, month, weekStart]);
  const weekDays = useMemo(() => { const base = monthCells[anchor * 7]; return Array.from({ length: 7 }, (_, i) => { const d = new Date(base); d.setDate(base.getDate() + i); return d; }); }, [monthCells, anchor]);
  const dayNames = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'short' }).format(new Date(2026, 0, 4 + ((weekStart + i) % 7))));

  const move = (id: string, date: string) => { if (!can('content', 'edit')) { toast.error('Permission (demo)'); return; } update('content', id, { publishDate: date }); toast.success(`${t('ca.moved')} → ${fmtDate(date, lang)}`); };
  const startCreate = (date: string) => { if (!can('content', 'create')) return; if (clientFilter) setCreating({ date, clientId: clientFilter }); else setPickClient(date); };

  const Chip = ({ c }: { c: Rec }) => (
    <button draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; }} onClick={(e) => { e.stopPropagation(); setOpenTask(c.id); }} title={`${tx(c.title, lang)} — ${opt('stage', c.stage)}`}
      className="flex w-full items-center gap-1 truncate rounded px-1.5 py-0.5 text-start text-[11px] text-white hover:opacity-90" style={{ background: colorOf(c) }} data-chip={c.id}>
      <span className="truncate">{tx(c.title, lang)}</span></button>
  );
  const Cell = ({ d, tall, muted }: { d: Date; tall?: boolean; muted?: boolean }) => {
    const ds = iso(d);
    return (
      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, ds); }} onClick={() => startCreate(ds)} data-date={ds}
        className={cn('group cursor-pointer border-b border-e border-line p-1.5 transition-colors hover:bg-surface2/60', tall ? 'min-h-[220px]' : 'min-h-[96px]', muted && 'bg-surface2/40 text-muted', ds === today() && 'bg-primary-soft/40')}>
        <div className="mb-1 flex items-center justify-between text-xs"><span className={cn('num', ds === today() && 'font-bold text-brand')}>{d.getDate()}</span><Plus size={12} className="opacity-0 group-hover:opacity-60" /></div>
        <div className="space-y-0.5">
          {evOn(ds).slice(0, 2).map((e) => <div key={e.id} className="truncate rounded border border-dashed border-warning/50 px-1 text-[10px] text-warning" title={tx(e.title, lang)}>◆ {tx(e.title, lang)}</div>)}
          {campMarks(ds).map((c) => <div key={c.id} className="truncate text-[10px] text-brand" title={tx(c.name, lang)}>{c.startDate === ds ? '▶' : '■'} {tx(c.name, lang)}</div>)}
          {byDate(ds).slice(0, tall ? 8 : 3).map((c) => <Chip key={c.id} c={c} />)}
          {byDate(ds).length > (tall ? 8 : 3) && <div className="text-[10px] text-muted">+{byDate(ds).length - (tall ? 8 : 3)}</div>}
        </div>
      </div>
    );
  };

  const nav = (dir: number) => { if (view === 'year') setYear(year + dir); else { const m = month + dir; if (m < 0) { setMonth(11); setYear(year - 1); } else if (m > 11) { setMonth(0); setYear(year + 1); } else setMonth(m); setAnchor(0); } };
  const title = view === 'year' ? `${year}` : `${monthName(month, lang, year)} ${year}`;
  const listItems = [...items].filter((i) => new Date(i.publishDate).getFullYear() === year && (view !== 'list' || new Date(i.publishDate).getMonth() === month)).sort((a, b) => (a.publishDate > b.publishDate ? 1 : -1));
  const clientName = (id?: string) => db.clients.find((c) => c.id === id)?.name ?? '';

  return (
    <div className="space-y-3">
      <PageHeader icon={<CalendarDays size={20} />} title={mode === 'global' ? (defaultView === 'year' ? t('nav.annualCalendar') : t('nav.globalCalendar')) : t('nav.calendar')} sub={t('ca.dragHint')} />
      <div className="flex flex-wrap items-center gap-2 no-print">
        <div className="flex items-center gap-1"><Button variant="outline" size="icon" onClick={() => nav(-1)} aria-label="prev"><ChevronLeft size={16} className="rtl:rotate-180" /></Button><span className="min-w-[130px] text-center text-sm font-semibold">{title}</span><Button variant="outline" size="icon" onClick={() => nav(1)} aria-label="next"><ChevronRight size={16} className="rtl:rotate-180" /></Button></div>
        <Segmented value={view} onChange={setView} items={[{ value: 'year', label: t('ca.annual') }, { value: 'month', label: t('ca.monthly') }, { value: 'week', label: t('ca.weekly') }, { value: 'list', label: t('ca.listView') }]} />
        {mode === 'global' && <Select aria-label={t('c.client')} className="w-auto" value={f.client ?? 'all'} onChange={(e) => set('client', e.target.value)}><option value="all">{t('c.allClients')}</option>{clientsAll.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}
        <Select aria-label="Platform" className="w-auto" value={f.platform ?? 'all'} onChange={(e) => set('platform', e.target.value)}><option value="all">{L({ en: 'Platform', ar: 'المنصة' })}: {t('c.all')}</option>{OPTIONS.platform.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select>
        <Select aria-label="Format" className="w-auto" value={f.format ?? 'all'} onChange={(e) => set('format', e.target.value)}><option value="all">{L({ en: 'Type', ar: 'النوع' })}: {t('c.all')}</option>{OPTIONS.format.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select>
        <Select aria-label="Campaign" className="w-auto" value={f.campaign ?? 'all'} onChange={(e) => set('campaign', e.target.value)}><option value="all">{t('nav.campaigns')}: {t('c.all')}</option>{campOpts.map((c) => <option key={c.id} value={c.id}>{tx(c.name, lang)}</option>)}</Select>
        <Select aria-label={t('c.member')} className="w-auto" value={f.member ?? 'all'} onChange={(e) => set('member', e.target.value)}><option value="all">{t('c.member')}: {t('c.all')}</option>{db.team.filter((m) => m.role !== 'client').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select>
        <Select aria-label={t('c.status')} className="w-auto" value={f.stage ?? 'all'} onChange={(e) => set('stage', e.target.value)}><option value="all">{t('c.status')}: {t('c.all')}</option>{OPTIONS.stage.map((o) => <option key={o.value} value={o.value}>{L(o.label)}</option>)}</Select>
        {active > 0 && <Button variant="ghost" size="sm" onClick={clear}>{t('c.clear')}</Button>}
        {can('content', 'create') && <Button size="sm" className="ms-auto" onClick={() => startCreate(`${year}-${String(month + 1).padStart(2, '0')}-${String(Math.min(15, 28)).padStart(2, '0')}`)}><Plus size={14} />{t('ca.addContent')}</Button>}
      </div>
      <div className="flex flex-wrap gap-3 text-[11px] text-muted no-print">{OPTIONS.platform.slice(0, 6).map((o) => <span key={o.value} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: PCOL[o.value] }} />{L(o.label)}</span>)}<span>◆ {t('ca.event')}</span><span>▶ ■ {t('nav.campaigns')}</span></div>

      {view === 'month' && (
        <div className="overflow-x-auto rounded-card border-s border-t border-line bg-surface"><div className="min-w-[760px]"><div className="grid grid-cols-7 border-b border-e border-line bg-surface2 text-center text-xs text-muted">{dayNames.map((n) => <div key={n} className="py-1.5">{n}</div>)}</div>
          <div className="grid grid-cols-7" data-testid="month-grid">{monthCells.map((d) => <Cell key={iso(d)} d={d} muted={d.getMonth() !== month} />)}</div></div></div>)}
      {view === 'week' && (<div>
        <div className="mb-2 flex items-center gap-2 text-xs text-muted no-print"><Button size="sm" variant="outline" disabled={anchor === 0} onClick={() => setAnchor(anchor - 1)}>←</Button><span>{fmtDate(iso(weekDays[0]), lang)} → {fmtDate(iso(weekDays[6]), lang)}</span><Button size="sm" variant="outline" disabled={anchor >= 5} onClick={() => setAnchor(anchor + 1)}>→</Button></div>
        <div className="overflow-x-auto rounded-card border-s border-t border-line bg-surface"><div className="grid min-w-[760px] grid-cols-7">{weekDays.map((d) => <Cell key={iso(d)} d={d} tall />)}</div></div></div>)}
      {view === 'year' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 12 }, (_, m) => { const n = items.filter((i) => { const d = new Date(i.publishDate); return d.getFullYear() === year && d.getMonth() === m; });
          return (<button key={m} onClick={() => { setMonth(m); setView('month'); }} className="rounded-card border border-line bg-surface p-3 text-start hover:shadow-md" data-month={m}>
            <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">{monthName(m, lang, year)}</span><Badge tone={n.length ? 'brand' : 'neutral'}>{n.length}</Badge></div>
            <div className="flex flex-wrap gap-1">{OPTIONS.platform.map((p) => { const c = n.filter((x) => x.platform === p.value).length; return c ? <span key={p.value} className="flex items-center gap-1 rounded bg-surface2 px-1.5 py-0.5 text-[11px]"><span className="h-2 w-2 rounded-full" style={{ background: PCOL[p.value] }} />{c}</span> : null; })}</div>
            {events.filter((e) => new Date(e.date).getFullYear() === year && new Date(e.date).getMonth() === m).slice(0, 2).map((e) => <p key={e.id} className="mt-1 truncate text-[11px] text-warning">◆ {tx(e.title, lang)}</p>)}</button>); })}</div>)}
      {view === 'list' && (listItems.length === 0 ? <p className="rounded-card border border-dashed border-line p-8 text-center text-sm text-muted">{t('ca.noItems')}</p> :
        <div className="overflow-x-auto rounded-card border border-line bg-surface"><table className="w-full min-w-[640px] text-sm"><tbody>{listItems.map((c) => (
          <tr key={c.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-surface2/60" onClick={() => setOpenTask(c.id)}><td className="w-24 px-3 py-2 num text-xs text-muted">{fmtDate(c.publishDate, lang)}</td><td className="px-2"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: colorOf(c) }} /></td><td className="px-2 font-medium">{tx(c.title, lang)}</td>{mode === 'global' && <td className="px-2 text-muted">{clientName(c.clientId)}</td>}<td className="px-2 text-muted">{opt('platform', c.platform)}</td><td className="px-2"><Badge tone={optTone('stage', c.stage)}>{opt('stage', c.stage)}</Badge></td></tr>))}</tbody></table></div>)}

      {openTask && <TaskDrawer id={openTask} onClose={() => setOpenTask(null)} />}
      {pickClient && (<Modal open onOpenChange={(o) => !o && setPickClient(null)} title={L({ en: 'Choose a client', ar: 'اختر العميل' })} description={fmtDate(pickClient, lang)}><div className="flex flex-col gap-2">{clientsAll.map((c) => <Button key={c.id} variant="outline" onClick={() => { setCreating({ date: pickClient, clientId: c.id }); setPickClient(null); }}><span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.name}</Button>)}</div></Modal>)}
      {creating?.clientId && <EntityForm col="content" open clientId={creating.clientId} defaults={{ publishDate: creating.date, dueDate: creating.date, stage: 'backlog', priority: 'medium', distribution: 'organic', ...autoCode('content', db.content, db.clients.find((c) => c.id === creating.clientId)) }} aside={(v) => <ContentPreview v={v} />} onOpenChange={(o) => !o && setCreating(null)} onSaved={() => toast.success(t('c.created'))} />}
    </div>
  );
}
