import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileUp, PenLine, ShieldCheck, Save, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/misc';
import { UploadStep, ProcessingStep, type FileItem } from '@/features/brief-import/ImportWizard';
import { aiEndpoint } from '@/features/brief-import/analysis/remote';
import { buildPrefill, summarizeOnboarding, QUESTIONS, type DetectedOffer, type FieldMeta } from '@/features/brief-import/prefill';
import type { ExtractedDoc, ImportRecord } from '@/features/brief-import/types';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import ClientWizard, { type WizardInit } from './ClientWizard';

type Mode = 'choose' | 'upload' | 'processing' | 'summary' | 'form';
const TEMP_CLIENT = '__onboarding__'; // analysis runs against an empty workspace: nothing from existing clients is read or shown

/** Smart onboarding entry: manual (existing questionnaire) or brief import → analysis → the same questionnaire, pre-filled. */
export default function ClientOnboarding() {
  const { lang } = useT(); const ar = lang === 'ar'; const nav = useNavigate(); const [sp] = useSearchParams();
  const drafts = useData((s) => s.db.onboardingDrafts);
  const team = useData((s) => s.db.team); const uid = useUI((s) => s.currentUserId);
  const draft = sp.get('draft') ? drafts.find((d) => d.id === sp.get('draft')) : undefined;
  const [mode, setMode] = useState<Mode>(draft ? 'form' : 'choose');
  const [items, setItems] = useState<FileItem[]>([]); const [instructions, setInstructions] = useState('');
  const [useRemote, setUseRemote] = useState(false); const [consent, setConsent] = useState(false);
  const [init, setInit] = useState<WizardInit | undefined>(draft ? { values: draft.values, orig: draft.orig, meta: draft.meta, offers: draft.offers, imp: draft.imp as ImportRecord | null, step: draft.step, draftId: draft.id } : undefined);
  const userName = team.find((m) => m.id === uid)?.name as string | undefined;

  if (mode === 'form') return <ClientWizard key={init?.draftId ?? 'new'} init={init} />;
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={ar ? 'إضافة عميل جديد' : 'Add new client'} sub={ar ? 'اختار طريقة الإضافة' : 'Choose how to add the client'} />
      {mode === 'choose' && <Choose onManual={() => { setInit(undefined); setMode('form'); }} onImport={() => setMode('upload')} />}
      {mode === 'upload' && <div><UploadStep items={items} setItems={setItems} instructions={instructions} setInstructions={setInstructions} useRemote={useRemote} setUseRemote={setUseRemote} consent={consent} setConsent={setConsent} canEdit onStart={() => setMode('processing')} startLabel={ar ? 'تحليل البريف وتعبئة البيانات' : 'Analyze brief & fill data'} />
        <Button variant="ghost" className="mt-3" onClick={() => setMode('choose')}>{ar ? 'رجوع' : 'Back'}</Button></div>}
      {mode === 'processing' && <ProcessingStep onboarding cid={TEMP_CLIENT} items={items} instructions={instructions} remote={useRemote && consent && !!aiEndpoint()} userName={userName} onBack={() => setMode('upload')}
        onDone={(r: ImportRecord, _d: ExtractedDoc[]) => { void _d; const p = buildPrefill(r); setInit({ values: p.values, orig: p.values, meta: p.meta, offers: p.offers, imp: r }); setMode('summary'); }} />}
      {mode === 'summary' && init && <Summary init={init} onGo={(step) => { setInit({ ...init, step }); setMode('form'); }} onDraft={() => { const v = init.values ?? {}; useData.getState().create('onboardingDrafts', { name: (v.name as string) || (ar ? 'مسودة بريف مستورد' : 'Imported brief draft'), values: v, orig: v, meta: init.meta, offers: init.offers, imp: init.imp, step: 0, source: 'brief' } as never); toast.success(ar ? 'تم حفظ المسودة' : 'Draft saved'); nav('/clients'); }} />}
    </div>
  );
}

function Choose({ onManual, onImport }: { onManual: () => void; onImport: () => void }) {
  const { lang } = useT(); const ar = lang === 'ar';
  const card = (testid: string, icon: React.ReactNode, title: string, desc: string, onClick: () => void) => (
    <button type="button" onClick={onClick} data-testid={testid} className="group flex flex-col items-start gap-3 rounded-card border border-line bg-surface p-6 text-start transition-colors hover:border-brand hover:bg-primary-soft/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
      <span className="grid h-11 w-11 place-items-center rounded-card bg-primary-soft text-brand">{icon}</span>
      <span className="text-base font-semibold">{title}</span><span className="text-sm text-muted">{desc}</span>
      <span className="mt-auto flex items-center gap-1 text-sm text-brand">{ar ? 'ابدأ' : 'Start'} <ArrowRight size={14} className="rtl:rotate-180" /></span>
    </button>);
  return (<div className="grid gap-4 sm:grid-cols-2">
    {card('method-manual', <PenLine size={22} />, ar ? 'إضافة يدوية' : 'Add manually', ar ? 'الإجابة عن أسئلة البريف وإدخال بيانات العميل خطوة بخطوة.' : 'Answer the brief questions and enter the client data step by step.', onManual)}
    {card('method-import', <FileUp size={22} />, ar ? 'استيراد بريف جاهز' : 'Import a ready brief', ar ? 'رفع البريف الخاص بالعميل وتحليله وتعبئة الإجابات تلقائيًا.' : 'Upload the client brief, analyze it and fill in the answers automatically.', onImport)}
    <p className="flex items-start gap-2 text-xs text-muted sm:col-span-2"><ShieldCheck size={14} className="mt-0.5 shrink-0" />{ar ? 'استيراد البريف بيجهّز إجابات للمراجعة بس — مفيش عميل بيتضاف إلا بعد ما تعتمد بنفسك.' : 'Importing only prepares answers for review — no client is created until you approve it yourself.'}</p>
  </div>);
}

