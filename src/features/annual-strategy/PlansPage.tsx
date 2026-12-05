import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CalendarClock, CopyPlus, Map } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { RecordDetail } from '@/components/shared/RecordDetail';
import { EntityForm } from '@/components/forms/EntityForm';
import { Modal } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { useT, useClientId, useCollection } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { nextMonthPlanDraft } from '@/services/planning';
import { monthName, fmtMoney, tx, cn } from '@/lib/utils';
import { optTone } from '@/lib/options';
import type { Rec } from '@/types';

function Timeline({ plans, year, onOpen }: { plans: Rec[]; year: number; onOpen: (r: Rec) => void }) {
  const { lang, L, t } = useT();
  const of = (lv: string) => plans.filter((p) => p.level === lv && p.year === year);
  const tone = (s: string) => ({ success: 'bg-success-soft border-success/40 text-success-ink', info: 'bg-info-soft border-info/40 text-info-ink', warning: 'bg-warning-soft border-warning/40', brand: 'bg-primary-soft border-brand/40 text-primary', neutral: 'bg-surface2' } as any)[optTone('planStatus', s)];
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface p-3"><div className="min-w-[880px] space-y-2" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="grid grid-cols-12 gap-1 text-center text-xs text-muted">{Array.from({ length: 12 }, (_, i) => <div key={i}>{monthName(i, lang, year)}</div>)}</div>
      <div className="grid grid-cols-12 gap-1">{of('annual').map((p) => <button key={p.id} onClick={() => onOpen(p)} className={cn('col-span-12 rounded-btn border px-3 py-2 text-start text-sm font-medium', tone(p.status))}>{tx(p.title, lang)} · {fmtMoney(p.budget, lang)}</button>)}</div>
      <div className="grid grid-cols-12 gap-1">{[1, 2, 3, 4].map((q) => { const p = of('quarterly').find((x) => x.quarter === q); return p ? <button key={q} onClick={() => onOpen(p)} className={cn('col-span-3 rounded-btn border px-2 py-2 text-start text-xs font-medium', tone(p.status))}>Q{q} — {tx(p.title, lang)}</button> : <div key={q} className="col-span-3 rounded-btn border border-dashed border-line px-2 py-2 text-xs text-muted">Q{q} — {L({ en: 'no plan', ar: 'مفيش خطة' })}</div>; })}</div>
      <div className="grid grid-cols-12 gap-1">{Array.from({ length: 12 }, (_, i) => { const p = of('monthly').find((x) => x.month === i + 1); return p ? <button key={i} onClick={() => onOpen(p)} className={cn('rounded-btn border px-1 py-2 text-xs font-medium', tone(p.status))}>{fmtMoney(p.budget, lang)}</button> : <div key={i} className="rounded-btn border border-dashed border-line py-2 text-center text-xs text-muted">—</div>; })}</div>
    </div><p className="mt-2 text-xs text-muted">{t('c.year')}: {year}</p></div>
  );
}

function MonthCalendar({ plans, year, onOpen }: { plans: Rec[]; year: number; onOpen: (r: Rec) => void }) {
  const { lang } = useT();
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 12 }, (_, i) => { const p = plans.find((x) => x.level === 'monthly' && x.year === year && x.month === i + 1);
    return <button key={i} onClick={() => p && onOpen(p)} disabled={!p} className={cn('rounded-card border p-3 text-start', p ? 'border-line bg-surface hover:shadow-md' : 'border-dashed border-line text-muted')}><div className="text-sm font-semibold">{monthName(i, lang, year)}</div>{p ? <><Badge tone={optTone('planStatus', p.status)}>{p.status}</Badge><p className="mt-1 text-xs text-muted">{fmtMoney(p.budget, lang)}</p></> : <p className="text-xs">—</p>}</button>; })}</div>;
}

