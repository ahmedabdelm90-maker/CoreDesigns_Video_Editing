import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Save, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { ListInput } from '@/components/shared/ListInput';
import { PricingSummary } from '@/features/business-intelligence/OfferingCard';
import { commitImport } from '@/features/brief-import/merge';
import { hasValue, sourceLabel, type DetectedOffer, type FieldMeta } from '@/features/brief-import/prefill';
import type { ImportRecord } from '@/features/brief-import/types';
import { validatePricing } from '@/services';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { OPTIONS } from '@/lib/options';
import { cn, b, tx } from '@/lib/utils';

const num = z.preprocess((v) => (v === '' || v == null || Number.isNaN(v) ? undefined : Number(v)), z.number().min(0).optional());
const schema = z.object({
  name: z.string().trim().min(2, 'required'), industry: z.string().trim().min(2, 'required'), overview: z.string().optional(), model: z.string().optional(),
  offerModel: z.string().optional(), offerOverview: z.string().optional(), currency: z.string().optional(), minPrice: num, avgPrice: num, maxPrice: num, pricingNotes: z.string().optional(),
  objectives: z.array(z.string()).min(1, 'required'), objective: z.string().trim().min(2, 'required'), challenges: z.string().optional(), previousPerformance: z.string().optional(),
  usp: z.string().optional(), positioning: z.string().optional(), tone: z.string().optional(), color: z.string().default('#451851'),
  audienceName: z.string().trim().min(2, 'required'), audienceDemo: z.string().optional(), pain: z.string().optional(), competitors: z.array(z.string()).default([]),
  channels: z.array(z.string()).min(1, 'required'),
  monthlyBudget: num, kpis: z.array(z.string()).default([]), contractStart: z.string().optional(), contractEnd: z.string().optional(),
  managerId: z.string().min(1, 'required'), teamIds: z.array(z.string()).default([]),
}).superRefine((v, ctx) => {
  const r = validatePricing(v.minPrice ?? null, v.avgPrice ?? null, v.maxPrice ?? null);
  if (!r.ok) for (const e of r.errors) ctx.addIssue({ code: 'custom', path: [e === 'minGtAvg' ? 'avgPrice' : e === 'avgGtMax' ? 'avgPrice' : e === 'negative' ? 'minPrice' : 'maxPrice'], message: e });
});
type V = z.infer<typeof schema>;
type K = keyof V;
const STEP_FIELDS: K[][] = [['name', 'industry', 'overview', 'model'], ['offerModel', 'offerOverview', 'currency', 'minPrice', 'avgPrice', 'maxPrice', 'pricingNotes'], ['objectives', 'objective', 'challenges', 'previousPerformance'], ['usp', 'positioning', 'tone', 'color'], ['audienceName', 'audienceDemo', 'pain', 'competitors'], ['channels'], ['monthlyBudget', 'kpis', 'contractStart', 'contractEnd'], ['managerId', 'teamIds']];

