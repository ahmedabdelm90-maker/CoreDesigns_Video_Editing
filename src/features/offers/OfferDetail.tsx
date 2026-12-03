import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Archive, ArchiveRestore, Copy, Trash2, Package } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { EntityForm } from '@/components/forms/EntityForm';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/dialog';
import { Tabs, Segmented } from '@/components/ui/tabs';
import { StatCard } from '@/components/charts';
import { Val } from '@/components/shared/Val';
import { OFFER_TABS, type OfferTab } from '@/lib/offerEntities';
import { getEntity, type FieldDef } from '@/lib/entities';
import { optTone } from '@/lib/options';
import { useT, useCan } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { financials, completion, linkedRecords, linkedTotal, performanceOf, suggestDecision } from '@/services';
import { fmtMoney, fmtNum, fmtPct, tx } from '@/lib/utils';
import type { Rec } from '@/types';
import { CompletionBar, FinancialSummary, FIN_KEYS, PackagesEditor, VariantsEditor, useFinanceAccess, useOfferActions } from './parts';
import NotFoundGuard from './notFound';

const filled = (v: unknown) => v != null && v !== '' && !(Array.isArray(v) && v.length === 0);

function LinkList({ rows, title, meta, to, empty }: { rows: Rec[]; title: (r: Rec) => string; meta?: (r: Rec) => React.ReactNode; to?: string; empty: string }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return <ul className="divide-y divide-line">{rows.slice(0, 8).map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2 py-1.5 text-sm"><span className="min-w-0 flex-1 truncate">{title(r)}</span>{meta?.(r)}</li>)}
    {rows.length > 8 && <li className="py-1.5 text-xs text-muted">+{rows.length - 8}{to && <Link className="ms-2 text-brand underline" to={to}>→</Link>}</li>}</ul>;
}

export default function OfferDetail() {
  const { clientId: cid = '', offerId } = useParams(); const { t, L, lang, opt } = useT(); const nav = useNavigate(); const { can } = useCan();
  const offer = useData((s) => s.db.offers.find((o) => o.id === offerId && o.clientId === cid)); const db = useData((s) => s.db); const update = useData((s) => s.update); const create = useData((s) => s.create);
  const actions = useOfferActions(); const acc = useFinanceAccess(offer);
  const [mode, setMode] = useState<'intel' | 'brief'>('intel'); const [tab, setTab] = useState<OfferTab>('overview'); const [edit, setEdit] = useState<OfferTab | null>(null);
  const [seg, setSeg] = useState<string | null>(null);
  const cfg = getEntity('offers');
  const l = useMemo(() => (offer ? linkedRecords(db, cid, offer.id) : null), [db, cid, offer]);
  if (!offer || !l) return <NotFoundGuard />;
  const comp = completion(offer); const fin = financials(offer); const perf = performanceOf(db, cid, offer.id); const editable = can('business', 'edit');
  const tabFields = (id: OfferTab) => cfg.fields.filter((f) => f.tab === id && !(acc.hidden && FIN_KEYS.includes(f.key)));
  const visibleFields = (id: OfferTab) => tabFields(id).filter((f) => !f.showIf || f.showIf(offer));
  const hideFor = (id: OfferTab) => cfg.fields.filter((f) => f.tab !== id || (acc.hidden && FIN_KEYS.includes(f.key))).map((f) => f.key);

  const renderTab = (id: OfferTab) => {
    const fields = visibleFields(id); const sections: { name: string; items: FieldDef[] }[] = [];
    for (const f of fields) { const n = L(f.section); let s = sections.find((x) => x.name === n); if (!s) { s = { name: n, items: [] }; sections.push(s); } s.items.push(f); }
    const missing = comp.missing.filter((f) => f.tab === id);
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm">{comp.byTab[id].total > 0 && <Badge tone={comp.byTab[id].done === comp.byTab[id].total ? 'success' : 'warning'}>{comp.byTab[id].done}/{comp.byTab[id].total}</Badge>}
            {missing.length > 0 && <span className="text-xs text-danger">{t('of.missing')}: {missing.map((m) => L(m.label)).join('، ')}</span>}</div>
          {editable && <div className="flex gap-2">
            {id === 'audience' && <Button size="sm" variant="outline" onClick={() => setSeg('')}><Plus size={14} />{t('of.aud.create')}</Button>}
            <Button size="sm" onClick={() => setEdit(id)}><Pencil size={13} />{t('of.editTab')}</Button></div>}
        </div>
        {id === 'pricing' && <FinancialSummary offer={offer} />}
        {sections.map((s) => {
          const shown = s.items.filter((f) => filled(offer[f.key]));
          return (
            <Card key={s.name}><CardHeader title={s.name} sub={shown.length < s.items.length ? `${shown.length}/${s.items.length}` : undefined} />
              <CardBody>{shown.length === 0 ? <p className="text-sm text-muted">—</p> : (
                <dl className="grid gap-4 sm:grid-cols-2">{shown.map((f) => (
                  <div key={f.key} className={f.wide || ['textarea', 'list', 'multi', 'refMulti'].includes(f.type) ? 'sm:col-span-2' : ''}>
                    <dt className="mb-1 text-xs font-medium text-muted">{L(f.label)}</dt>
                    <dd className="text-sm">{f.type === 'list' ? <ul className="list-disc space-y-0.5 ps-5">{(offer[f.key] as any[]).map((x, i) => <li key={i}>{tx(x, lang)}</li>)}</ul> : <Val field={f} rec={offer} />}</dd>
                  </div>))}</dl>)}</CardBody></Card>
          );
        })}
        {id === 'pricing' && (offer.kind === 'service' || offer.kind === 'package' || offer.pricingModel === 'packages' ? <PackagesEditor offer={offer} /> : <VariantsEditor offer={offer} />)}
        {id === 'pricing' && (offer.kind === 'bundle' || offer.kind === 'package') && offer.includedOfferIds?.length > 0 && (
          <Card><CardHeader title={L({ en: 'Included offers', ar: 'العروض المشمولة' })} /><CardBody><ul className="list-disc ps-5 text-sm">{offer.includedOfferIds.map((x: string) => <li key={x}><Link className="text-brand underline" to={`/c/${cid}/offers/${x}`}>{tx(db.offers.find((o) => o.id === x)?.name, lang)}</Link></li>)}</ul></CardBody></Card>)}
      </div>
    );
  };

  const winningTests = l.tests.filter((x) => x.decision === 'scale' || (x.status === 'completed' && suggestDecision(x).decision === 'scale'));
  const concept = (id?: string) => db.concepts.find((c) => c.id === id);
  const winnerOf = (x: Rec) => concept(x.decision === 'scale' ? x.variantId : undefined) ?? concept(x.variantId);
  const none = t('of.i.none');
  const intel = (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label={t('of.price')} value={fmtMoney(fin.price, lang)} />
        <StatCard label={t('of.margin')} value={acc.hidden ? '🔒' : fin.grossMargin == null ? 'N/A' : fmtPct(fin.grossMargin * 100, lang, 0)} />
        <StatCard label={t('of.breakEven')} value={acc.hidden ? '🔒' : fin.breakEvenRoas == null ? 'N/A' : `${fmtNum(+fin.breakEvenRoas.toFixed(2), lang)}×`} />
        <StatCard label={t('of.completion')} value={`${comp.pct}%`} sub={comp.pct === 100 ? t('of.complete') : t('of.draft')} onClick={() => { setMode('brief'); }} />
        <StatCard label={t('of.i.linked')} value={fmtNum(linkedTotal(l), lang)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title={t('of.i.summary')} action={<Button variant="ghost" size="sm" onClick={() => { setMode('brief'); setTab('overview'); }}>{t('of.view.brief')}</Button>} /><CardBody className="space-y-2 text-sm">
          {filled(offer.description) && <p>{L(offer.description)}</p>}
          <div className="flex flex-wrap gap-1.5">{offer.status && <Badge tone={optTone('offerStatus', offer.status)}>{opt('offerStatus', offer.status)}</Badge>}{(offer.roles ?? []).map((r: string) => <Badge key={r} tone="brand">{opt('offerRole', r)}</Badge>)}{offer.pricingModel && <Badge>{opt('pricingModel', offer.pricingModel)}</Badge>}</div>
          {[['deliveryTime', 'Delivery time', 'مدة التسليم'], ['geography', 'Geographic availability', 'التوفر الجغرافي'], ['peakPeriods', 'Peak sales periods', 'فترات الذروة']].filter(([k]) => filled(offer[k])).map(([k, en, ar]) => <p key={k} className="text-xs text-muted"><b>{lang === 'ar' ? ar : en}:</b> {L(offer[k])}</p>)}
        </CardBody></Card>
        <Card><CardHeader title={t('of.i.audience')} /><CardBody className="space-y-2 text-sm">
          {filled(offer.idealCustomer) && <p>{L(offer.idealCustomer)}</p>}
          <LinkList rows={db.audiences.filter((a) => (offer.audienceIds ?? []).includes(a.id))} title={(a) => tx(a.name, lang)} meta={(a) => a.awareness && <Badge>{opt('awareness', a.awareness)}</Badge>} empty={none} />
        </CardBody></Card>
        <Card><CardHeader title={t('of.i.value')} /><CardBody className="space-y-2 text-sm">{filled(offer.valueProp) ? <p className="font-medium">{L(offer.valueProp)}</p> : <p className="text-muted">{none}</p>}{filled(offer.differentiation) && <p className="text-muted">{L(offer.differentiation)}</p>}
          <div className="flex flex-wrap gap-1.5">{(offer.sellingPoints ?? []).map((x: any, i: number) => <Badge key={i} tone="info">{tx(x, lang)}</Badge>)}</div></CardBody></Card>
        <FinancialSummary offer={offer} />
        <Card><CardHeader title={t('of.i.objectives')} /><CardBody>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">{[['priority', 'select'], ['targetSales', 'number'], ['targetRevenue', 'money'], ['targetLeads', 'number'], ['targetCpa', 'money'], ['targetRoas', 'number'], ['adBudget', 'money'], ['funnelStage', 'select']].map(([k]) => { const fd = cfg.fields.find((x) => x.key === k)!; return <div key={k}><dt className="text-xs text-muted">{L(fd.label)}</dt><dd><Val field={fd} rec={offer} /></dd></div>; })}</dl></CardBody></Card>
        <Card><CardHeader title={t('of.i.performance')} /><CardBody className="space-y-3 text-sm">
          {perf.spend == null && perf.revenue == null ? <p className="text-muted">{t('of.i.noPerf')}</p> : (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[[t('of.i.spend'), fmtMoney(perf.spend, lang)], [t('of.i.revenue'), fmtMoney(perf.revenue, lang)], [t('of.i.roas'), perf.roas == null ? 'N/A' : `${fmtNum(+perf.roas.toFixed(2), lang)}×`], [t('of.i.cpl'), fmtMoney(perf.cpl, lang)]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className={`num font-semibold ${v === 'N/A' ? 'text-muted' : ''}`}>{v}</dd></div>)}</dl>)}
          <p className="text-xs text-muted">{t('of.i.tests')}: {perf.tests.length}</p></CardBody></Card>
        <Card><CardHeader title={t('of.i.campaigns')} action={<Link className="text-xs text-brand hover:underline" to={`/c/${cid}/campaigns`}>→</Link>} /><CardBody><LinkList rows={l.campaigns.filter((c) => ['live', 'planned'].includes(c.status)) .concat(l.campaigns.filter((c) => !['live', 'planned'].includes(c.status)))} title={(c) => tx(c.name, lang)} meta={(c) => <Badge tone={optTone('campaignStatus', c.status)}>{opt('campaignStatus', c.status)}</Badge>} empty={none} /></CardBody></Card>
        <Card><CardHeader title={t('of.i.content')} action={<Link className="text-xs text-brand hover:underline" to={`/c/${cid}/content`}>→</Link>} /><CardBody><LinkList rows={l.content} title={(c) => tx(c.title, lang)} meta={(c) => <Badge tone={optTone('stage', c.stage)}>{opt('stage', c.stage)}</Badge>} empty={none} to={`/c/${cid}/content`} /></CardBody></Card>
        <Card><CardHeader title={t('of.i.creative')} action={<Link className="text-xs text-brand hover:underline" to={`/c/${cid}/creative`}>→</Link>} /><CardBody className="space-y-2 text-sm">
          <p className="text-xs text-muted">{[['pillars', 'chain.pillar'], ['topics', 'chain.topic'], ['angles', 'chain.angle'], ['concepts', 'chain.concept']].map(([c, k]) => `${t(k)}: ${l[c as 'pillars'].length}`).join(' · ')}</p>
          <LinkList rows={l.concepts} title={(c) => `${c.creativeId ?? ''} ${tx(c.title, lang)}`} meta={(c) => <Badge tone={optTone('conceptStatus', c.status)}>{opt('conceptStatus', c.status)}</Badge>} empty={none} /></CardBody></Card>
        <Card><CardHeader title={t('of.i.angles')} /><CardBody><LinkList rows={l.learnings.filter((x) => ['winningAngle', 'winningHook', 'winningTopic'].includes(x.kind))} title={(x) => tx(x.learning, lang)} meta={(x) => <Badge tone="success">{opt('learningKind', x.kind)}</Badge>} empty={none} /></CardBody></Card>
        <Card><CardHeader title={t('of.i.creatives')} /><CardBody className="space-y-2">
          <LinkList rows={winningTests} title={(x) => `${x.testId ?? ''} → ${tx(winnerOf(x)?.title, lang) || tx(x.name, lang)}`} meta={(x) => <Badge tone="success">{opt('decision', x.decision ?? suggestDecision(x).decision)}</Badge>} empty={none} />
          {(offer.winningCreatives ?? []).length > 0 && <ul className="list-disc ps-5 text-xs text-muted">{(offer.winningCreatives as any[]).map((x, i) => <li key={i}>{tx(x, lang)}</li>)}</ul>}</CardBody></Card>
        <Card className="lg:col-span-2"><CardHeader title={t('of.i.learnings')} action={<Link className="text-xs text-brand hover:underline" to={`/c/${cid}/learning`}>→</Link>} /><CardBody><LinkList rows={l.learnings} title={(x) => tx(x.learning, lang)} meta={(x) => <Badge>{opt('learningKind', x.kind)}</Badge>} empty={none} /></CardBody></Card>
      </div>
    </div>
  );

  return (
    <div>
      <div className="mb-2"><Link to={`/c/${cid}/offers`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-brand"><ArrowLeft size={14} className="rtl:rotate-180" />{t('of.back')}</Link></div>
      <PageHeader icon={<Package size={20} />} title={<span className="flex flex-wrap items-center gap-2">{L(offer.name)}{offer.demo && <Badge tone="warning">{t('of.demo')}</Badge>}{offer.archived === 'yes' && <Badge>{t('of.archived')}</Badge>}</span>}
        sub={<span className="flex flex-wrap items-center gap-2"><Badge tone={optTone('offerKind', offer.kind)}>{opt('offerKind', offer.kind)}</Badge>{offer.categoryId && <span>{tx(db.offerCategories.find((c) => c.id === offer.categoryId)?.name, lang)}</span>}</span>}
        actions={<>
          <div className="w-44"><CompletionBar offer={offer} compact /></div>
          <Segmented value={mode} onChange={(v) => setMode(v as 'intel' | 'brief')} items={[{ value: 'intel', label: t('of.view.intel') }, { value: 'brief', label: t('of.view.brief') }]} />
          {editable && <Button variant="outline" size="sm" onClick={() => actions.archive(offer)}>{offer.archived === 'yes' ? <ArchiveRestore size={14} /> : <Archive size={14} />}{offer.archived === 'yes' ? t('of.unarchive') : t('of.archive')}</Button>}
          {can('business', 'create') && <Button variant="outline" size="sm" onClick={() => { const c = actions.duplicate(offer); if (c) nav(`/c/${cid}/offers/${c.id}`); }}><Copy size={14} />{t('c.duplicate')}</Button>}
          {can('business', 'delete') && <Button variant="outline" size="sm" onClick={() => actions.askDelete(offer)}><Trash2 size={14} />{t('c.delete')}</Button>}</>} />
      {mode === 'intel' ? intel : (
        <div className="space-y-4">
          <Tabs value={tab} onChange={(v) => setTab(v as OfferTab)} items={OFFER_TABS.map((x) => ({ value: x.id, label: lang === 'ar' ? x.ar : x.en, count: comp.byTab[x.id].total ? comp.byTab[x.id].total - comp.byTab[x.id].done : undefined }))} />
          {renderTab(tab)}
        </div>
      )}
      {edit && <EntityForm col="offers" open record={offer} hideKeys={hideFor(edit)} clientId={cid} title={`${t('c.edit')} — ${lang === 'ar' ? OFFER_TABS.find((x) => x.id === edit)!.ar : OFFER_TABS.find((x) => x.id === edit)!.en}`} onOpenChange={(o) => !o && setEdit(null)} onSaved={() => toast.success(t('of.saved'))} />}
      <Modal open={seg !== null} onOpenChange={(o) => !o && setSeg(null)} title={t('of.aud.create')} footer={<><Button variant="outline" onClick={() => setSeg(null)}>{t('c.cancel')}</Button>
        <Button disabled={!seg?.trim()} onClick={() => { const a = create('audiences', { clientId: cid, name: seg!.trim(), targetType: 'offers', offerIds: [offer.id], awareness: offer.awareness ?? '' }); update('offers', offer.id, { audienceIds: [...(offer.audienceIds ?? []), a.id] }); setSeg(null); toast.success(t('of.aud.created')); }}>{t('c.save')}</Button></>}>
        <label className="mb-1.5 block text-[13px] font-medium" htmlFor="seg-name">{t('of.aud.name')}</label><Input id="seg-name" autoFocus value={seg ?? ''} onChange={(e) => setSeg(e.target.value)} /></Modal>
      {actions.dialog(() => nav(`/c/${cid}/offers`))}
    </div>
  );
}
