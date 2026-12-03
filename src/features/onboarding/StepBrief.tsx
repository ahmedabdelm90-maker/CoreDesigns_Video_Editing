import { useMemo, useState } from 'react';
import { FileUp, PenLine, FileDown, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, Field } from '@/components/ui/input';
import { Progress } from '@/components/ui/misc';
import { Tabs } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { UploadStep, ProcessingStep, type FileItem } from '../brief-import/ImportWizard';
import { aiEndpoint } from '../brief-import/analysis/remote';
import { buildPrefill } from '../brief-import/prefill';
import type { ImportRecord } from '../brief-import/types';
import { QuestionForm } from '../questionnaire/QuestionForm';
import { Builder } from '../questionnaire/Builder';
import { ExportPanel } from '../questionnaire/ExportPanel';
import { DEFAULT_TEMPLATE } from '../questionnaire/bank';
import { useQTemplates } from '../agreements/store';
import type { Answer, QTemplate } from '../questionnaire/types';
import { briefProgress, briefQuestionnaire, valuesToAnswers, type BriefState } from './model';
import type { StepProps } from './stepProps';

const TEMP_CLIENT = '__onboarding__'; // analysis runs against an empty workspace — nothing from existing clients is read
type Sub = 'answer' | 'customize' | 'export'; type Phase = 'idle' | 'upload' | 'processing';

export function useEffectiveTemplate(brief: BriefState, all: QTemplate[]): QTemplate { return brief.tpl ?? all.find((t) => t.id === brief.templateId) ?? DEFAULT_TEMPLATE; }

