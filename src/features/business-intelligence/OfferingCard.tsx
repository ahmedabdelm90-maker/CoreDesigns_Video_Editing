import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, Package, Pencil, Wand2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/dialog';
import { Rich } from '@/components/shared/Rich';
import { getEntity } from '@/lib/entities';
import { OPTIONS, optLabel } from '@/lib/options';
import { fmtCur } from '@/lib/currency';
import { cn, tx } from '@/lib/utils';
import { catalogPricing } from '@/services/catalog';
import { avgPosition, legacyItems, portfolioPricing, validatePricing } from '@/services';
import { useT, useCan } from '@/hooks';
import { useData } from '@/stores/dataStore';
import type { Rec } from '@/types';

const ERR = {
  minGtMax: ['Minimum price cannot be higher than maximum price.', 'أقل سعر لا يمكن أن يكون أعلى من أعلى سعر.'],
  minGtAvg: ['Average price cannot be lower than minimum price.', 'المتوسط لا يمكن أن يكون أقل من أقل سعر.'],
  avgGtMax: ['Average price cannot be higher than maximum price.', 'المتوسط لا يمكن أن يكون أعلى من أعلى سعر.'],
  negative: ['Prices cannot be negative.', 'الأسعار لا يمكن أن تكون سالبة.'],
} as const;

/** Compact pricing summary: min / average / max, currency and a range indicator that places the average between min and max. */
export function PricingSummary({ min, avg, max, currency }: { min?: number | null; avg?: number | null; max?: number | null; currency?: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const check = validatePricing(min, avg, max); const pos = avgPosition(min, avg, max);
  const cell = (label: string, v?: number | null, tone = '') => (<div className="min-w-0"><div className="text-[11px] text-muted">{label}</div><div className={cn('num truncate text-sm font-semibold', v == null && 'font-normal text-muted', tone)} data-testid={`price-${label}`}>{fmtCur(v, currency, lang)}</div></div>);
  return (
    <div className="rounded-card border border-line p-3" data-testid="pricing-summary">
      <div className="mb-2 flex items-center justify-between"><span className="text-xs font-medium">{ar ? 'ملخص التسعير' : 'Pricing summary'}</span><Badge tone="neutral">{currency ? optLabel('currency', currency, lang) : ar ? 'العملة غير محددة' : 'Currency not set'}</Badge></div>
      <div className="grid grid-cols-3 gap-2">{cell(ar ? 'أقل سعر' : 'Minimum', min)}{cell(ar ? 'المتوسط' : 'Average', avg, 'text-brand')}{cell(ar ? 'أعلى سعر' : 'Maximum', max)}</div>
      <div className="relative mt-3 h-2 rounded-full bg-surface2" dir="ltr" role="img" aria-label={ar ? 'موضع المتوسط بين الأقل والأعلى' : 'Average position between minimum and maximum'}>
        <div className="absolute inset-y-0 start-0 rounded-full bg-primary-soft" style={{ width: min != null && max != null ? '100%' : '0%' }} />
        {pos != null && <div className="absolute top-1/2 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded bg-brand" style={{ left: `${pos}%` }} data-testid="avg-marker" />}
      </div>
      {min != null && max != null && avg == null && <p className="mt-2 text-xs text-muted">{ar ? 'المتوسط غير محدد — محتاج إدخال منك.' : 'Average not specified — needs your input.'}</p>}
      {!check.ok && <p className="mt-2 flex gap-1 text-xs text-danger" role="alert"><AlertTriangle size={13} className="mt-0.5 shrink-0" />{check.errors.map((e) => ERR[e][ar ? 1 : 0]).join(' ')}</p>}
    </div>
  );
}

const toNum = (s: string): number | null => { const t = s.trim().replace(/[,٬\s]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))); if (t === '') return null; const n = Number(t); return Number.isFinite(n) ? n : NaN; };

