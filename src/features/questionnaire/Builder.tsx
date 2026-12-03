import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Pencil, Plus, Trash2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Textarea, Select, Field } from '@/components/ui/input';
import { Modal, ConfirmDialog } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/misc';
import { cn } from '@/lib/utils';
import { DocPreview } from '../documents/DocPreview';
import { addQuestion, addSection, deleteQuestion, deleteSection, duplicateQuestion, generateQuestionnaire, moveQuestion, moveSection, updateQuestion, updateSection } from './generate';
import { questionnaireDoc, typeLabel } from './export';
import type { Col, Opt, QTemplate, Question, QType } from './types';

const TYPES: QType[] = ['shortText', 'longText', 'number', 'currency', 'date', 'singleChoice', 'multiChoice', 'yesNo', 'url', 'table', 'repeatable'];
const targetLabel = (q: Question, ar: boolean) => (q.target.kind === 'brief' ? (ar ? `حقل البريف: ${q.target.key}` : `Brief field: ${q.target.key}`) : q.target.kind === 'extra' ? (ar ? 'إجابة إضافية في البريف' : 'Extra brief answer') : q.target.kind === 'competitor' ? (ar ? 'المنافسين' : 'Competitors') : q.target.kind === 'contact' ? (ar ? 'جهة اتصال' : 'Contact') : q.target.kind === 'legal' ? (ar ? 'بيانات قانونية' : 'Legal profile') : (ar ? 'الجمهور' : 'Audience'));

