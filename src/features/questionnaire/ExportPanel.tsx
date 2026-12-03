import { useMemo, useRef, useState } from 'react';
import { FileDown, FileSpreadsheet, FileText, Upload, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Segmented } from '@/components/ui/tabs';
import { downloadBlob } from '@/features/catalog/reports';
import { DocPreview } from '../documents/DocPreview';
import { downloadDocx, downloadPdf, MIME, safeName } from '../documents/browser';
import { useProvider } from '../agreements/store';
import { hasValue } from '../brief-import/prefill';
import { answersToValues } from '../onboarding/model';
import { generateQuestionnaire, countQuestions } from './generate';
import { buildXlsx, questionnaireDoc } from './export';
import { parseQuestionnaireFile, type ParsedAnswers } from './import';
import type { Answer, QTemplate } from './types';

/** Generate the customised questionnaire (full / only-unanswered) as DOCX, PDF or XLSX, and re-import the completed file. Deterministic — no AI. */
export function ExportPanel({ template, answers, serviceIds, businessType, clientName, lang: uiLang, onApply }: { template: QTemplate; answers: Record<string, Answer>; serviceIds: string[]; businessType?: string; clientName?: string; lang: 'ar' | 'en'; onApply: (next: Record<string, Answer>, overwrite: boolean) => void }) {
  const ar = uiLang === 'ar'; const provider = useProvider(); const [dl, setDl] = useState<'ar' | 'en'>(uiLang); const [mode, setMode] = useState<'all' | 'unanswered'>('all'); const [busy, setBusy] = useState<string | null>(null); const [prev, setPrev] = useState(false);
  const [res, setRes] = useState<(ParsedAnswers & { file: string }) | null>(null); const fileRef = useRef<HTMLInputElement>(null);
  const known = useMemo(() => ({ ...answersToValues(answers, template), ...answers }), [answers, template]);
  const sections = useMemo(() => generateQuestionnaire(template, { serviceIds, businessType, known: mode === 'unanswered' ? known : {}, mode }), [template, serviceIds, businessType, known, mode]);
  const opts = { lang: dl, title: dl === 'ar' ? `استبيان بريف البيزنس${clientName ? ` — ${clientName}` : ''}` : `Business brief questionnaire${clientName ? ` — ${clientName}` : ''}`, clientName, templateId: template.id, mode, provider: { name: provider.commercialName || provider.legalName || undefined, logo: provider.logo, footer: provider.footer || undefined } };
  const doc = useMemo(() => questionnaireDoc(sections, opts), [sections, dl, mode, provider, clientName]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = countQuestions(sections); const fname = `${safeName(opts.title)}`;
  const run = async (k: 'docx' | 'pdf' | 'xlsx') => { setBusy(k); try { if (k === 'docx') await downloadDocx(doc, fname); else if (k === 'pdf') await downloadPdf(doc, fname); else downloadBlob(`${fname}.xlsx`, await buildXlsx(sections, opts), MIME.xlsx); toast.success(ar ? 'تم تجهيز الملف' : 'File ready'); } catch { toast.error(ar ? 'تعذر إنشاء الملف' : 'Could not generate the file'); } finally { setBusy(null); } };
  const onFile = async (f?: File) => { if (!f) return; setBusy('import'); try { setRes({ ...(await parseQuestionnaireFile(f.name, await f.arrayBuffer(), template)), file: f.name }); } catch { toast.error(ar ? 'نوع الملف غير مدعوم أو الملف تالف (المسموح: xlsx / docx / pdf)' : 'Unsupported or damaged file (use xlsx / docx / pdf)'); } finally { setBusy(null); if (fileRef.current) fileRef.current.value = ''; } };
  const newCount = res ? Object.keys(res.answers).filter((id) => !hasValue(answers[id])).length : 0; const overCount = res ? Object.keys(res.answers).filter((id) => hasValue(answers[id]) && JSON.stringify(answers[id]) !== JSON.stringify(res.answers[id])).length : 0;
  const B = ({ k, icon, label }: { k: 'docx' | 'pdf' | 'xlsx'; icon: React.ReactNode; label: string }) => <Button variant="outline" disabled={!n || !!busy} onClick={() => run(k)} data-testid={`export-${k}`}>{busy === k ? <Loader2 size={14} className="animate-spin" /> : icon}{label}</Button>;
  return (
    <div className="space-y-4" data-testid="export-panel">
      <div className="flex flex-wrap items-end gap-3">
        <div><p className="mb-1 text-xs text-muted">{ar ? 'لغة الملف' : 'File language'}</p><Segmented value={dl} onChange={(v) => setDl(v as 'ar' | 'en')} items={[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }]} /></div>
        <div><p className="mb-1 text-xs text-muted">{ar ? 'المحتوى' : 'Content'}</p><Segmented value={mode} onChange={(v) => setMode(v as 'all' | 'unanswered')} items={[{ value: 'all', label: ar ? 'استبيان كامل' : 'Complete' }, { value: 'unanswered', label: ar ? 'الأسئلة غير المُجابة فقط' : 'Unanswered only' }]} /></div>
        <Badge tone="brand">{ar ? `${n} سؤال` : `${n} questions`}</Badge>
      </div>
      {!n && <p className="text-sm text-success">{ar ? 'كل الأسئلة مُجابة — مفيش حاجة لتصديرها.' : 'Everything is answered — nothing to export.'}</p>}
      <div className="flex flex-wrap gap-2"><B k="docx" icon={<FileText size={14} />} label="Word (.docx)" /><B k="pdf" icon={<FileDown size={14} />} label={ar ? 'PDF (حقول قابلة للتعبئة)' : 'PDF (fillable fields)'} /><B k="xlsx" icon={<FileSpreadsheet size={14} />} label="Excel (.xlsx)" /><Button variant="ghost" onClick={() => setPrev(!prev)} data-testid="export-preview">{prev ? (ar ? 'إخفاء المعاينة' : 'Hide preview') : (ar ? 'معاينة' : 'Preview')}</Button></div>
      <p className="text-xs text-muted">{ar ? 'كل سؤال له معرّف ثابت داخل الملف، فلما ترفع الملف بعد ما العميل يعبّيه بيتطابق مباشرة مع أسئلة البريف من غير أي ذكاء اصطناعي.' : 'Every question carries a stable ID inside the file, so a completed file maps straight back to the brief questions — no AI involved.'}</p>
      {prev && <div className="max-h-[60vh] overflow-auto rounded-card bg-surface2 p-2"><DocPreview doc={doc} /></div>}
      <div className="rounded-card border border-line p-3" data-testid="reimport">
        <p className="mb-2 text-sm font-semibold">{ar ? 'رفع الاستبيان بعد التعبئة' : 'Upload the completed questionnaire'}</p>
        <input ref={fileRef} type="file" accept=".xlsx,.docx,.pdf" className="hidden" data-testid="reimport-file" onChange={(e) => onFile(e.target.files?.[0])} />
        <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy === 'import'}>{busy === 'import' ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}{ar ? 'اختر ملف (xlsx / docx / pdf)' : 'Choose file (xlsx / docx / pdf)'}</Button>
        {res && <div className="mt-3 space-y-2 text-sm" data-testid="reimport-result">
          <p className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-success" />{ar ? `اتقرأ ${res.answered} إجابة من ${res.file} (مطابقة بالمعرّف)` : `Read ${res.answered} answers from ${res.file} (matched by ID)`}</p>
          <p className="text-xs text-muted">{ar ? `جديدة: ${newCount} · هتغيّر إجابات موجودة: ${overCount}` : `New: ${newCount} · would change existing answers: ${overCount}`}</p>
          {res.issues.length > 0 && <div className="rounded-btn border border-warning/50 bg-warning/5 p-2 text-xs" data-testid="reimport-issues"><p className="mb-1 flex items-center gap-1 font-medium"><AlertTriangle size={13} />{ar ? `${res.issues.length} إجابة محتاجة مراجعة (مش اتضافت)` : `${res.issues.length} answers need review (not applied)`}</p><ul className="max-h-28 list-disc space-y-0.5 overflow-auto ps-4">{res.issues.slice(0, 20).map((i, k) => <li key={k}><span className="text-muted">{template.questions.find((q) => q.id === i.id)?.text[uiLang] ?? i.id}</span>: <span dir="auto">{i.raw}</span></li>)}</ul></div>}
          {res.unknownIds.length > 0 && <p className="text-xs text-warning">{ar ? `${res.unknownIds.length} معرّف غير معروف اتجاهل` : `${res.unknownIds.length} unknown IDs ignored`}</p>}
          <div className="flex gap-2"><Button size="sm" data-testid="reimport-apply" disabled={!res.answered} onClick={() => { onApply(res.answers, false); toast.success(ar ? `اتطبقت ${newCount} إجابة جديدة` : `Applied ${newCount} new answers`); setRes(null); }}>{ar ? 'تطبيق على الحقول الفاضية فقط' : 'Apply to empty fields only'}</Button>{overCount > 0 && <Button size="sm" variant="outline" data-testid="reimport-overwrite" onClick={() => { onApply(res.answers, true); toast.success(ar ? 'تم التطبيق مع استبدال الإجابات' : 'Applied, existing answers replaced'); setRes(null); }}>{ar ? 'تطبيق مع استبدال الموجود' : 'Apply & overwrite existing'}</Button>}<Button size="sm" variant="ghost" onClick={() => setRes(null)}>{ar ? 'إلغاء' : 'Discard'}</Button></div>
        </div>}
      </div>
    </div>
  );
}