function OfferingEditor({ profile, offers, onClose }: { profile: Rec; offers: Rec[]; onClose: () => void }) {
  const { lang } = useT(); const ar = lang === 'ar'; const update = useData((s) => s.update);
  const [v, setV] = useState({ offerModel: profile.offerModel ?? '', offerOverview: tx(profile.offerOverview, lang) === '' ? '' : tx(profile.offerOverview, lang), currency: profile.currency ?? 'EGP', minPrice: profile.minPrice ?? '', maxPrice: profile.maxPrice ?? '', avgPrice: profile.avgPrice ?? '', pricingNotes: tx(profile.pricingNotes, lang) });
  const sg = useMemo(() => portfolioPricing(offers, v.currency), [offers, v.currency]);
  const cp = useMemo(() => (offers.some((o) => o.imported === 'yes') ? catalogPricing(offers, v.currency) : null), [offers, v.currency]);
  const n = { min: toNum(String(v.minPrice)), max: toNum(String(v.maxPrice)), avg: toNum(String(v.avgPrice)) };
  const invalidNum = [n.min, n.max, n.avg].some((x) => x !== null && Number.isNaN(x));
  const check = validatePricing(Number.isNaN(n.min as number) ? null : n.min, Number.isNaN(n.avg as number) ? null : n.avg, Number.isNaN(n.max as number) ? null : n.max);
  const set = (k: string, x: string | number) => setV((s) => ({ ...s, [k]: x }));
  const save = () => {
    if (invalidNum || !check.ok) return;
    const patch: Record<string, unknown> = {}; // only changed fields are written, so untouched bilingual text is never flattened
    const cmp = (k: keyof typeof v, cur: unknown, next: unknown) => { if ((cur ?? '') !== (next ?? '')) patch[k] = next; };
    cmp('offerModel', profile.offerModel, v.offerModel || undefined);
    if (v.offerOverview !== tx(profile.offerOverview, lang)) patch.offerOverview = v.offerOverview;
    cmp('currency', profile.currency, v.currency || undefined);
    cmp('minPrice', profile.minPrice, n.min); cmp('maxPrice', profile.maxPrice, n.max); cmp('avgPrice', profile.avgPrice, n.avg);
    if (v.pricingNotes !== tx(profile.pricingNotes, lang)) patch.pricingNotes = v.pricingNotes;
    if (Object.keys(patch).length) update('businessProfiles', profile.id, patch);
    toast.success(ar ? 'تم حفظ العرض' : 'Offering saved'); onClose();
  };
  const legacyType = v.offerModel && !OPTIONS.offerType.some((o) => o.value === v.offerModel);
  const fld = getEntity('businessProfiles').fields.find((f) => f.key === 'offerOverview')!;
  const sugg = sg.min != null || sg.max != null;
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} wide title={ar ? 'تعديل العرض' : 'Edit business offering'}
      footer={<><Button variant="outline" onClick={onClose}>{ar ? 'إلغاء' : 'Cancel'}</Button><Button onClick={save} disabled={invalidNum || !check.ok} data-testid="offering-save">{ar ? 'حفظ' : 'Save'}</Button></>}>
      <div className="space-y-4">
        <Field label={ar ? 'ماذا يقدم البيزنس؟' : 'What does the business offer?'} htmlFor="of-type">
          <Select id="of-type" value={v.offerModel} onChange={(e) => set('offerModel', e.target.value)}><option value="">—</option>
            {legacyType && <option value={v.offerModel}>{optLabel('offerModel', v.offerModel, lang)}</option>}{OPTIONS.offerType.map((o) => <option key={o.value} value={o.value}>{tx(o.label, lang)}</option>)}</Select></Field>
        <Field label={ar ? 'نبذة عامة عن المنتجات والخدمات' : 'General overview of products & services'} hint={<><span className="font-medium">{ar ? 'ما المنتجات والخدمات التي يقدمها البيزنس بشكل عام؟' : 'What products and services does the business offer in general?'}</span><br />{tx(fld.help, lang)}</>} htmlFor="of-ov">
          <Textarea id="of-ov" rows={3} value={v.offerOverview} onChange={(e) => set('offerOverview', e.target.value)} placeholder={tx(fld.placeholder, lang)} /></Field>
        <Field label={ar ? 'العملة المستخدمة في التسعير' : 'Pricing currency'} htmlFor="of-cur"><Select id="of-cur" value={v.currency} onChange={(e) => set('currency', e.target.value)}>{OPTIONS.currency.map((o) => <option key={o.value} value={o.value}>{tx(o.label, lang)}</option>)}</Select></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={ar ? 'أقل سعر منتج أو خدمة' : 'Lowest price'} hint={ar ? 'ما أقل سعر لمنتج أو خدمة يقدمها البيزنس؟' : 'What is the lowest price of a product or service?'} htmlFor="of-min"><Input id="of-min" inputMode="decimal" value={v.minPrice} onChange={(e) => set('minPrice', e.target.value)} /></Field>
          <Field label={ar ? 'متوسط أسعار المنتجات والخدمات' : 'Average price'} hint={ar ? 'ما متوسط السعر التقريبي للمنتجات أو الخدمات؟ (مش متوسط الأقل والأعلى، ومش AOV)' : 'Approximate typical price (not the mean of min and max, not AOV).'} htmlFor="of-avg"><Input id="of-avg" inputMode="decimal" value={v.avgPrice} onChange={(e) => set('avgPrice', e.target.value)} /></Field>
          <Field label={ar ? 'أعلى سعر منتج أو خدمة' : 'Highest price'} hint={ar ? 'ما أعلى سعر لمنتج أو خدمة يقدمها البيزنس؟' : 'What is the highest price of a product or service?'} htmlFor="of-max"><Input id="of-max" inputMode="decimal" value={v.maxPrice} onChange={(e) => set('maxPrice', e.target.value)} /></Field>
        </div>
        {invalidNum && <p className="text-xs text-danger" role="alert">{ar ? 'أدخل أرقام صحيحة فقط.' : 'Enter valid numbers only.'}</p>}
        <PricingSummary min={Number.isNaN(n.min as number) ? null : n.min} avg={Number.isNaN(n.avg as number) ? null : n.avg} max={Number.isNaN(n.max as number) ? null : n.max} currency={v.currency} />
        <div className="rounded-card border border-dashed border-line p-3 text-xs" data-testid="portfolio-suggestion">
          <div className="mb-1 flex items-center gap-1.5 font-medium"><Wand2 size={13} />{ar ? 'اقتراح من محفظة المنتجات والخدمات' : 'Suggestion from the Products & Services portfolio'}</div>
          {!sugg ? <p className="text-muted">{ar ? 'مفيش أسعار قابلة للمقارنة في المحفظة (سعر ثابت أو نطاق بنفس العملة).' : 'No comparable prices in the portfolio (fixed prices or ranges in this currency).'}</p> : (
            <div className="space-y-1.5"><div className="flex flex-wrap gap-3"><span>{ar ? 'الأقل' : 'Min'}: <b className="num">{fmtCur(sg.min, v.currency, lang)}</b></span><span>{ar ? 'الأعلى' : 'Max'}: <b className="num">{fmtCur(sg.max, v.currency, lang)}</b></span><span>{ar ? 'المتوسط' : 'Avg'}: <b className="num">{sg.avg != null ? fmtCur(sg.avg, v.currency, lang) : (ar ? 'غير محدد' : 'Not specified')}</b></span></div>
              {sg.avg == null && <p className="text-muted">{ar ? 'المتوسط محتاج ٣ أسعار ثابتة قابلة للمقارنة على الأقل — مش بنحسبه من الأقل والأعلى.' : 'An average needs at least 3 comparable fixed prices — it is never taken from min and max.'}</p>}
              {sg.excluded > 0 && <p className="text-muted">{sg.excluded} {ar ? 'عرض مستبعد (اشتراك / عرض سعر / عملة مختلفة / مؤرشف).' : 'offers excluded (subscription / quotation / other currency / archived).'}</p>}
              <Button size="sm" variant="outline" data-testid="apply-suggestion" onClick={() => setV((s) => ({ ...s, minPrice: sg.min ?? s.minPrice, maxPrice: sg.max ?? s.maxPrice, avgPrice: sg.avg ?? s.avgPrice }))}>{ar ? 'تطبيق الاقتراح على الحقول' : 'Apply suggestion to the fields'}</Button></div>)}
          <p className="mt-1 text-muted">{ar ? 'مبيتطبقش تلقائياً — القيم المعتمدة عندك بتفضل زي ما هي إلا لو طلبت.' : 'Never applied automatically — your approved values stay unless you apply them.'}</p>
        </div>
        {cp && cp.priced > 0 && (
          <div className="rounded-card border border-dashed border-brand/50 p-3 text-xs" data-testid="catalog-suggestion">
            <div className="mb-1 flex items-center gap-1.5 font-medium"><Wand2 size={13} />{ar ? 'اقتراح من كتالوج المنتجات المستورد' : 'Proposal from the imported product catalog'}</div>
            <div className="flex flex-wrap gap-3"><span>{ar ? 'الأقل' : 'Min'}: <b className="num">{fmtCur(cp.min, v.currency, lang)}</b></span><span>{ar ? 'الأعلى' : 'Max'}: <b className="num">{fmtCur(cp.max, v.currency, lang)}</b></span><span>{ar ? 'المتوسط' : 'Avg'}: <b className="num">{cp.avg != null ? fmtCur(cp.avg, v.currency, lang) : (ar ? 'غير محدد' : 'Not specified')}</b></span><span>{ar ? 'الوسيط' : 'Median'}: <b className="num">{cp.median != null ? fmtCur(cp.median, v.currency, lang) : (ar ? 'غير محدد' : 'Not specified')}</b></span><span>{ar ? 'منتجات نشطة' : 'Active products'}: <b className="num">{cp.activeProducts}</b></span><span>{ar ? 'تصنيفات' : 'Categories'}: <b className="num">{cp.categories}</b></span></div>
            <p className="mt-1 text-muted">{ar ? `محسوب من سعر بيع ${cp.priced} منتج (المنتج الأساسي بأرخص خيار، بدون عدّ الخيارات مرتين) بعملة ${v.currency}. ${cp.excluded} مستبعد (بدون سعر / عملة مختلفة / اشتراك).` : `Based on the selling price of ${cp.priced} products (parent product = cheapest variant, variants not double-counted) in ${v.currency}. ${cp.excluded} excluded (no price / other currency / subscription).`}</p>
            <Button size="sm" variant="outline" className="mt-1.5" data-testid="apply-catalog-suggestion" onClick={() => setV((x) => ({ ...x, minPrice: cp.min ?? x.minPrice, maxPrice: cp.max ?? x.maxPrice, avgPrice: cp.avg ?? x.avgPrice }))}>{ar ? 'تطبيق الاقتراح على الحقول' : 'Apply proposal to the fields'}</Button>
            <p className="mt-1 text-muted">{ar ? 'مبيتطبقش تلقائياً — لازم تضغط حفظ.' : 'Never applied automatically — you still need to save.'}</p>
          </div>)}
        <Field label={ar ? 'ملاحظات إضافية حول التسعير (اختياري)' : 'Additional pricing notes (optional)'} hint={ar ? 'عروض أسعار مخصصة، اشتراكات، اختلاف الأسعار، تقسيط، باقات، تسعير موسمي.' : 'Custom quotations, subscriptions, price variations, installments, packages, seasonal pricing.'} htmlFor="of-notes"><Textarea id="of-notes" rows={2} value={v.pricingNotes} onChange={(e) => set('pricingNotes', e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

/** The "العرض" section of the Business Brief: a high-level overview + pricing positioning. Details live in the Products & Services portfolio. */
export function OfferingCard({ cid, profile, offers }: { cid: string; profile: Rec; offers: Rec[] }) {
  const { t, lang, L } = useT(); const ar = lang === 'ar'; const { can } = useCan(); const [edit, setEdit] = useState(false);
  const live = offers.filter((o) => o.archived !== 'yes'); const legacy = legacyItems(profile, offers).length;
  const sg = useMemo(() => portfolioPricing(live, profile.currency), [live, profile.currency]);
  const differs = sg.min != null && (sg.min !== profile.minPrice || sg.max !== profile.maxPrice);
  return (
    <Card id="bi-Offer" data-testid="offering-card">
      <CardHeader title={ar ? 'العرض' : 'Offering'} action={can('business', 'edit') && <Button variant="ghost" size="sm" onClick={() => setEdit(true)} data-testid="edit-offering"><Pencil size={13} />{t('c.edit')}</Button>} />
      <CardBody className="space-y-4">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="mb-1 text-xs font-medium text-muted">{ar ? 'ماذا يقدم البيزنس؟' : 'What does the business offer?'}</dt><dd>{profile.offerModel ? <Badge tone="brand">{optLabel('offerModel', profile.offerModel, lang)}</Badge> : <span className="text-muted">{ar ? 'غير محدد' : 'Not specified'}</span>}</dd></div>
          <div><dt className="mb-1 text-xs font-medium text-muted">{ar ? 'العملة المستخدمة في التسعير' : 'Pricing currency'}</dt><dd>{profile.currency ? optLabel('currency', profile.currency, lang) : <span className="text-muted">{ar ? 'غير محدد' : 'Not specified'}</span>}</dd></div>
          <div className="sm:col-span-2"><dt className="mb-1 text-xs font-medium text-muted">{ar ? 'نبذة عامة عن المنتجات والخدمات' : 'General overview of products & services'}</dt><dd>{profile.offerOverview ? <Rich text={L(profile.offerOverview)} /> : <span className="text-muted">{ar ? 'غير محدد' : 'Not specified'}</span>}</dd></div>
        </dl>
        <PricingSummary min={profile.minPrice} avg={profile.avgPrice} max={profile.maxPrice} currency={profile.currency} />
        {profile.pricingNotes && <div><div className="mb-1 text-xs font-medium text-muted">{ar ? 'ملاحظات إضافية حول التسعير' : 'Additional pricing notes'}</div><Rich text={L(profile.pricingNotes)} /></div>}
        {differs && can('business', 'edit') && <p className="text-xs text-info">{ar ? 'المحفظة فيها نطاق أسعار مختلف عن المسجّل — افتح "تعديل" لمراجعة الاقتراح.' : 'The portfolio suggests a different price range — open Edit to review the suggestion.'}</p>}
        <div className="space-y-1 border-t border-line pt-3 text-sm">
          <p className="flex flex-wrap items-center gap-2"><Package size={15} className="text-brand" /><b className="num">{live.length}</b> {t('of.bi.count')}<Link to={`/c/${cid}/offers`} className="text-xs text-brand hover:underline">{t('of.bi.go')} →</Link></p>
          <p className="text-xs text-muted">{ar ? 'تفاصيل كل منتج أو خدمة (السعر، التكلفة، الجمهور…) في محفظة المنتجات والخدمات.' : 'Per-product details (price, cost, audience…) live in the Products & Services portfolio.'}</p>
          {legacy > 0 && <p className="text-xs text-warning">⚠ {legacy} {t('of.bi.legacy')}</p>}
        </div>
      </CardBody>
      {edit && <OfferingEditor profile={profile} offers={live} onClose={() => setEdit(false)} />}
    </Card>
  );
}