export default function StepBrief({ data, setData, lang }: StepProps) {
  const ar = lang === 'ar'; const all = useQTemplates(); const create = useData((s) => s.create); const userId = useUI((s) => s.currentUserId); const team = useData((s) => s.db.team);
  const brief = data.brief; const tpl = useEffectiveTemplate(brief, all); const serviceIds = data.services.map((s) => s.serviceId);
  const [sub, setSub] = useState<Sub>('answer'); const [phase, setPhase] = useState<Phase>('idle');
  const [items, setItems] = useState<FileItem[]>([]); const [instructions, setInstructions] = useState(''); const [useRemote, setUseRemote] = useState(false); const [consent, setConsent] = useState(false);
  const setBrief = (p: Partial<BriefState>) => setData((d) => ({ ...d, brief: { ...d.brief, ...p } }));
  const setAnswer = (id: string, v: Answer) => setData((d) => { const a = { ...d.brief.answers }; if (v == null || v === '' || (Array.isArray(v) && !v.length)) delete a[id]; else a[id] = v; return { ...d, brief: { ...d.brief, answers: a } }; });
  const sections = useMemo(() => briefQuestionnaire(data, tpl, 'all'), [data.services, data.brief.businessType, tpl]); // eslint-disable-line react-hooks/exhaustive-deps
  const prog = briefProgress(data, tpl); const pct = prog.required ? Math.round((prog.done / prog.required) * 100) : 0;
  const review = useMemo(() => { const s = new Set<string>(); for (const q of tpl.questions) if (q.target.kind === 'brief' && brief.meta?.[q.target.key]?.state === 'review' && !brief.reviewed) s.add(q.id); return s; }, [brief.meta, brief.reviewed, tpl]);
  const userName = (team.find((m) => m.id === userId)?.name as string | undefined);
  const typeQ = tpl.questions.find((q) => q.id === 'q.model.type');
  const applyAnswers = (next: Record<string, Answer>, overwrite: boolean) => setData((d) => { const a = { ...d.brief.answers }; for (const [id, v] of Object.entries(next)) if (overwrite || a[id] == null) a[id] = v; return { ...d, brief: { ...d.brief, answers: a } }; });

  const method = (m: NonNullable<BriefState['method']>, icon: React.ReactNode, title: string, desc: string) => (
    <button type="button" data-testid={`brief-method-${m}`} aria-pressed={brief.method === m} onClick={() => { setBrief({ method: m }); setPhase(m === 'import' ? 'upload' : 'idle'); setSub(m === 'questionnaire' ? 'export' : 'answer'); }} className={cn('flex flex-col items-start gap-1.5 rounded-card border p-4 text-start transition-colors', brief.method === m ? 'border-brand bg-primary-soft/30' : 'border-line hover:border-brand/60')}>
      <span className="grid h-9 w-9 place-items-center rounded-card bg-primary-soft text-brand">{icon}</span><span className="text-sm font-semibold">{title}</span><span className="text-xs text-muted">{desc}</span></button>);
  return (
    <div className="space-y-4" data-testid="step-brief">
      <div className="grid gap-3 sm:grid-cols-3">
        {method('manual', <PenLine size={18} />, ar ? 'أ — إدخال يدوي' : 'A — Manual entry', ar ? 'املا بريف البيزنس مباشرة هنا.' : 'Fill in the Business Brief directly here.')}
        {method('import', <FileUp size={18} />, ar ? 'ب — استيراد بريف جاهز' : 'B — Import existing brief', ar ? 'ارفع Word / PDF / Excel وهنستخرج الإجابات للمراجعة.' : 'Upload Word / PDF / Excel; answers are extracted for review.')}
        {method('questionnaire', <FileDown size={18} />, ar ? 'ج — استبيان للعميل' : 'C — Client questionnaire', ar ? 'نولّد استبيان مخصص تنزّله وتبعته للعميل وترفعه بعد التعبئة.' : 'Generate a customised questionnaire to send, then upload it back.')}
      </div>
      {!brief.method && <p className="text-sm text-muted">{ar ? 'اختار طريقة لبدء البريف. تقدر تبدّل بينهم في أي وقت وإجاباتك بتفضل محفوظة.' : 'Choose a method to start. You can switch at any time; your answers are kept.'}</p>}
      {brief.method && <>
        <Card><CardBody className="space-y-3">
          <div className="grid items-end gap-3 sm:grid-cols-3">
            <Field label={ar ? 'قالب الأسئلة' : 'Question template'}><Select data-testid="tpl-select" value={brief.tpl ? '__custom' : brief.templateId} onChange={(e) => { if (e.target.value === '__custom') return; setBrief({ templateId: e.target.value, tpl: undefined }); }}>{brief.tpl && <option value="__custom">{ar ? 'نسخة معدّلة لهذا العميل' : 'Customised for this client'}</option>}{all.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
            {typeQ && <Field label={ar ? 'نوع البيزنس (يضيف أسئلة مناسبة)' : 'Business type (adds relevant questions)'}><Select value={brief.businessType ?? ''} onChange={(e) => setBrief({ businessType: e.target.value || undefined })}><option value="">—</option>{typeQ.options?.map((o) => <option key={o.value} value={o.value}>{o[lang]}</option>)}</Select></Field>}
            <div><div className="mb-1 flex justify-between text-xs text-muted"><span>{ar ? 'الحقول الأساسية المطلوبة' : 'Required fields'}</span><span className="num" data-testid="brief-pct">{pct}%</span></div><Progress value={pct} tone={pct === 100 ? 'success' : 'brand'} /></div>
          </div>
          {prog.missing.length > 0 && <p className="text-xs text-warning" data-testid="brief-missing"><AlertTriangle size={12} className="me-1 inline" />{ar ? `ناقص ${prog.missing.length} حقل أساسي — تقدر تكمل بعدين وتفعّل الـ workspace.` : `${prog.missing.length} required fields still empty — you can finish later and still activate.`}</p>}
          {brief.method === 'import' && phase === 'idle' && brief.imp && <p className="flex items-center gap-1.5 text-xs text-muted"><ShieldCheck size={13} />{ar ? 'الإجابات المستخرجة معلّمة "يحتاج مراجعة" لحد ما تراجعها. التحليل ' : 'Extracted answers are flagged "Needs review" until you review them. Analysis: '}{brief.imp.providerLabel === 'AI (server-side)' ? (ar ? 'AI من السيرفر.' : 'AI (server-side).') : (ar ? 'بقواعد ثابتة — مش AI.' : 'rule-based — not AI.')}</p>}
        </CardBody></Card>
        {brief.method === 'import' && phase === 'upload' && <div><UploadStep items={items} setItems={setItems} instructions={instructions} setInstructions={setInstructions} useRemote={useRemote} setUseRemote={setUseRemote} consent={consent} setConsent={setConsent} canEdit onStart={() => setPhase('processing')} /><Button variant="ghost" className="mt-2" onClick={() => setPhase('idle')}>{ar ? 'تخطي — كمّل يدويًا' : 'Skip — continue manually'}</Button></div>}
        {brief.method === 'import' && phase === 'processing' && <ProcessingStep onboarding cid={TEMP_CLIENT} items={items} instructions={instructions} remote={useRemote && consent && !!aiEndpoint()} userName={userName} onBack={() => setPhase('upload')}
          onDone={(r: ImportRecord) => { const p = buildPrefill(r); const imported = valuesToAnswers(p.values, tpl); setData((d) => ({ ...d, brief: { ...d.brief, imp: r, offers: p.offers, meta: p.meta, reviewed: false, answers: { ...imported, ...d.brief.answers } } })); setPhase('idle'); setSub('answer'); }} />}
        {phase === 'idle' && <>
          <Tabs value={sub} onChange={(v) => setSub(v as Sub)} items={[{ value: 'answer', label: ar ? 'الإجابات' : 'Answers', count: Object.keys(brief.answers).length }, { value: 'customize', label: ar ? 'تخصيص الأسئلة' : 'Customise questions' }, { value: 'export', label: ar ? 'تصدير / استيراد استبيان' : 'Export / import questionnaire' }]} />
          {sub === 'answer' && <div className="space-y-3">
            {brief.imp && review.size > 0 && <div className="flex items-center justify-between gap-2 rounded-btn border border-warning/50 bg-warning/5 p-2 text-xs"><span>{ar ? `${review.size} إجابة مستخرجة محتاجة مراجعة.` : `${review.size} extracted answers need review.`}</span><Button size="sm" variant="outline" onClick={() => setBrief({ reviewed: true })} data-testid="mark-reviewed">{ar ? 'راجعتها كلها' : 'Mark all reviewed'}</Button></div>}
            <QuestionForm sections={sections} answers={brief.answers} onChange={setAnswer} lang={lang} review={review} /></div>}
          {sub === 'customize' && <Builder template={tpl} onChange={(t) => setBrief({ tpl: t })} lang={lang} serviceIds={serviceIds} businessType={brief.businessType} onSaveTemplate={(name) => create('questionnaireTemplates', { name, sections: tpl.sections, questions: tpl.questions } as never)} />}
          {sub === 'export' && <ExportPanel template={tpl} answers={brief.answers} serviceIds={serviceIds} businessType={brief.businessType} clientName={data.business.brandName || undefined} lang={lang} onApply={applyAnswers} />}
        </>}
      </>}
      <Badge tone="neutral">{ar ? 'مفيش عميل بيتضاف قبل خطوة التفعيل' : 'No client is created before the activation step'}</Badge>
    </div>
  );
}