export default function PlansPage() {
  const { t, lang, L } = useT(); const cid = useClientId()!; const level = (useParams().level ?? 'annual') as 'annual' | 'quarterly' | 'monthly';
  const year = useUI((s) => s.year);
  const plans = useCollection('plans', cid); const campaigns = useCollection('campaigns', cid); const content = useCollection('content', cid);
  const create = useData((s) => s.create);
  const [detail, setDetail] = useState<Rec | null>(null); const [edit, setEdit] = useState<Rec | null>(null); const [dup, setDup] = useState<Rec | null>(null);
  const [dm, setDm] = useState(1); const [dy, setDy] = useState(2027);
  const Icon = level === 'annual' ? Map : CalendarClock;

  const children = (p: Rec) => {
    if (p.level === 'annual') return plans.filter((x) => x.level === 'quarterly' && x.year === p.year);
    if (p.level === 'quarterly') return plans.filter((x) => x.level === 'monthly' && x.year === p.year && x.quarter === p.quarter);
    return [];
  };
  const monthItems = (p: Rec) => content.filter((c) => c.publishDate?.startsWith(`${p.year}-${String(p.month).padStart(2, '0')}`));
  const weeks = (items: Rec[]) => { const w: Record<number, Rec[]> = {}; items.forEach((c) => { const d = +c.publishDate.slice(8, 10); (w[Math.ceil(d / 7)] ??= []).push(c); }); return w; };

  return (
    <div className="space-y-4">
      <PageHeader icon={<Icon size={20} />} title={`${t('nav.strategy')} — ${t(`nav.${level}`)}`} sub="Year → Quarter → Month → Week → Campaign → Content"
        actions={<div className="flex gap-1">{(['annual', 'quarterly', 'monthly'] as const).map((l) => <Link key={l} to={`/c/${cid}/plans/${l}`} className={cn('rounded-btn border px-3 py-1.5 text-sm', l === level ? 'border-brand bg-primary-soft/60 font-semibold' : 'border-line text-muted hover:bg-surface2')}>{t(`nav.${l}`)}</Link>)}</div>} />
      <CollectionView col="plans" module="strategy" scope={`plans:${cid}`} clientId={cid} filter={(r) => r.level === level} defaults={{ level, year, status: 'draft' }} onOpen={setDetail}
        extraActions={(r) => r.level === 'monthly' ? [{ label: L({ en: 'Duplicate to another month', ar: 'تكرار لشهر تاني' }), icon: <CopyPlus size={14} />, onClick: () => { setDup(r); setDm(r.month === 12 ? 1 : r.month + 1); setDy(r.month === 12 ? r.year + 1 : r.year); } }] : []}
        renderExtraViews={() => [
          { value: 'timeline', label: <>{L({ en: 'Timeline', ar: 'جدول زمني' })}</>, node: <Timeline plans={plans} year={year} onOpen={setDetail} /> },
          { value: 'calendar', label: <>{t('nav.calendar').slice(0, 0)}{L({ en: 'Calendar', ar: 'تقويم' })}</>, node: <MonthCalendar plans={plans} year={year} onOpen={setDetail} /> },
        ]} />
      {detail && !edit && (
        <RecordDetail col="plans" module="strategy" rec={detail} onClose={() => setDetail(null)} onEdit={() => setEdit(detail)}>
          {children(detail).length > 0 && <section><h3 className="mb-2 text-xs font-semibold uppercase text-muted">{detail.level === 'annual' ? t('nav.quarterly') : t('nav.monthly')}</h3><ul className="space-y-1">{children(detail).map((c) => <li key={c.id}><button onClick={() => setDetail(c)} className="w-full rounded-btn border border-line px-3 py-2 text-start text-sm hover:bg-surface2">{tx(c.title, lang)} · {fmtMoney(c.budget, lang)}</button></li>)}</ul></section>}
          {detail.level === 'monthly' && <section><h3 className="mb-2 text-xs font-semibold uppercase text-muted">{L({ en: 'Weeks → Content', ar: 'الأسابيع ← المحتوى' })}</h3>
            {Object.entries(weeks(monthItems(detail))).map(([w, items]) => <div key={w} className="mb-2"><div className="text-xs font-medium text-muted">{L({ en: 'Week', ar: 'الأسبوع' })} {w}</div><ul className="text-sm">{items.map((c) => <li key={c.id}>• {tx(c.title, lang)}</li>)}</ul></div>)}
            {monthItems(detail).length === 0 && <p className="text-sm text-muted">—</p>}
            <h3 className="mb-1 mt-3 text-xs font-semibold uppercase text-muted">{t('nav.campaigns')}</h3><ul className="text-sm">{campaigns.filter((c) => c.startDate <= `${detail.year}-${String(detail.month).padStart(2, '0')}-31` && c.endDate >= `${detail.year}-${String(detail.month).padStart(2, '0')}-01`).map((c) => <li key={c.id}>• {tx(c.name, lang)}</li>)}</ul></section>}
        </RecordDetail>)}
      {edit && <EntityForm col="plans" open record={edit} clientId={cid} onOpenChange={(o) => { if (!o) { setEdit(null); setDetail(null); } }} onSaved={() => toast.success(t('c.saved'))} />}
      {dup && (
        <Modal open onOpenChange={(o) => !o && setDup(null)} title={L({ en: 'Duplicate monthly plan', ar: 'تكرار الخطة الشهرية' })} description={L({ en: 'A new draft is created. The original and its actual results are preserved.', ar: 'هيتعمل مسودة جديدة. الخطة الأصلية ونتائجها الفعلية هتفضل محفوظة.' })}
          footer={<><Button variant="outline" onClick={() => setDup(null)}>{t('c.cancel')}</Button><Button onClick={() => { create('plans', { ...nextMonthPlanDraft(dup, dy, dm), clientId: cid, title: `${monthName(dm - 1, 'en', dy)} ${dy} (copy)` }); toast.success(t('c.duplicated')); setDup(null); }}>{t('c.duplicate')}</Button></>}>
          <div className="grid grid-cols-2 gap-3"><Field label={t('c.month')}><Input type="number" min={1} max={12} value={dm} onChange={(e) => setDm(Math.min(12, Math.max(1, +e.target.value || 1)))} /></Field><Field label={t('c.year')}><Input type="number" value={dy} onChange={(e) => setDy(+e.target.value)} /></Field></div>
        </Modal>)}
      <Card className="hidden"><CardHeader title="" /><CardBody>{''}</CardBody></Card>
    </div>
  );
}
