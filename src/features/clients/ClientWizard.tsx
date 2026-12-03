import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { ListInput } from '@/components/shared/ListInput';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { OPTIONS } from '@/lib/options';
import { cn, b } from '@/lib/utils';

const num = z.preprocess((v) => (v === '' || v == null || Number.isNaN(v) ? undefined : Number(v)), z.number().min(0).optional());
const schema = z.object({
  name: z.string().trim().min(2, 'required'), industry: z.string().trim().min(2, 'required'), overview: z.string().optional(), model: z.string().optional(),
  products: z.array(z.string()).default([]), pricing: z.string().optional(),
  objectives: z.array(z.string()).min(1, 'required'), objective: z.string().trim().min(2, 'required'),
  usp: z.string().optional(), tone: z.string().optional(), color: z.string().default('#451851'),
  audienceName: z.string().trim().min(2, 'required'), audienceDemo: z.string().optional(), pain: z.string().optional(),
  channels: z.array(z.string()).min(1, 'required'),
  monthlyBudget: num, kpis: z.array(z.string()).default([]), contractStart: z.string().optional(), contractEnd: z.string().optional(),
  managerId: z.string().min(1, 'required'), teamIds: z.array(z.string()).default([]),
});
type V = z.infer<typeof schema>;
const STEP_FIELDS: (keyof V)[][] = [['name', 'industry', 'overview', 'model'], ['products', 'pricing'], ['objectives', 'objective'], ['usp', 'tone', 'color'], ['audienceName', 'audienceDemo', 'pain'], ['channels'], ['monthlyBudget', 'kpis', 'contractStart', 'contractEnd'], ['managerId', 'teamIds']];

