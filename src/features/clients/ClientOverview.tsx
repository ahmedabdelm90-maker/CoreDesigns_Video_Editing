import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { ContactWhatsApp } from '@/features/portal/ui/ContactWhatsApp';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Progress, EmptyState } from '@/components/ui/misc';
import { StatCard } from '@/components/charts';
import { EntityForm } from '@/components/forms/EntityForm';
import { useT, useClient, useClientData, useCan } from '@/hooks';
import { fmtDate, fmtMoney, tx } from '@/lib/utils';
import { LifecycleBadge } from '@/features/agreements/LifecycleBadge';
import { isOverdue } from '@/lib/workflow';
import { optTone } from '@/lib/options';

export default function ClientOverview() {
  const { t, lang, opt } = useT(); const nav = useNavigate();
  const c = useClient(); const d = useClientData(); const { can } = useCan();
  const [edit, setEdit] = useState(false);
  if (!c) return <EmptyState title={t('c.notFound')} />;
  const base = `/c/${c.id}`;
  const chain = [
    { k: 'chain.insight', n: d.insights.length, to: 'audience' }, { k: 'chain.pillar', n: d.pillars.length, to: 'creative' }, { k: 'nav.creative', n: d.topics.length, label: 'Topics', to: 'creative' },
    { k: 'chain.angle', n: d.angles.length, to: 'creative' }, { k: 'chain.concept', n: d.concepts.length, to: 'creative' }, { k: 'nav.content', n: d.content.length, to: 'content' },
    { k: 'nav.campaigns', n: d.campaigns.length, to: 'campaigns' }, { k: 'chain.test', n: d.tests.length, to: 'testing' }, { k: 'chain.learning', n: d.learnings.length, to: 'learning' },
  ];
  const labels: Record<number, string> = { 2: lang === 'ar' ? 'Topics' : 'Topics' };
  const upcoming = d.content.filter((x) => x.dueDate >= '2026-12-03' && !['published', 'analysis'].includes(x.stage)).sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1)).slice(0, 5);
  const recent = [...d.learnings].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3);
  return (
    <div className="space-y-5">
      <PageHeader title={<span className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full" style={{ background: c.color }} />{c.name}</span>} sub={<span className="flex flex-wrap items-center gap-2">{tx(c.industry, lang)}<LifecycleBadge clientId={c.id} editable /></span>}
        actions={<><ContactWhatsApp clientId={c.id} /><Badge tone={optTone('clientStatus', c.status)}>{opt('clientStatus', c.status)}</Badge>{can('clients', 'edit') && <Button variant="outline" size="sm" onClick={() => setEdit(true)}><Pencil size={14} />{t('c.edit')}</Button>}</>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label={t('cl.objective')} value={<span className="text-sm font-medium leading-snug">{c.objective}</span>} />
        <StatCard label={t('cl.budget')} value={fmtMoney(c.monthlyBudget, lang)} sub={`${t('cl.contract')}: ${fmtDate(c.contractStart, lang, { month: 'short', year: 'numeric' })} → ${fmtDate(c.contractEnd, lang, { month: 'short', year: 'numeric' })}`} />
        <StatCard label={t('cl.progress')} value={`${c.progress ?? 0}%`} sub={<Progress value={c.progress ?? 0} />} />
        <StatCard label={t('c.overdue')} value={d.content.filter(isOverdue).length} tone={d.content.filter(isOverdue).length ? 'danger' : undefined} onClick={() => nav(`${base}/production`)} />
      </div>
      <Card><CardHeader title={lang === 'ar' ? 'سلسلة الاستراتيجية — من الإنسايت للدرس' : 'Strategy chain — insight to learning'} sub="Research → Strategy → Creative → Execution → Measurement → Learning" />
        <CardBody><div className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-9">{chain.map((x, i) => (
          <Link key={i} to={`${base}/${x.to}`} className="rounded-btn border border-line p-3 text-center hover:border-brand/50 hover:bg-surface2"><div className="text-xl font-semibold num">{x.n}</div><div className="mt-0.5 text-[11px] text-muted">{labels[i] ?? t(x.k)}</div></Link>))}</div></CardBody></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title={t('cl.deadlines')} /><CardBody>{upcoming.length === 0 ? <p className="text-sm text-muted">{t('c.empty')}</p> : <ul className="divide-y divide-line">{upcoming.map((x) => <li key={x.id} className="flex items-center gap-2 py-2 text-sm"><span className="num w-16 shrink-0 text-xs text-muted">{fmtDate(x.dueDate, lang)}</span><span className="flex-1 truncate">{tx(x.title, lang)}</span><Badge tone={optTone('stage', x.stage)}>{opt('stage', x.stage)}</Badge></li>)}</ul>}</CardBody></Card>
        <Card><CardHeader title={t('nav.learning')} action={<Link className="text-xs text-brand hover:underline" to={`${base}/learning`}>{t('c.view')}</Link>} /><CardBody><ul className="space-y-3">{recent.map((l) => <li key={l.id} className="text-sm"><div className="mb-1 flex items-center gap-2"><Badge tone={optTone('learningKind', l.kind)}>{opt('learningKind', l.kind)}</Badge><span className="text-xs text-muted num">{fmtDate(l.date, lang)}</span></div><p className="line-clamp-2">{tx(l.learning, lang)}</p></li>)}</ul></CardBody></Card>
      </div>
      {edit && <EntityForm col="clients" open record={c} onOpenChange={(o) => !o && setEdit(false)} onSaved={() => toast.success(t('c.saved'))} />}
    </div>
  );
}