function QuestionEditor({ q, t, onSave, onClose, lang }: { q: Question; t: QTemplate; onSave: (p: Partial<Question>) => void; onClose: () => void; lang: 'ar' | 'en' }) {
  const ar = lang === 'ar'; const [d, setD] = useState<Question>(q); const set = (p: Partial<Question>) => setD((x) => ({ ...x, ...p }));
  const choice = d.type === 'singleChoice' || d.type === 'multiChoice'; const tbl = d.type === 'table' || d.type === 'repeatable';
  const opts: Opt[] = d.options ?? []; const cols: Col[] = d.columns ?? [];
  const bilingual = (k: 'text' | 'help' | 'example', label: string, area = false) => (
    <div className="grid gap-2 sm:grid-cols-2"><Field label={`${label} (AR)`}>{area ? <Textarea dir="rtl" value={d[k]?.ar ?? ''} onChange={(e) => set({ [k]: { en: d[k]?.en ?? '', ar: e.target.value } })} /> : <Input dir="rtl" value={d[k]?.ar ?? ''} onChange={(e) => set({ [k]: { en: d[k]?.en ?? '', ar: e.target.value } })} />}</Field>
      <Field label={`${label} (EN)`}>{area ? <Textarea dir="ltr" value={d[k]?.en ?? ''} onChange={(e) => set({ [k]: { ar: d[k]?.ar ?? '', en: e.target.value } })} /> : <Input dir="ltr" value={d[k]?.en ?? ''} onChange={(e) => set({ [k]: { ar: d[k]?.ar ?? '', en: e.target.value } })} />}</Field></div>);
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={ar ? 'تعديل السؤال' : 'Edit question'} wide footer={<><Button variant="ghost" onClick={onClose}>{ar ? 'إلغاء' : 'Cancel'}</Button><Button data-testid="q-save" disabled={!d.text.ar.trim() && !d.text.en.trim()} onClick={() => { onSave(d); onClose(); }}>{ar ? 'حفظ' : 'Save'}</Button></>}>
      <div className="space-y-3">
        {bilingual('text', ar ? 'نص السؤال' : 'Question')}{bilingual('help', ar ? 'نص توضيحي' : 'Help text', true)}{bilingual('example', ar ? 'مثال للإجابة' : 'Answer example')}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={ar ? 'نوع الإجابة' : 'Answer type'}><Select value={d.type} onChange={(e) => set({ type: e.target.value as QType })}>{TYPES.map((x) => <option key={x} value={x}>{typeLabel(x, ar)}</option>)}</Select></Field>
          <Field label={ar ? 'القسم' : 'Section'}><Select value={d.section} onChange={(e) => set({ section: e.target.value })}>{t.sections.map((s) => <option key={s.id} value={s.id}>{s.title[lang]}</option>)}</Select></Field>
          <div className="flex items-end gap-4 pb-1"><Switch checked={d.required} onChange={(v) => set({ required: v })} label={ar ? 'إجباري' : 'Required'} /></div>
        </div>
        {choice && <Field label={ar ? 'الخيارات' : 'Options'}><div className="space-y-1.5">{opts.map((o, i) => <div key={i} className="flex gap-1.5"><Input dir="rtl" placeholder="AR" value={o.ar} onChange={(e) => set({ options: opts.map((x, j) => (j === i ? { ...x, ar: e.target.value } : x)) })} /><Input dir="ltr" placeholder="EN" value={o.en} onChange={(e) => set({ options: opts.map((x, j) => (j === i ? { ...x, en: e.target.value, value: x.value || e.target.value.toLowerCase().replace(/\W+/g, '_') } : x)) })} /><Button variant="ghost" size="icon" aria-label="remove" onClick={() => set({ options: opts.filter((_, j) => j !== i) })}><Trash2 size={14} /></Button></div>)}<Button variant="outline" size="sm" onClick={() => set({ options: [...opts, { value: `opt_${opts.length + 1}`, en: '', ar: '' }] })}><Plus size={13} />{ar ? 'خيار' : 'Option'}</Button></div></Field>}
        {tbl && <Field label={ar ? 'أعمدة الجدول' : 'Table columns'}><div className="space-y-1.5">{cols.map((c, i) => <div key={i} className="flex gap-1.5"><Input dir="rtl" placeholder="AR" value={c.ar} onChange={(e) => set({ columns: cols.map((x, j) => (j === i ? { ...x, ar: e.target.value } : x)) })} /><Input dir="ltr" placeholder="EN" value={c.en} onChange={(e) => set({ columns: cols.map((x, j) => (j === i ? { ...x, en: e.target.value, key: x.key || e.target.value.toLowerCase().replace(/\W+/g, '_') } : x)) })} /><Button variant="ghost" size="icon" aria-label="remove" onClick={() => set({ columns: cols.filter((_, j) => j !== i) })}><Trash2 size={14} /></Button></div>)}<Button variant="outline" size="sm" onClick={() => set({ columns: [...cols, { key: `col_${cols.length + 1}`, en: '', ar: '' }] })}><Plus size={13} />{ar ? 'عمود' : 'Column'}</Button></div></Field>}
        <p className="rounded-btn bg-surface2 p-2 text-xs text-muted">{ar ? 'بتتسجل الإجابة في: ' : 'The answer is stored in: '}<b className="text-ink">{targetLabel(d, ar)}</b>{d.services?.length ? <> · {ar ? 'بتظهر فقط مع الخدمات المرتبطة' : 'asked only for related services'}</> : null}</p>
      </div>
    </Modal>);
}

