import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EntityForm } from '@/components/forms/EntityForm';
import { Rich } from '@/components/shared/Rich';
import { getEntity } from '@/lib/entities';
import { OPTIONS } from '@/lib/options';
import { useT, useClientId, useCollection, useCan } from '@/hooks';
import { cn, tx } from '@/lib/utils';
import { useData } from '@/stores/dataStore';
import { legacyItems } from '@/services';
import { Package } from 'lucide-react';
import { Briefcase, Sparkles } from 'lucide-react';

const SECTIONS: { id: string; en: string; ar: string }[] = [
  { id: 'Overview', en: 'Overview', ar: 'نظرة عامة' }, { id: 'Offer', en: 'Offer', ar: 'العرض' }, { id: 'Objectives & economics', en: 'Objectives & economics', ar: 'الأهداف والاقتصاديات' },
  { id: 'Brand', en: 'Brand', ar: 'البراند' }, { id: 'SWOT', en: 'SWOT', ar: 'SWOT' }, { id: 'Market context', en: 'Market context', ar: 'سياق السوق' }, { id: 'Notes & documents', en: 'Notes & documents', ar: 'ملاحظات ومستندات' },
];

export default function BusinessPage() {
  const { t, L, lang } = useT(); const cid = useClientId()!; const { can } = useCan();
  const cfg = getEntity('businessProfiles');
  const profile = useCollection('businessProfiles', cid)[0];
  const competitors = useCollection('competitors', cid);
  const offers = useData((st) => st.db.offers).filter((o) => o.clientId === cid);
  const create = useData((s) => s.create);
  const [edit, setEdit] = useState<string | null>(null);
  const [active, setActive] = useState('Overview');

  const bySection = useMemo(() => SECTIONS.map((s) => ({ ...s, fields: cfg.fields.filter((f) => f.section && tx(f.section, 'en') === s.id) })), [cfg]);
  if (!profile) return <Card><CardBody><Button onClick={() => create('businessProfiles', { clientId: cid, swot: {} })}>{t('c.new')}</Button></CardBody></Card>;
  const editing = bySection.find((s) => s.id === edit);
  const hide = editing ? cfg.fields.filter((f) => !editing.fields.includes(f)).map((f) => f.key) : [];

  const render = (f: (typeof cfg.fields)[number]) => {
    const v = profile[f.key];
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return <span className="text-muted">—</span>;
    if (f.key === 'links') return <ul className="space-y-1">{(v as any[]).map((x, i) => { const [title, url] = tx(x, lang).split('|'); return <li key={i}><a className="text-info underline" href={url} target="_blank" rel="noreferrer">{title}</a></li>; })}</ul>;
    if (f.type === 'list') return <ul className="list-disc space-y-1 ps-5 text-sm">{(v as any[]).map((x, i) => <li key={i}>{tx(x, lang)}</li>)}</ul>;
    return <Rich text={tx(v, lang)} />;
  };

  return (
    <div>
      <PageHeader icon={<Briefcase size={20} />} title={t('nav.business')} sub={lang === 'ar' ? 'مصدر السياق الاستراتيجي المركزي للعميل' : 'The central source of strategic context for this client'} />
      {can('business', 'edit') && (
        <Card className="mb-5 border-brand/40" data-testid="brief-method"><CardBody className="flex flex-wrap items-center gap-3">
          <Sparkles size={18} className="text-brand" /><div className="min-w-0 flex-1"><div className="text-sm font-semibold">{t('bi.method.title')}</div><div className="text-xs text-muted">{t('bi.sub')}</div></div>
          <Badge tone="neutral">{t('bi.method.manual')} ✓</Badge>
          <Link to={`/c/${cid}/business/import?mode=ai`}><Button size="sm"><Sparkles size={14} />{profile.overview || profile.model ? t('bi.method.more') : t('bi.method.ai')}</Button></Link>
          <Link to={`/c/${cid}/business/import?view=history`} className="text-xs text-brand hover:underline">{t('bi.method.history')}</Link>
        </CardBody></Card>)}
      <div className="grid gap-5 lg:grid-cols-[200px_1fr]">
        <nav className="no-print lg:sticky lg:top-20 lg:self-start" aria-label={t('c.sections')}>
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">{[...bySection, { id: 'Competitors', en: 'Competitor analysis', ar: 'تحليل المنافسين', fields: [] }].map((s) => (
            <li key={s.id}><a href={`#bi-${s.id}`} onClick={() => setActive(s.id)} className={cn('block whitespace-nowrap rounded-btn px-3 py-1.5 text-[13px]', active === s.id ? 'bg-primary-soft/60 font-semibold text-primary dark:text-brand' : 'text-muted hover:bg-surface2')}>{lang === 'ar' ? s.ar : s.en}</a></li>))}</ul>
        </nav>
        <div className="space-y-4">
          {bySection.map((s) => s.id === 'Offer' ? (
            <Card key={s.id} id={`bi-${s.id}`}>
              <CardHeader title={t('of.bi.card')} action={<Link to={`/c/${cid}/offers`} className="text-xs text-brand hover:underline">{t('of.bi.go')} →</Link>} />
              <CardBody className="space-y-2 text-sm">
                <p className="flex flex-wrap items-center gap-2"><Package size={15} className="text-brand" /><b className="num">{offers.filter((o) => o.archived !== 'yes').length}</b> {t('of.bi.count')}{profile.offerModel && <Badge tone="brand">{L(OPTIONS.offerModel.find((x) => x.value === profile.offerModel)?.label)}</Badge>}</p>
                <ul className="list-disc ps-5 text-muted">{offers.filter((o) => o.archived !== 'yes').slice(0, 6).map((o) => <li key={o.id}><Link className="hover:text-brand" to={`/c/${cid}/offers/${o.id}`}>{L(o.name)}</Link></li>)}</ul>
                {legacyItems(profile, offers).length > 0 && <p className="text-xs text-warning">⚠ {legacyItems(profile, offers).length} {t('of.bi.legacy')}</p>}
              </CardBody>
            </Card>
          ) : (
            <Card key={s.id} id={`bi-${s.id}`}>
              <CardHeader title={lang === 'ar' ? s.ar : s.en} action={can('business', 'edit') && <Button variant="ghost" size="sm" onClick={() => setEdit(s.id)}><Pencil size={13} />{t('c.edit')}</Button>} />
              <CardBody>
                <dl className={cn('grid gap-4', s.id === 'SWOT' ? 'sm:grid-cols-2' : 'sm:grid-cols-2')}>
                  {s.fields.map((f) => <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}><dt className="mb-1 text-xs font-medium text-muted">{L(f.label)}</dt><dd>{render(f)}</dd></div>)}
                </dl>
              </CardBody>
            </Card>
          ) )}
          <Card id="bi-Competitors">
            <CardHeader title={lang === 'ar' ? 'تحليل المنافسين' : 'Competitor analysis'} action={<Link to={`/c/${cid}/competitors`} className="text-xs text-brand hover:underline">{t('c.openWorkspace')}</Link>} />
            <CardBody><ul className="divide-y divide-line">{competitors.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2 py-2 text-sm"><b>{c.name}</b><span className="flex-1 text-muted">{tx(c.positioning, lang)}</span><Badge tone={c.threat === 'high' ? 'danger' : c.threat === 'medium' ? 'warning' : 'neutral'}>{c.threat}</Badge></li>)}</ul></CardBody>
          </Card>
        </div>
      </div>
      {edit && <EntityForm col="businessProfiles" open record={profile} hideKeys={hide} title={`${t('c.edit')} — ${lang === 'ar' ? editing?.ar : editing?.en}`} clientId={cid} onOpenChange={(o) => !o && setEdit(null)} onSaved={() => toast.success(t('c.saved'))} />}
    </div>
  );
}