function Summary({ init, onGo, onDraft }: { init: WizardInit; onGo: (step: number) => void; onDraft: () => void }) {
  const { lang } = useT(); const ar = lang === 'ar';
  const s = useMemo(() => summarizeOnboarding(init.values ?? {}, (init.meta ?? {}) as Record<string, FieldMeta>, (init.offers ?? []) as DetectedOffer[]), [init]);
  const files = init.imp?.files ?? []; const stat = (k: string, label: string, v: number | string, tone = '') => <div className="rounded-card border border-line p-3"><div className="text-xs text-muted">{label}</div><div className={`num text-2xl font-semibold ${tone}`} data-testid={`sum-${k}`}>{v}</div></div>;
  return (
    <div className="space-y-4" data-testid="onboarding-summary">
      <Card><CardHeader title={ar ? 'ملخص تحليل البريف' : 'Brief analysis summary'} sub={ar ? `${init.imp?.providerLabel === 'AI (server-side)' ? 'تحليل AI من السيرفر' : 'تحليل بقواعد ثابتة (وضع العرض) — مش AI'} · ${files.length} ${ar ? 'ملف' : 'file(s)'}` : ''} />
        <CardBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {stat('answered', ar ? 'أسئلة مُجابة' : 'Answered', s.answered, 'text-success')}{stat('unanswered', ar ? 'أسئلة بلا إجابة' : 'Unanswered', s.unanswered, s.unanswered ? 'text-warning' : '')}{stat('review', ar ? 'تحتاج مراجعة' : 'Need review', s.review, s.review ? 'text-warning' : '')}
            {stat('products', ar ? 'منتجات مكتشفة' : 'Products detected', s.products)}{stat('services', ar ? 'خدمات مكتشفة' : 'Services detected', s.services)}{stat('completion', ar ? 'نسبة الاكتمال' : 'Completion', `${s.completion}%`)}
          </div>
          <div><div className="mb-1 flex justify-between text-xs text-muted"><span>{ar ? 'اكتمال الحقول الأساسية المطلوبة' : 'Required fields completed'}</span><span className="num">{s.completion}%</span></div><Progress value={s.completion} /></div>
          {s.requiredLeft.length > 0 && <p className="text-xs text-warning" data-testid="required-left">{ar ? 'حقول أساسية ناقصة: ' : 'Required fields missing: '}{s.requiredLeft.map((k) => QUESTION_LABEL[k]?.[ar ? 1 : 0] ?? k).join(ar ? '، ' : ', ')}</p>}
          {(init.imp?.warnings ?? []).length > 0 && <p className="text-xs text-muted">{ar ? 'تنبيهات التحليل موجودة في سجل الاستيراد.' : 'Analysis warnings are kept in the import record.'}</p>}
          <p className="text-xs text-muted">{ar ? 'ملحوظة: المدير المسؤول وتواريخ العقد مش من البريف — هتتسأل عنها في الخطوات الأخيرة.' : 'Note: the account manager and contract dates are not part of the brief — you will be asked in the last steps.'}</p>
        </CardBody></Card>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onGo(0)} data-testid="review-all">{ar ? 'مراجعة جميع الإجابات' : 'Review all answers'}</Button>
        <Button variant="outline" onClick={() => onGo(s.firstMissingStep)} data-testid="complete-missing">{ar ? 'استكمال البيانات الناقصة' : 'Complete missing data'}</Button>
        <Button variant="outline" onClick={onDraft} data-testid="summary-draft"><Save size={14} />{ar ? 'حفظ كمسودة' : 'Save as draft'}</Button>
        <Button variant="outline" onClick={() => onGo(7)} data-testid="approve-brief">{ar ? 'اعتماد البريف وإضافة العميل' : 'Approve brief & add client'}</Button>
      </div>
      <Badge tone="neutral">{ar ? 'مفيش عميل اتضاف لحد دلوقتي' : 'No client has been created yet'}</Badge>
    </div>
  );
}
const QUESTION_LABEL: Record<string, [string, string]> = { name: ['Client name', 'اسم العميل'], industry: ['Industry', 'المجال'], overview: ['Overview', 'النبذة'], model: ['Business model', 'نموذج العمل'], offerModel: ['What it offers', 'ماذا يقدم'], offerOverview: ['Offering overview', 'نبذة المنتجات والخدمات'], minPrice: ['Lowest price', 'أقل سعر'], maxPrice: ['Highest price', 'أعلى سعر'], objectives: ['Objectives', 'الأهداف'], objective: ['Marketing objective', 'الهدف التسويقي'], audienceName: ['Audience', 'الجمهور'], channels: ['Channels', 'القنوات'] };
void QUESTIONS;
