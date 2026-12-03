import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Megaphone } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { RecordDetail } from '@/components/shared/RecordDetail';
import { EntityForm } from '@/components/forms/EntityForm';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/misc';
import { useT, useClientId, useCollection } from '@/hooks';
import { optTone } from '@/lib/options';
import { fmtDate, fmtMoney, fmtNum, tx } from '@/lib/utils';
import type { Rec } from '@/types';

const ratio = (a?: number, b?: number) => (a == null || !b ? null : a / b);
export default function CampaignsPage() {
  const { t, lang, opt, L } = useT(); const cid = useClientId()!; const [sp, setSp] = useSearchParams();
  const concepts = useCollection('concepts', cid); const content = useCollection('content', cid);
  const [detail, setDetail] = useState<Rec | null>(null); const [edit, setEdit] = useState<Rec | null>(null);
  const kpi = (label: string, tgt: number | undefined, act: number | undefined, fmt: (n: number) => string, inverse = false) => {
    const r = ratio(act, tgt); const good = r == null ? null : inverse ? r <= 1 : r >= 1;
    return <div key={label} className="rounded-btn border border-line p-3"><div className="text-xs text-muted">{label}</div><div className="mt-1 flex items-baseline justify-between"><span className="text-lg font-semibold num">{act == null ? 'N/A' : fmt(act)}</span><span className="text-xs text-muted num">/ {tgt == null ? 'N/A' : fmt(tgt)}</span></div>
      {r != null && <Progress className="mt-2" value={Math.min(100, r * 100)} tone={good ? 'success' : 'warning'} />}</div>;
  };
  return (
    <div className="space-y-3">
      <PageHeader icon={<Megaphone size={20} />} title={t('nav.campaigns')} sub={L({ en: 'Plan, link creatives, and track target vs. actual KPIs', ar: 'خطط واربط الكرييتيف وتابع المستهدف مقابل الفعلي' })} />
      <CollectionView col="campaigns" module="campaigns" scope={`camp:${cid}`} clientId={cid} onOpen={setDetail} defaults={{ status: 'draft' }}
        renderCard={(c, actions) => (
          <div className="h-full cursor-pointer rounded-card border border-line bg-surface p-4 hover:shadow-md" onClick={() => setDetail(c)}>
            <div className="flex items-start justify-between gap-2"><h3 className="font-semibold leading-snug">{tx(c.name, lang)}</h3><span onClick={(e) => e.stopPropagation()}>{actions}</span></div>
            <div className="mt-2 flex flex-wrap gap-1.5"><Badge tone={optTone('campaignStatus', c.status)}>{opt('campaignStatus', c.status)}</Badge><Badge tone="info">{opt('platform', c.platform)}</Badge><Badge>{opt('funnel', c.funnel)}</Badge></div>
            <p className="mt-3 text-xs text-muted num">{fmtDate(c.startDate, lang)} → {fmtDate(c.endDate, lang)}</p>
            <div className="mt-2 flex justify-between text-sm"><span className="text-muted">{L({ en: 'Budget', ar: 'الميزانية' })}</span><b className="num">{fmtMoney(c.budget, lang)}</b></div>
            <div className="mt-1 flex justify-between text-sm"><span className="text-muted">{L({ en: 'Spent', ar: 'المنفق' })}</span><b className="num">{c.a_spend == null ? 'N/A' : fmtMoney(c.a_spend, lang)}</b></div>
            {c.a_spend != null && <Progress className="mt-2" value={ratio(c.a_spend, c.budget)! * 100} />}
            <p className="mt-3 text-xs text-muted">{(c.conceptIds ?? []).length} {L({ en: 'linked creatives', ar: 'كرييتيف مرتبط' })}</p>
          </div>)} />
      {(sp.get('new')) && <EntityForm col="campaigns" open clientId={cid} defaults={{ status: 'draft' }} onOpenChange={(o) => !o && setSp({})} />}
      {detail && !edit && (
        <RecordDetail col="campaigns" module="campaigns" rec={detail} onClose={() => setDetail(null)} onEdit={() => setEdit(detail)}
          header={<div className="grid grid-cols-2 gap-2">
            {kpi('Leads', detail.t_leads, detail.a_leads, (n) => fmtNum(n, lang))}
            {kpi('CPL', detail.t_cpl, detail.a_spend != null && detail.a_leads ? detail.a_spend / detail.a_leads : undefined, (n) => fmtMoney(n, lang), true)}
            {kpi(L({ en: 'Revenue', ar: 'الإيراد' }), detail.t_revenue, detail.a_revenue, (n) => fmtMoney(n, lang))}
            {kpi('ROAS', detail.t_roas, detail.a_spend ? (detail.a_revenue ?? 0) / detail.a_spend : undefined, (n) => n.toFixed(2))}</div>}>
          <section><h3 className="mb-2 text-xs font-semibold uppercase text-muted">{L({ en: 'Linked creatives', ar: 'الكرييتيف المرتبط' })}</h3>
            <ul className="space-y-1 text-sm">{(detail.conceptIds ?? []).map((id: string) => { const c = concepts.find((x) => x.id === id); return c ? <li key={id} className="flex gap-2"><span className="num text-xs text-muted">{c.creativeId}</span>{tx(c.title, lang)}</li> : null; })}</ul>
            <h3 className="mb-2 mt-4 text-xs font-semibold uppercase text-muted">{t('nav.content')}</h3>
            <ul className="space-y-1 text-sm">{content.filter((c) => c.campaignId === detail.id).map((c) => <li key={c.id}>• {tx(c.title, lang)} <span className="text-xs text-muted">({opt('stage', c.stage)})</span></li>)}</ul></section>
        </RecordDetail>)}
      {edit && <EntityForm col="campaigns" open record={edit} clientId={cid} onOpenChange={(o) => { if (!o) { setEdit(null); setDetail(null); } }} />}
    </div>
  );
}
