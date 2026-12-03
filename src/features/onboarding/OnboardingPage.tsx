import { useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Cloud, Plus, Save, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn, fmtDate } from '@/lib/utils';
import { useData } from '@/stores/dataStore';
import { useT } from '@/hooks';
import { useQTemplates } from '../agreements/store';
import { STEPS, STEP_LABEL, emptyOnboardingData, stepStates, type OnboardingRecord, type StepKey, type StepState } from './model';
import { useOnboarding } from './useOnboarding';
import StepClient from './StepClient';
import StepBusiness from './StepBusiness';
import StepServices from './StepServices';
import StepBrief, { useEffectiveTemplate } from './StepBrief';
import StepScope from './StepScope';
import StepFinancial from './StepFinancial';
import StepContract from './StepContract';
import StepActivation, { StateIcon } from './StepActivation';

function Landing() {
  const { lang } = useT(); const ar = lang === 'ar'; const nav = useNavigate(); const create = useData((s) => s.create); const remove = useData((s) => s.remove);
  const all = useData((s) => s.db.onboardings) as unknown as OnboardingRecord[]; const drafts = all.filter((o) => o.status === 'draft').sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1)); const legacy = useData((s) => s.db.onboardingDrafts);
  const start = () => { const r = create('onboardings', { name: '', step: 0, status: 'draft', visited: {}, data: emptyOnboardingData() } as never); nav(`/clients/new?o=${r.id}`); };
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader title={ar ? 'إضافة عميل جديد' : 'Add new client'} sub={ar ? 'معالج تجهيز من 8 خطوات: بيانات العميل، الخدمات، البريف، نطاق العمل، الاتفاق المالي، العقد، وتفعيل مساحة العمل.' : 'An 8-step onboarding: client details, services, brief, scope, financial agreement, contract and workspace activation.'} />
      <Card><CardBody className="flex flex-wrap items-center gap-3"><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{ar ? 'ابدأ تجهيز عميل جديد' : 'Start onboarding a new client'}</p><p className="text-xs text-muted">{ar ? 'بيتحفظ تلقائيًا كمسودة — ومفيش عميل بيتضاف قبل التفعيل. العقد اختياري.' : 'Saved automatically as a draft — no client is created before activation. The contract is optional.'}</p></div><Button onClick={start} data-testid="start-onboarding"><Plus size={14} />{ar ? 'بدء تجهيز جديد' : 'Start new onboarding'}</Button></CardBody></Card>
      {drafts.length > 0 && <Card data-testid="onboarding-drafts"><CardHeader title={ar ? 'استكمال تجهيز غير مكتمل' : 'Resume an incomplete onboarding'} /><CardBody className="space-y-1.5">
        {drafts.map((d) => <div key={d.id} className="flex items-center gap-2 rounded-btn border border-line p-2.5 text-sm"><Users size={15} className="text-muted" /><div className="min-w-0 flex-1"><p className="truncate font-medium">{d.name || (ar ? 'مسودة بدون اسم' : 'Untitled draft')}</p><p className="text-xs text-muted">{ar ? 'الخطوة' : 'Step'} {d.step + 1}/8 · {STEP_LABEL[STEPS[Math.min(7, d.step)]][lang]} · {fmtDate(d.updatedAt, lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p></div>
          <Button size="sm" onClick={() => nav(`/clients/new?o=${d.id}`)} data-testid={`resume-${d.id}`}>{ar ? 'استكمال' : 'Resume'}</Button><Button size="icon" variant="ghost" aria-label={ar ? 'حذف المسودة' : 'Delete draft'} onClick={() => { remove('onboardings', d.id); toast.success(ar ? 'اتحذفت المسودة' : 'Draft deleted'); }}><Trash2 size={14} /></Button></div>)}</CardBody></Card>}
      <p className="text-xs text-muted">{ar ? 'محتاج النموذج القديم؟ ' : 'Need the classic form? '}<Link className="text-brand underline" to="/clients/new/classic" data-testid="classic-link">{ar ? 'افتح نموذج الإضافة الكلاسيكي' : 'Open the classic add-client form'}</Link>{legacy.length > 0 && <> · <Badge tone="neutral">{legacy.length} {ar ? 'مسودة قديمة' : 'classic drafts'}</Badge></>}</p>
    </div>
  );
}