export default function ClientWizard() {
  const { t, L } = useT(); const nav = useNavigate();
  const team = useData((s) => s.db.team).filter((m) => m.role !== 'client');
  const create = useData((s) => s.create);
  const [step, setStep] = useState(0);
  const { register, control, handleSubmit, trigger, formState: { errors, isDirty } } = useForm<V>({ resolver: zodResolver(schema) as any, defaultValues: { products: [], objectives: [], channels: [], kpis: [], teamIds: [], color: '#451851', managerId: '' } });
  const req = (k: keyof V) => (errors[k] ? t('c.required') : undefined);
  const next = async () => { if (await trigger(STEP_FIELDS[step])) setStep((s) => Math.min(7, s + 1)); };

  const finish = handleSubmit((v) => {
    const code = v.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'NEW';
    const c = create('clients', { name: v.name, code, industry: v.industry, status: 'onboarding', managerId: v.managerId, teamIds: v.teamIds, contractStart: v.contractStart, contractEnd: v.contractEnd, monthlyBudget: v.monthlyBudget ?? 0, objective: v.objective, progress: 0, color: v.color, brandAssets: [], scoreWeights: { relevance: 20, insight: 20, impact: 25, evidence: 15, feasibility: 10, cost: 10 } });
    create('businessProfiles', { clientId: c.id, overview: v.overview, model: v.model, products: v.products, pricing: v.pricing, objectives: v.objectives, usp: v.usp, tone: v.tone, kpis: v.kpis, links: [], swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] } });
    create('audiences', { clientId: c.id, name: v.audienceName, demographics: v.audienceDemo, painPoints: v.pain ? [v.pain] : [], platforms: v.channels, confidence: 'low' });
    v.channels.forEach((p) => create('socialPlans', { clientId: c.id, platform: p, role: b('Define the platform role', 'حدد دور المنصة'), frequency: 3, mix: { educational: 30, promotional: 25, socialProof: 20, behindScenes: 15, entertainment: 10 } }));
    create('plans', { clientId: c.id, level: 'annual', title: `${v.name} — 2027`, year: 2027, status: 'draft', objectives: v.objectives, kpis: v.kpis, budget: (v.monthlyBudget ?? 0) * 12 });
    toast.success(t('c.created')); nav(`/c/${c.id}/overview`);
  });

  const labels = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => t(`w.s${i}`));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('cl.wizard')} sub={`${step + 1} / 8 — ${labels[step]}`} />
      <ol className="mb-5 flex gap-1 overflow-x-auto" aria-label="Steps">
        {labels.map((l, i) => (
          <li key={l} className={cn('flex min-w-[88px] flex-1 items-center gap-1.5 rounded-btn border px-2 py-1.5 text-xs', i === step ? 'border-brand bg-primary-soft/50 font-semibold' : 'border-line text-muted')} aria-current={i === step ? 'step' : undefined}>
            <span className={cn('flex h-5 w-5 items-center justify-center rounded-full text-[10px]', i < step ? 'bg-success text-white' : 'bg-surface2')}>{i < step ? <Check size={12} /> : i + 1}</span><span className="truncate">{l}</span></li>))}
      </ol>
      <Card><CardBody className="space-y-4">
        {step === 0 && <>
          <Field label={t('c.name')} required error={req('name')} htmlFor="w-name"><Input id="w-name" {...register('name')} /></Field>
          <Field label={L({ en: 'Industry', ar: 'المجال' })} required error={req('industry')} htmlFor="w-ind"><Input id="w-ind" {...register('industry')} /></Field>
          <Field label={L({ en: 'Business overview', ar: 'نبذة عن البيزنس' })}><Textarea {...register('overview')} /></Field>
          <Field label={L({ en: 'Business model', ar: 'نموذج العمل' })}><Input {...register('model')} /></Field></>}
        {step === 1 && <>
          <Field label={L({ en: 'Products & services (one per line)', ar: 'المنتجات والخدمات (واحد في كل سطر)' })}><Controller control={control} name="products" render={({ field }) => <ListInput value={field.value} onChange={field.onChange} />} /></Field>
          <Field label={L({ en: 'Pricing', ar: 'التسعير' })}><Input {...register('pricing')} /></Field></>}
        {step === 2 && <>
          <Field label={L({ en: 'Business objectives (one per line)', ar: 'أهداف البيزنس (واحد في كل سطر)' })} required error={req('objectives')}><Controller control={control} name="objectives" render={({ field }) => <ListInput value={field.value} onChange={field.onChange} />} /></Field>
          <Field label={t('cl.objective')} required error={req('objective')} htmlFor="w-obj"><Input id="w-obj" {...register('objective')} /></Field></>}
        {step === 3 && <>
          <Field label="USP"><Textarea {...register('usp')} /></Field>
          <Field label={L({ en: 'Tone of voice', ar: 'نبرة الصوت' })}><Input {...register('tone')} /></Field>
          <Field label={L({ en: 'Brand color', ar: 'لون البراند' })}><Input type="color" className="h-10 w-20 p-1" {...register('color')} /></Field></>}
        {step === 4 && <>
          <Field label={L({ en: 'Primary audience segment', ar: 'شريحة الجمهور الأساسية' })} required error={req('audienceName')} htmlFor="w-aud"><Input id="w-aud" {...register('audienceName')} /></Field>
          <Field label={L({ en: 'Demographics', ar: 'الديموغرافيا' })}><Input {...register('audienceDemo')} /></Field>
          <Field label={L({ en: 'Main pain point', ar: 'نقطة الألم الرئيسية' })}><Textarea {...register('pain')} /></Field></>}
        {step === 5 && <Field label={L({ en: 'Marketing channels', ar: 'قنوات التسويق' })} required error={req('channels')}>
          <Controller control={control} name="channels" render={({ field }) => <div className="flex flex-wrap gap-2">{OPTIONS.platform.map((o) => { const on = field.value.includes(o.value); return <button type="button" key={o.value} aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter((x) => x !== o.value) : [...field.value, o.value])} className={cn('rounded-btn border px-3 py-1.5 text-sm', on ? 'border-brand bg-primary-soft/60 text-primary dark:text-brand' : 'border-line text-muted')}>{L(o.label)}</button>; })}</div>} /></Field>}
        {step === 6 && <>
          <Field label={t('cl.budget')} error={errors.monthlyBudget ? t('c.invalidNumber') : undefined}><Input type="number" min={0} {...register('monthlyBudget')} /></Field>
          <Field label={L({ en: 'Target KPIs (one per line)', ar: 'مؤشرات الأداء المستهدفة (واحد في كل سطر)' })}><Controller control={control} name="kpis" render={({ field }) => <ListInput value={field.value} onChange={field.onChange} />} /></Field>
          <div className="grid gap-3 sm:grid-cols-2"><Field label={L({ en: 'Contract start', ar: 'بداية العقد' })}><Input type="date" {...register('contractStart')} /></Field><Field label={L({ en: 'Contract end', ar: 'نهاية العقد' })}><Input type="date" {...register('contractEnd')} /></Field></div></>}
        {step === 7 && <>
          <Field label={t('cl.manager')} required error={req('managerId')} htmlFor="w-mgr"><Select id="w-mgr" {...register('managerId')}><option value="">—</option>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
          <Field label={L({ en: 'Team members', ar: 'أعضاء الفريق' })}><Controller control={control} name="teamIds" render={({ field }) => <div className="flex flex-wrap gap-2">{team.map((m) => { const on = field.value.includes(m.id); return <button type="button" key={m.id} aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter((x) => x !== m.id) : [...field.value, m.id])} className={cn('rounded-btn border px-2.5 py-1 text-xs', on ? 'border-brand bg-primary-soft/60' : 'border-line text-muted')}>{m.name}</button>; })}</div>} /></Field></>}
      </CardBody></Card>
      <div className="mt-4 flex justify-between">
        <Button variant="outline" onClick={() => (step === 0 ? nav('/clients') : setStep(step - 1))}>{step === 0 ? t('c.cancel') : t('c.back')}</Button>
        {step < 7 ? <Button onClick={next}>{t('c.next')}</Button> : <Button onClick={finish}>{t('c.finish')}</Button>}
      </div>
      {isDirty && <p className="sr-only">unsaved</p>}
    </div>
  );
}