/** Dedicated questionnaire builder: sections + questions of one template, with live preview. Edits never touch the built-in default (save as a new template). */
export function Builder({ template, onChange, lang, serviceIds, onSaveTemplate, businessType }: { template: QTemplate; onChange: (t: QTemplate) => void; lang: 'ar' | 'en'; serviceIds: string[]; onSaveTemplate?: (name: string) => void; businessType?: string }) {
  const ar = lang === 'ar'; const [edit, setEdit] = useState<string | null>(null); const [prev, setPrev] = useState(false); const [del, setDel] = useState<{ q?: string; s?: string } | null>(null); const [name, setName] = useState(''); const [open, setOpen] = useState<string | null>(null);
  const secs = useMemo(() => [...template.sections].sort((a, b) => a.order - b.order), [template.sections]);
  const gen = useMemo(() => generateQuestionnaire(template, { serviceIds, businessType, known: {}, mode: 'all' }), [template, serviceIds, businessType]);
  const doc = useMemo(() => questionnaireDoc(gen, { lang, title: template.name, templateId: template.id, mode: 'all' }), [gen, lang, template]);
  const eq = edit ? template.questions.find((x) => x.id === edit) : undefined;
  return (
    <div className="space-y-3" data-testid="q-builder">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => onChange(addSection(template, { en: 'New section', ar: 'قسم جديد' }))} data-testid="add-section"><Plus size={13} />{ar ? 'قسم جديد' : 'New section'}</Button>
        <Button size="sm" variant={prev ? 'primary' : 'outline'} onClick={() => setPrev(!prev)} data-testid="toggle-preview"><Eye size={13} />{ar ? 'معاينة الاستبيان' : 'Preview'}</Button>
        <span className="text-xs text-muted">{ar ? `${gen.reduce((n, s) => n + s.questions.length, 0)} سؤال في الاستبيان الحالي` : `${gen.reduce((n, s) => n + s.questions.length, 0)} questions in the current questionnaire`}</span>
        {onSaveTemplate && <div className="ms-auto flex items-center gap-1.5"><Input className="w-44" placeholder={ar ? 'اسم القالب' : 'Template name'} value={name} onChange={(e) => setName(e.target.value)} aria-label={ar ? 'اسم القالب' : 'Template name'} /><Button size="sm" disabled={!name.trim()} data-testid="save-template" onClick={() => { onSaveTemplate(name.trim()); setName(''); toast.success(ar ? 'تم حفظ القالب' : 'Template saved'); }}><Save size={13} />{ar ? 'حفظ كقالب' : 'Save as template'}</Button></div>}
      </div>
      <div className={cn('grid gap-3', prev && 'lg:grid-cols-2')}>
        <div className="space-y-2">
          {secs.map((s, si) => { const qs = template.questions.filter((q) => q.section === s.id).sort((a, b) => a.order - b.order); const isOpen = open === s.id;
            return (<div key={s.id} className={cn('rounded-card border border-line', s.hidden && 'opacity-60')} data-section={s.id}>
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button type="button" className="flex flex-1 items-center gap-2 text-start" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)}><span className="text-sm font-semibold">{s.title[lang]}</span><Badge tone="neutral">{qs.length}</Badge>{s.hidden && <Badge tone="warning">{ar ? 'مخفي' : 'Hidden'}</Badge>}</button>
                <Button variant="ghost" size="icon" aria-label={ar ? 'أعلى' : 'Up'} disabled={si === 0} onClick={() => onChange(moveSection(template, s.id, -1))}><ArrowUp size={14} /></Button>
                <Button variant="ghost" size="icon" aria-label={ar ? 'أسفل' : 'Down'} disabled={si === secs.length - 1} onClick={() => onChange(moveSection(template, s.id, 1))}><ArrowDown size={14} /></Button>
                <Button variant="ghost" size="icon" aria-label={ar ? 'إخفاء/إظهار القسم' : 'Hide / show section'} onClick={() => onChange(updateSection(template, s.id, { hidden: !s.hidden }))}>{s.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</Button>
                <Button variant="ghost" size="icon" aria-label={ar ? 'حذف القسم' : 'Delete section'} onClick={() => setDel({ s: s.id })}><Trash2 size={14} /></Button>
              </div>
              {isOpen && <div className="space-y-1 border-t border-line p-2">
                <div className="grid gap-1.5 sm:grid-cols-2"><Input dir="rtl" aria-label="AR" value={s.title.ar} onChange={(e) => onChange(updateSection(template, s.id, { title: { ...s.title, ar: e.target.value } }))} /><Input dir="ltr" aria-label="EN" value={s.title.en} onChange={(e) => onChange(updateSection(template, s.id, { title: { ...s.title, en: e.target.value } }))} /></div>
                {qs.map((q, qi) => (<div key={q.id} className={cn('flex items-center gap-1 rounded-btn px-1.5 py-1 hover:bg-surface2', q.hidden && 'opacity-50')} data-qrow={q.id}>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{q.text[lang]}{q.required && <span className="text-danger"> *</span>}</span><span className="block truncate text-[11px] text-muted">{typeLabel(q.type, ar)}{q.services?.length ? ` · ${ar ? 'خاص بخدمات' : 'service-specific'}` : ''}{q.custom ? ` · ${ar ? 'مخصص' : 'custom'}` : ''}</span></span>
                  <Button variant="ghost" size="icon" aria-label={ar ? 'أعلى' : 'Up'} disabled={qi === 0} onClick={() => onChange(moveQuestion(template, q.id, -1))}><ArrowUp size={13} /></Button>
                  <Button variant="ghost" size="icon" aria-label={ar ? 'أسفل' : 'Down'} disabled={qi === qs.length - 1} onClick={() => onChange(moveQuestion(template, q.id, 1))}><ArrowDown size={13} /></Button>
                  <Button variant="ghost" size="icon" aria-label={q.required ? (ar ? 'جعله اختياري' : 'Make optional') : (ar ? 'جعله إجباري' : 'Make required')} title={q.required ? (ar ? 'إجباري' : 'Required') : (ar ? 'اختياري' : 'Optional')} onClick={() => onChange(updateQuestion(template, q.id, { required: !q.required }))}><span className={cn('text-base font-bold', q.required ? 'text-danger' : 'text-muted')}>*</span></Button>
                  <Button variant="ghost" size="icon" aria-label={q.hidden ? (ar ? 'إظهار' : 'Show') : (ar ? 'إخفاء' : 'Hide')} onClick={() => onChange(updateQuestion(template, q.id, { hidden: !q.hidden }))}>{q.hidden ? <EyeOff size={13} /> : <Eye size={13} />}</Button>
                  <Button variant="ghost" size="icon" aria-label={ar ? 'تعديل' : 'Edit'} data-testid={`q-edit-${q.id}`} onClick={() => setEdit(q.id)}><Pencil size={13} /></Button>
                  <Button variant="ghost" size="icon" aria-label={ar ? 'نسخ' : 'Duplicate'} onClick={() => onChange(duplicateQuestion(template, q.id))}><Copy size={13} /></Button>
                  <Button variant="ghost" size="icon" aria-label={ar ? 'حذف' : 'Delete'} onClick={() => setDel({ q: q.id })}><Trash2 size={13} /></Button>
                </div>))}
                <Button variant="outline" size="sm" data-testid={`add-q-${s.id}`} onClick={() => { const t2 = addQuestion(template, s.id); onChange(t2); setEdit(t2.questions[t2.questions.length - 1].id); }}><Plus size={13} />{ar ? 'سؤال مخصص' : 'Custom question'}</Button>
              </div>}
            </div>); })}
        </div>
        {prev && <div className="max-h-[70vh] overflow-auto rounded-card bg-surface2 p-2"><DocPreview doc={doc} /></div>}
      </div>
      {eq && <QuestionEditor key={eq.id} q={eq} t={template} lang={lang} onClose={() => setEdit(null)} onSave={(p) => onChange(updateQuestion(template, eq.id, p))} />}
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={del?.s ? (ar ? 'حذف القسم وأسئلته؟' : 'Delete section and its questions?') : (ar ? 'حذف السؤال؟' : 'Delete question?')} confirmLabel={ar ? 'حذف' : 'Delete'} onConfirm={() => { if (del?.q) onChange(deleteQuestion(template, del.q)); if (del?.s) onChange(deleteSection(template, del.s)); setDel(null); }} />
    </div>
  );
}
