import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Target, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { CollectionView } from '@/components/shared/CollectionView';
import { RecordDetail } from '@/components/shared/RecordDetail';
import { EntityForm } from '@/components/forms/EntityForm';
import { Tabs } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/misc';
import { Modal } from '@/components/ui/dialog';
import { useT, useClientId, useCollection } from '@/hooks';
import { useView } from '@/hooks/useFilters';
import { tx } from '@/lib/utils';
import { OPTIONS } from '@/lib/options';
import type { Rec } from '@/types';

export default function AudiencePage() {
  const { t, lang, opt, L } = useT(); const cid = useClientId()!;
  const [tab, setTab] = useView(`audience:${cid}`, 'segments');
  const audiences = useCollection('audiences', cid); const insights = useCollection('insights', cid);
  const topics = useCollection('topics', cid); const angles = useCollection('angles', cid); const concepts = useCollection('concepts', cid);
  const [detail, setDetail] = useState<Rec | null>(null); const [edit, setEdit] = useState<Rec | null>(null); const [insight, setInsight] = useState<Rec | null>(null);
  const tabs = [{ value: 'segments', label: lang === 'ar' ? 'الشرائح' : 'Segments', count: audiences.length }, { value: 'personas', label: lang === 'ar' ? 'البيرسونا' : 'Buyer personas' }, { value: 'pains', label: lang === 'ar' ? 'نقاط الألم' : 'Pain points' },
    { value: 'objections', label: lang === 'ar' ? 'الاعتراضات' : 'Objections' }, { value: 'insights', label: lang === 'ar' ? 'إنسايتس العملاء' : 'Customer insights', count: insights.length }, { value: 'journey', label: lang === 'ar' ? 'رحلة العميل' : 'Customer journey' }];

  const segName = (id: string) => tx(audiences.find((a) => a.id === id)?.name, lang);
  const chainOf = (i: Rec) => {
    const ts = topics.filter((x) => x.insightId === i.id); const as = angles.filter((a) => ts.some((x) => x.id === a.topicId)); const cs = concepts.filter((c) => as.some((a) => a.id === c.angleId));
    return { ts, as, cs };
  };
  const listAcross = (key: 'painPoints' | 'objections', type: 'pain' | 'objection') => (
    <div className="grid gap-3 md:grid-cols-2">
      {audiences.map((a) => (
        <Card key={a.id}><CardHeader title={tx(a.name, lang)} /><CardBody><ul className="list-disc space-y-1.5 ps-5 text-sm">{(a[key] ?? []).map((x: any, i: number) => <li key={i}>{tx(x, lang)}</li>)}
          {insights.filter((i) => i.audienceId === a.id && i.type === type).map((i) => <li key={i.id} className="cursor-pointer text-brand" onClick={() => setInsight(i)}>{tx(i.text, lang)}</li>)}</ul></CardBody></Card>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader icon={<Target size={20} />} title={t('nav.audience')} sub={lang === 'ar' ? 'قاعدة بيانات أبحاث الجمهور المرتبطة بالمواضيع والزوايا' : 'Audience research linked to topics, angles and concepts'} />
      <Tabs items={tabs} value={tab} onChange={setTab} />
      {tab === 'segments' && <CollectionView col="audiences" module="audience" scope={`aud:${cid}`} clientId={cid} onOpen={setDetail}
        renderCard={(a, actions) => (
          <div className="h-full cursor-pointer rounded-card border border-line bg-surface p-4 hover:shadow-md" onClick={() => setDetail(a)}>
            <div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{tx(a.name, lang)}</h3><span onClick={(e) => e.stopPropagation()}>{actions}</span></div>
            <p className="mt-2 line-clamp-2 text-[13px] text-muted">{tx(a.demographics, lang)}</p>
            <div className="mt-3 flex flex-wrap gap-1.5"><Badge tone="info">{opt('awareness', a.awareness)}</Badge><Badge tone={a.confidence === 'high' ? 'success' : a.confidence === 'medium' ? 'warning' : 'danger'}>{opt('confidence', a.confidence)}</Badge>{(a.platforms ?? []).slice(0, 3).map((p: string) => <Badge key={p}>{opt('platform', p)}</Badge>)}</div>
            <p className="mt-3 line-clamp-2 border-s-2 border-accent ps-2 text-[13px] italic">“{tx(a.voc, lang)}”</p>
          </div>)} />}
      {tab === 'personas' && (audiences.length === 0 ? <EmptyState title={t('c.empty')} /> : <div className="grid gap-3 md:grid-cols-2">{audiences.map((a) => (
        <Card key={a.id}><CardBody className="flex gap-4"><div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-soft/70 text-primary dark:text-brand"><UserRound size={30} /></div>
          <div className="min-w-0"><h3 className="font-semibold">{tx(a.personaName, lang) || tx(a.name, lang)}</h3><p className="text-xs text-muted">{tx(a.name, lang)}</p><p className="mt-2 text-sm">{tx(a.personaBio, lang)}</p>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-xs"><div><dt className="text-muted">{lang === 'ar' ? 'الوضع الحالي' : 'Current'}</dt><dd>{tx(a.currentSituation, lang)}</dd></div><div><dt className="text-muted">{lang === 'ar' ? 'الوضع المطلوب' : 'Desired'}</dt><dd>{tx(a.desiredSituation, lang)}</dd></div></dl></div></CardBody></Card>))}</div>)}
      {tab === 'pains' && listAcross('painPoints', 'pain')}
      {tab === 'objections' && listAcross('objections', 'objection')}
      {tab === 'insights' && <CollectionView col="insights" module="audience" scope={`ins:${cid}`} clientId={cid} onOpen={setInsight} />}
      {tab === 'journey' && (
        <div className="grid gap-3 md:grid-cols-5">{OPTIONS.journeyStage.map((s) => (
          <Card key={s.value}><CardHeader title={L(s.label)} /><CardBody className="space-y-2">{insights.filter((i) => i.journeyStage === s.value).map((i) => <button key={i.id} onClick={() => setInsight(i)} className="w-full rounded-btn border border-line p-2 text-start text-xs hover:bg-surface2"><Badge tone={i.type === 'pain' ? 'danger' : i.type === 'objection' ? 'warning' : 'info'}>{opt('insightType', i.type)}</Badge><p className="mt-1 line-clamp-3">{tx(i.text, lang)}</p></button>)}
            {!insights.some((i) => i.journeyStage === s.value) && <p className="text-xs text-muted">—</p>}</CardBody></Card>))}</div>)}

      {detail && !edit && <RecordDetail col="audiences" module="audience" rec={detail} onClose={() => setDetail(null)} onEdit={() => setEdit(detail)} />}
      {edit && <EntityForm col="audiences" open record={edit} clientId={cid} onOpenChange={(o) => { if (!o) { setEdit(null); setDetail(null); } }} />}
      {insight && (
        <Modal open onOpenChange={(o) => !o && setInsight(null)} title={lang === 'ar' ? 'إنسايت العميل' : 'Customer insight'} wide>
          <p className="text-base font-medium">“{tx(insight.text, lang)}”</p>
          <p className="mt-1 text-xs text-muted">{segName(insight.audienceId)} · {opt('insightType', insight.type)} · {insight.source}</p>
          {(() => { const c = chainOf(insight); return (
            <div className="mt-4 space-y-3 text-sm"><h4 className="text-xs font-semibold uppercase text-muted">{lang === 'ar' ? 'مرتبط بـ' : 'Linked to'}</h4>
              <div><b>{lang === 'ar' ? 'المواضيع' : 'Topics'}:</b> {c.ts.length ? c.ts.map((x) => tx(x.name, lang)).join('، ') : '—'}</div>
              <div><b>{lang === 'ar' ? 'الزوايا' : 'Angles'}:</b> {c.as.length ? c.as.map((x) => tx(x.name, lang)).join('، ') : '—'}</div>
              <div><b>{lang === 'ar' ? 'الأفكار الإبداعية' : 'Creative concepts'}:</b> {c.cs.length ? c.cs.map((x) => `${x.creativeId}`).join(', ') : '—'}</div>
              <Link to={`/c/${cid}/creative`} className="text-brand underline">{t('nav.creative')} →</Link></div>); })()}
        </Modal>)}
    </div>
  );
}