export interface WizardInit { values?: Record<string, unknown>; /** the values as extracted from the brief — a field counts as "edited manually" when it differs from this */ orig?: Record<string, unknown>; meta?: Record<string, FieldMeta>; offers?: DetectedOffer[]; imp?: ImportRecord | null; step?: number; draftId?: string }
const lines = (s?: string) => (s ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.trim().toLowerCase();

export default function ClientWizard({ init }: { init?: WizardInit }) {
  const { t, L, lang } = useT(); const ar = lang === 'ar'; const nav = useNavigate();
  const team = useData((s) => s.db.team).filter((m) => m.role !== 'client');
  const create = useData((s) => s.create); const update = useData((s) => s.update); const remove = useData((s) => s.remove); const applyDb = useData((s) => s.applyDb);
  const brief = !!init?.imp; const meta = init?.meta ?? {};
  const [step, setStep] = useState(init?.step ?? 0);
  const [offers, setOffers] = useState<DetectedOffer[]>(init?.offers ?? []);
  const draftId = useRef<string | undefined>(init?.draftId);
  const { register, control, handleSubmit, trigger, getValues, watch, setError, clearErrors, formState: { errors } } = useForm<V>({
    resolver: zodResolver(schema) as any,
    defaultValues: { objectives: [], channels: [], kpis: [], teamIds: [], competitors: [], color: '#451851', managerId: '', currency: 'EGP', ...(init?.values as Partial<V>) },
  });
  const cur = watch();
  const req = (k: K) => (errors[k] ? t('c.required') : undefined);
  const next = async () => {
    let ok = await trigger(STEP_FIELDS[step]);
    if (step === 1) { // the cross-field rule min ≤ average ≤ max (zod's object-level refine is skipped while other steps are still empty)
      clearErrors(['minPrice', 'avgPrice', 'maxPrice']); const g = getValues(); const n = (x: unknown) => (x == null || (x as unknown) === '' || Number.isNaN(Number(x)) ? null : Number(x));
      const r = validatePricing(n(g.minPrice), n(g.avgPrice), n(g.maxPrice));
      if (!r.ok) { ok = false; for (const e of r.errors) setError(e === 'minGtAvg' || e === 'avgGtMax' ? 'avgPrice' : e === 'negative' ? 'minPrice' : 'maxPrice', { type: 'validate' }); }
    }
    if (ok) setStep((s) => Math.min(7, s + 1));
  };
  const firstAud = init?.imp?.entities.find((e) => e.entityType === 'audience' && e.action !== 'skip')?.id;

  /** Per-field provenance chip (brief mode only): extracted / needs review / not available / edited by hand. */
  const Ind = ({ k }: { k: K }) => {
    if (!brief) return null; const m = meta[k]; const o0 = (init?.orig ?? init?.values ?? {})[k]; const has = hasValue(cur[k]); const edited = hasValue(o0) !== has || (has && JSON.stringify(o0) !== JSON.stringify(cur[k]) && String(o0) !== String(cur[k]));
    const note = m?.note ? (ar ? NOTE_AR : NOTE_EN)[m.note] : undefined;
    let chip: React.ReactNode;
    if (edited) chip = <Badge tone="info">{ar ? 'تم التعديل يدويًا' : 'Edited manually'}</Badge>;
    else if (!has) chip = <Badge tone="warning">{ar ? 'معلومة غير متوفرة' : 'Information not available'}</Badge>;
    else if (m) chip = m.state === 'extracted' ? <Badge tone="success">{ar ? 'مستخرج من البريف' : 'Extracted from brief'}</Badge> : <Badge tone="warning">{ar ? 'يحتاج إلى مراجعة' : 'Needs review'}</Badge>;
    else return null;
    const src = !edited && has ? sourceLabel(m?.source, ar) : '';
    return <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]" data-testid={`ind-${k}`} data-state={edited ? 'edited' : !has ? 'missing' : m?.state}>{chip}{src && <span className="text-muted" dir="auto">{ar ? 'المصدر' : 'Source'}: {src}</span>}{note && !edited && <span className="text-muted">— {note}</span>}</div>;
  };

  const draftData = () => { const v = getValues(); const { managerId: _m, ...rest } = v; void _m; return { name: v.name || (ar ? 'مسودة بدون اسم' : 'Untitled draft'), values: JSON.parse(JSON.stringify({ ...rest, managerId: v.managerId })), orig: init?.orig ?? init?.values ?? {}, meta, offers, imp: init?.imp ?? null, step, source: brief ? 'brief' : 'manual' }; };
  const saveDraft = () => {
    const d = draftData();
    if (draftId.current) update('onboardingDrafts', draftId.current, d as never); else draftId.current = create('onboardingDrafts', d as never).id;
    toast.success(ar ? 'تم حفظ المسودة — مفيش عميل اتضاف لسه' : 'Draft saved — no client has been created yet');
  };

  const onInvalid = (errs: FieldErrors<V>) => { const bad = STEP_FIELDS.findIndex((f) => f.some((k) => errs[k])); if (bad >= 0) setStep(bad); toast.error(ar ? 'في بيانات مطلوبة ناقصة أو غير صحيحة — راجع الخطوة المعروضة' : 'Some required data is missing or invalid — review the step shown'); };
  const finish = handleSubmit((v) => {
    const code = v.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'NEW';
    const c = create('clients', { name: v.name, code, industry: v.industry, status: 'onboarding', managerId: v.managerId, teamIds: v.teamIds, contractStart: v.contractStart, contractEnd: v.contractEnd, monthlyBudget: v.monthlyBudget ?? 0, objective: v.objective, progress: 0, color: v.color, brandAssets: [], scoreWeights: { relevance: 20, insight: 20, impact: 25, evidence: 15, feasibility: 10, cost: 10 } });
    create('businessProfiles', {
      clientId: c.id, overview: v.overview, model: v.model, objectives: v.objectives, usp: v.usp, positioning: v.positioning, tone: v.tone, kpis: v.kpis, links: [], swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] },
      offerModel: v.offerModel || undefined, offerOverview: v.offerOverview, currency: v.currency || undefined, minPrice: v.minPrice ?? null, maxPrice: v.maxPrice ?? null, avgPrice: v.avgPrice ?? null, pricingNotes: v.pricingNotes,
      challenges: lines(v.challenges), previousPerformance: v.previousPerformance,
    });
    create('audiences', { clientId: c.id, name: v.audienceName, demographics: v.audienceDemo, painPoints: lines(v.pain), platforms: v.channels, confidence: 'low' });
    v.channels.forEach((p) => create('socialPlans', { clientId: c.id, platform: p, role: b('Define the platform role', 'حدد دور المنصة'), frequency: 3, mix: { educational: 30, promotional: 25, socialProof: 20, behindScenes: 15, entertainment: 10 } }));
    create('plans', { clientId: c.id, level: 'annual', title: `${v.name} — 2027`, year: 2027, status: 'draft', objectives: v.objectives, kpis: v.kpis, budget: (v.monthlyBudget ?? 0) * 12 });
    const imp = init?.imp; const typed = new Set(v.competitors.map(norm));
    if (imp) { // products/services, extra segments and competitors the user accepted — created through the same audited commit as "Brief Import"
      const chosen = new Set(offers.filter((o) => o.include).map((o) => o.id));
      const entities = imp.entities.map((e) => ({ ...e, action: (e.action === 'skip' ? 'skip' : e.entityType === 'business' ? 'skip' : e.entityType === 'offer' ? (chosen.has(e.id) ? 'create' : 'skip') : e.entityType === 'audience' ? (e.id === firstAud ? 'skip' : 'create') : e.entityType === 'competitor' ? (typed.has(norm(e.renamedTo ?? e.name)) ? 'create' : 'skip') : 'create') as 'create' | 'skip' }));
      const proposals = imp.proposals.filter((p) => p.entityType !== 'business').map((p) => ({ ...p, decision: 'accepted' as const }));
      const res = commitImport(useData.getState().db, { clientId: c.id, mode: 'fill', entities, proposals, importId: imp.id, userName: imp.userName });
      applyDb(res.db);
      create('briefImports', { ...imp, clientId: c.id, status: 'committed', committedAt: new Date().toISOString(), entities, proposals, changeLog: res.log } as never);
      const detected = new Set(imp.entities.filter((e) => e.entityType === 'competitor').map((e) => norm(e.renamedTo ?? e.name)));
      v.competitors.filter((n) => !detected.has(norm(n))).forEach((n) => create('competitors', { clientId: c.id, name: n }));
    } else v.competitors.forEach((n) => create('competitors', { clientId: c.id, name: n }));
    if (draftId.current) remove('onboardingDrafts', draftId.current);
    toast.success(t('c.created')); nav(`/c/${c.id}/overview`);
  }, onInvalid);

  const labels = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => t(`w.s${i}`));
  const fld = useMemo(() => ({ ph: ar ? 'اذكر أهم فئات المنتجات والخدمات التي يقدمها البيزنس وطبيعة العروض المتاحة للعملاء.' : 'List the main product and service categories and the type of offers available to customers.', ex: ar ? 'تصنيع وبيع الركنات والانتريهات وغرف النوم الجاهزة، بالإضافة إلى خدمة تصنيع الأثاث حسب الطلب.' : 'Manufacturing and selling corner sofas, living rooms and ready bedrooms, plus made-to-order furniture.' }), [ar]);
  const pv = (k: 'minPrice' | 'avgPrice' | 'maxPrice') => { const x = cur[k]; return x == null || (x as unknown) === '' || Number.isNaN(Number(x)) ? null : Number(x); };
  const priceErr = (k: K) => (errors[k] ? (ar ? 'راجع القيمة: أقل سعر ≤ المتوسط ≤ أعلى سعر' : 'Check the value: min ≤ average ≤ max') : undefined);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('cl.wizard')} sub={`${step + 1} / 8 — ${labels[step]}`} />
      {brief && <p className="mb-3 flex items-center gap-2 rounded-card border border-info/40 bg-info/5 p-2.5 text-xs" data-testid="brief-banner"><Sparkles size={14} className="shrink-0 text-info" />{ar ? 'الإجابات دي معبّأة من البريف اللي رفعته (تحليل بقواعد ثابتة مش AI في وضع العرض). راجع كل إجابة — مفيش عميل هيتضاف إلا بعد الاعتماد النهائي.' : 'These answers were pre-filled from your uploaded brief (rule-based analysis, not AI, in demo mode). Review every answer — no client is created until final approval.'}</p>}
      <ol className="mb-5 flex gap-1 overflow-x-auto" aria-label="Steps">
        {labels.map((l, i) => (
          <li key={l} className={cn('flex min-w-[88px] flex-1 items-center gap-1.5 rounded-btn border px-2 py-1.5 text-xs', i === step ? 'border-brand bg-primary-soft/50 font-semibold' : 'border-line text-muted')} aria-current={i === step ? 'step' : undefined}>
            <button type="button" className="flex min-w-0 items-center gap-1.5" onClick={() => setStep(i)} aria-label={l}>
              <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px]', i < step ? 'bg-success text-white' : 'bg-surface2')}>{i < step ? <Check size={12} /> : i + 1}</span><span className="truncate">{l}</span></button></li>))}
      </ol>
      <Card><CardBody className="space-y-4">
        {step === 0 && <>
          <Field label={t('c.name')} required error={req('name')} htmlFor="w-name"><Input id="w-name" {...register('name')} /><Ind k="name" /></Field>
          <Field label={L({ en: 'Industry', ar: 'المجال' })} required error={req('industry')} htmlFor="w-ind"><Input id="w-ind" {...register('industry')} /><Ind k="industry" /></Field>
          <Field label={L({ en: 'Business overview', ar: 'نبذة عن البيزنس' })}><Textarea {...register('overview')} /><Ind k="overview" /></Field>
          <Field label={L({ en: 'Business model', ar: 'نموذج العمل' })}><Input {...register('model')} /><Ind k="model" /></Field></>}
        {step === 1 && <>
          <Field label={ar ? 'ماذا يقدم البيزنس؟' : 'What does the business offer?'} htmlFor="w-offer"><Select id="w-offer" {...register('offerModel')}><option value="">—</option>{OPTIONS.offerType.map((o) => <option key={o.value} value={o.value}>{tx(o.label, lang)}</option>)}</Select><Ind k="offerModel" /></Field>
          <Field label={ar ? 'نبذة عامة عن المنتجات والخدمات' : 'General overview of products & services'} hint={<><b>{ar ? 'ما المنتجات والخدمات التي يقدمها البيزنس بشكل عام؟' : 'What products and services does the business offer in general?'}</b><br />{ar ? 'مثال: ' : 'Example: '}{fld.ex}</>} htmlFor="w-ov"><Textarea id="w-ov" rows={3} placeholder={fld.ph} {...register('offerOverview')} /><Ind k="offerOverview" /></Field>
          <Field label={ar ? 'العملة المستخدمة في التسعير' : 'Pricing currency'} htmlFor="w-cur"><Select id="w-cur" {...register('currency')}>{OPTIONS.currency.map((o) => <option key={o.value} value={o.value}>{tx(o.label, lang)}</option>)}</Select><Ind k="currency" /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={ar ? 'أقل سعر منتج أو خدمة' : 'Lowest price'} error={priceErr('minPrice')}><Input type="number" min={0} step="any" {...register('minPrice')} /><Ind k="minPrice" /></Field>
            <Field label={ar ? 'متوسط أسعار المنتجات والخدمات' : 'Average price'} hint={ar ? 'مش متوسط الأقل والأعلى — سيبه فاضي لو مش معروف.' : 'Not the mean of min and max — leave empty if unknown.'} error={priceErr('avgPrice')}><Input type="number" min={0} step="any" {...register('avgPrice')} /><Ind k="avgPrice" /></Field>
            <Field label={ar ? 'أعلى سعر منتج أو خدمة' : 'Highest price'} error={priceErr('maxPrice')}><Input type="number" min={0} step="any" {...register('maxPrice')} /><Ind k="maxPrice" /></Field></div>
          <PricingSummary min={pv('minPrice')} avg={pv('avgPrice')} max={pv('maxPrice')} currency={cur.currency} />
          <Field label={ar ? 'ملاحظات إضافية حول التسعير (اختياري)' : 'Additional pricing notes (optional)'}><Textarea rows={2} {...register('pricingNotes')} /><Ind k="pricingNotes" /></Field>
          {offers.length > 0 && <div className="rounded-card border border-line p-3" data-testid="detected-offers">
            <div className="mb-1 text-[13px] font-medium">{ar ? 'منتجات وخدمات اتكشفت في البريف' : 'Products & services detected in the brief'}</div>
            <p className="mb-2 text-xs text-muted">{ar ? 'هتتضاف كسجلات مستقلة في محفظة المنتجات والخدمات بعد الاعتماد. شيل العلامة عن أي واحد مش عايزه.' : 'They are added as independent records in the Products & Services portfolio on approval. Untick any you do not want.'}</p>
            <ul className="space-y-1">{offers.map((o) => <li key={o.id}><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={o.include} onChange={(e) => setOffers((xs) => xs.map((x) => (x.id === o.id ? { ...x, include: e.target.checked } : x)))} /><span dir="auto">{o.name}</span><Badge tone="neutral">{o.kind === 'service' ? (ar ? 'خدمة' : 'Service') : o.kind === 'package' ? (ar ? 'باقة' : 'Package') : (ar ? 'منتج' : 'Product')}</Badge></label></li>)}</ul></div>}</>}
        {step === 2 && <>
          <Field label={L({ en: 'Business objectives (one per line)', ar: 'أهداف البيزنس (واحد في كل سطر)' })} required error={req('objectives')}><Controller control={control} name="objectives" render={({ field }) => <ListInput value={field.value} onChange={field.onChange} />} /><Ind k="objectives" /></Field>
          <Field label={t('cl.objective')} required error={req('objective')} htmlFor="w-obj"><Input id="w-obj" {...register('objective')} /><Ind k="objective" /></Field>
          <Field label={ar ? 'التحديات الحالية (واحد في كل سطر)' : 'Current challenges (one per line)'}><Textarea rows={3} {...register('challenges')} /><Ind k="challenges" /></Field>
          <Field label={ar ? 'الأداء التسويقي السابق' : 'Previous marketing performance'}><Textarea rows={2} {...register('previousPerformance')} /><Ind k="previousPerformance" /></Field></>}
        {step === 3 && <>
          <Field label="USP"><Textarea {...register('usp')} /><Ind k="usp" /></Field>
          <Field label={ar ? 'التموضع' : 'Brand positioning'}><Textarea rows={2} {...register('positioning')} /><Ind k="positioning" /></Field>
          <Field label={L({ en: 'Tone of voice', ar: 'نبرة الصوت' })}><Input {...register('tone')} /><Ind k="tone" /></Field>
          <Field label={L({ en: 'Brand color', ar: 'لون البراند' })}><Input type="color" className="h-10 w-20 p-1" {...register('color')} /></Field></>}
        {step === 4 && <>
          <Field label={L({ en: 'Primary audience segment', ar: 'شريحة الجمهور الأساسية' })} required error={req('audienceName')} htmlFor="w-aud"><Input id="w-aud" {...register('audienceName')} /><Ind k="audienceName" /></Field>
          <Field label={L({ en: 'Demographics', ar: 'الديموغرافيا' })}><Input {...register('audienceDemo')} /><Ind k="audienceDemo" /></Field>
          <Field label={L({ en: 'Main pain point', ar: 'نقطة الألم الرئيسية' })}><Textarea {...register('pain')} /><Ind k="pain" /></Field>
          <Field label={ar ? 'المنافسين (واحد في كل سطر)' : 'Competitors (one per line)'}><Controller control={control} name="competitors" render={({ field }) => <ListInput value={field.value} onChange={field.onChange} />} /><Ind k="competitors" /></Field></>}
        {step === 5 && <Field label={L({ en: 'Marketing channels', ar: 'قنوات التسويق' })} required error={req('channels')}>
          <Controller control={control} name="channels" render={({ field }) => <div className="flex flex-wrap gap-2">{OPTIONS.platform.map((o) => { const on = field.value.includes(o.value); return <button type="button" key={o.value} aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter((x) => x !== o.value) : [...field.value, o.value])} className={cn('rounded-btn border px-3 py-1.5 text-sm', on ? 'border-brand bg-primary-soft/60 text-primary dark:text-brand' : 'border-line text-muted')}>{L(o.label)}</button>; })}</div>} /><Ind k="channels" /></Field>}
        {step === 6 && <>
          <Field label={t('cl.budget')} error={errors.monthlyBudget ? t('c.invalidNumber') : undefined}><Input type="number" min={0} {...register('monthlyBudget')} /><Ind k="monthlyBudget" /></Field>
          <Field label={L({ en: 'Target KPIs (one per line)', ar: 'مؤشرات الأداء المستهدفة (واحد في كل سطر)' })}><Controller control={control} name="kpis" render={({ field }) => <ListInput value={field.value} onChange={field.onChange} />} /><Ind k="kpis" /></Field>
          <div className="grid gap-3 sm:grid-cols-2"><Field label={L({ en: 'Contract start', ar: 'بداية العقد' })}><Input type="date" {...register('contractStart')} /></Field><Field label={L({ en: 'Contract end', ar: 'نهاية العقد' })}><Input type="date" {...register('contractEnd')} /></Field></div></>}
        {step === 7 && <>
          <Field label={t('cl.manager')} required error={req('managerId')} htmlFor="w-mgr"><Select id="w-mgr" {...register('managerId')}><option value="">—</option>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
          <Field label={L({ en: 'Team members', ar: 'أعضاء الفريق' })}><Controller control={control} name="teamIds" render={({ field }) => <div className="flex flex-wrap gap-2">{team.map((m) => { const on = field.value.includes(m.id); return <button type="button" key={m.id} aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter((x) => x !== m.id) : [...field.value, m.id])} className={cn('rounded-btn border px-2.5 py-1 text-xs', on ? 'border-brand bg-primary-soft/60' : 'border-line text-muted')}>{m.name}</button>; })}</div>} /></Field></>}
      </CardBody></Card>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <Button variant="outline" onClick={() => (step === 0 ? nav('/clients') : setStep(step - 1))}>{step === 0 ? t('c.cancel') : t('c.back')}</Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={saveDraft} data-testid="save-draft"><Save size={14} />{ar ? 'حفظ كمسودة' : 'Save as draft'}</Button>
          {step < 7 ? <Button onClick={next} data-testid="wiz-next">{t('c.next')}</Button> : <Button onClick={finish} data-testid="wiz-finish">{brief ? (ar ? 'اعتماد البريف وإضافة العميل' : 'Approve brief & add client') : t('c.finish')}</Button>}
        </div>
      </div>
    </div>
  );
}

const NOTE_AR: Record<string, string> = { segment: 'اسم الشريحة من عنوان في المستند — راجعه', unmatchedChannels: 'القنوات المذكورة مش من القنوات المتاحة — اختارها يدويًا', unknownOffer: 'النص مش واحد من (منتجات / خدمات / منتجات وخدمات)', competitors: 'أسماء منافسين اتكشفت في المستند', fragment: 'جزء من جملة حرة — راجع الصياغة', stated: 'مذكور صراحة', bizPrice: 'نطاق أسعار عام — راجعه' };
const NOTE_EN: Record<string, string> = { segment: 'Segment name taken from a heading — please check', unmatchedChannels: 'Channels mentioned are not in the list — pick them manually', unknownOffer: 'Text is not one of products / services / both', competitors: 'Competitor names detected in the document', fragment: 'Fragment of a free sentence — check the wording', stated: 'Stated explicitly', bizPrice: 'General price range — please check' };