function Wizard({ id }: { id: string }) {
  const { lang } = useT(); const ar = lang === 'ar'; const nav = useNavigate(); const all = useQTemplates(); const o = useOnboarding(id); const { data, setData, step, setStep, visited, markVisited } = o;
  const tpl = useEffectiveTemplate(data.brief, all); const states = useMemo(() => stepStates(data, tpl), [data, tpl]);
  if (!o.rec) return <PageHeader title={ar ? 'المسودة غير موجودة' : 'Draft not found'} actions={<Button onClick={() => nav('/clients/new')}>{ar ? 'رجوع' : 'Back'}</Button>} />;
  if (o.rec.status === 'activated' && o.rec.clientId) { nav(`/c/${o.rec.clientId}/overview`, { replace: true }); return null; }
  const key = STEPS[step]; const go = (i: number) => { markVisited(key); setStep(Math.max(0, Math.min(7, i))); window.scrollTo?.({ top: 0 }); };
  const common = { data, setData, lang, onboardingId: id };
  const st = (k: StepKey, i: number): StepState | 'todo' => (k === 'activation' ? (i === step ? 'partial' : 'empty') : states[k]);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={ar ? 'تجهيز عميل جديد' : 'Client onboarding'} sub={`${step + 1} / 8 — ${STEP_LABEL[key][lang]}`} actions={<div className="flex items-center gap-2"><span className="flex items-center gap-1 text-xs text-muted" data-testid="autosave"><Cloud size={13} />{o.dirty ? (ar ? 'جاري الحفظ…' : 'Saving…') : o.savedAt ? (ar ? 'تم الحفظ تلقائيًا' : 'Saved automatically') : (ar ? 'مسودة' : 'Draft')}</span><Button variant="outline" size="sm" data-testid="save-draft" onClick={() => { o.flush(); toast.success(ar ? 'تم حفظ المسودة — مفيش عميل اتضاف لسه' : 'Draft saved — no client has been created yet'); nav('/clients/new'); }}><Save size={13} />{ar ? 'حفظ كمسودة وخروج' : 'Save draft & exit'}</Button></div>} />
      <ol className="mb-5 flex gap-1 overflow-x-auto" aria-label={ar ? 'خطوات التجهيز' : 'Onboarding steps'} data-testid="stepper">
        {STEPS.map((k, i) => (<li key={k} className="min-w-[118px] flex-1"><button type="button" onClick={() => go(i)} data-testid={`stepper-${k}`} data-state={st(k, i)} aria-current={i === step ? 'step' : undefined} className={cn('flex w-full items-center gap-1.5 rounded-btn border px-2 py-1.5 text-start text-xs', i === step ? 'border-brand bg-primary-soft/50 font-semibold' : 'border-line text-muted hover:text-ink')}>
          <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px]', st(k, i) === 'complete' ? 'bg-success text-white' : 'bg-surface2')}>{st(k, i) === 'complete' ? <Check size={12} /> : i + 1}</span><span className="min-w-0 flex-1 truncate">{STEP_LABEL[k][lang]}</span>{st(k, i) !== 'complete' && visited[k] && <StateIcon s={st(k, i) as StepState} />}</button></li>))}
      </ol>
      <div key={key}>
        {key === 'client' && <StepClient {...common} />}{key === 'business' && <StepBusiness {...common} />}{key === 'services' && <StepServices {...common} />}{key === 'brief' && <StepBrief {...common} />}
        {key === 'scope' && <StepScope {...common} />}{key === 'financial' && <StepFinancial {...common} />}{key === 'contract' && <StepContract {...common} />}{key === 'activation' && <StepActivation {...common} goStep={go} flush={o.flush} />}
      </div>
      <div className="sticky bottom-0 mt-5 flex items-center justify-between gap-2 border-t border-line bg-bg/90 py-3 backdrop-blur">
        <Button variant="outline" onClick={() => go(step - 1)} disabled={step === 0} data-testid="prev-step"><ArrowLeft size={14} className="rtl:rotate-180" />{ar ? 'السابق' : 'Previous'}</Button>
        <span className="text-xs text-muted">{STEP_LABEL[key][lang]}</span>
        {step < 7 ? <Button onClick={() => go(step + 1)} data-testid="next-step">{ar ? 'التالي' : 'Next'}<ArrowRight size={14} className="rtl:rotate-180" /></Button> : <span className="w-20" />}
      </div>
    </div>
  );
}
export default function OnboardingPage() { const [sp] = useSearchParams(); const id = sp.get('o'); return id ? <Wizard key={id} id={id} /> : <Landing />; }
