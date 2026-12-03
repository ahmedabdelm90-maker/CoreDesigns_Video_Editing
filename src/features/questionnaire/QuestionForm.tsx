import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { Input, Textarea, Select, Field } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { hasValue } from '../brief-import/prefill';
import type { Answer, GenSection, Question } from './types';

const rows = (a: Answer): Record<string, string>[] => (Array.isArray(a) && a.length && typeof a[0] === 'object' ? (a as Record<string, string>[]) : []);
export function QuestionInput({ q, value, onChange, lang }: { q: Question; value: Answer | undefined; onChange: (v: Answer) => void; lang: 'ar' | 'en' }) {
  const ar = lang === 'ar'; const id = `qi-${q.id}`; const v = value ?? null;
  switch (q.type) {
    case 'shortText': case 'url': return <Input id={id} data-qid={q.id} value={(v as string) ?? ''} placeholder={q.example?.[lang]} dir="auto" onChange={(e) => onChange(e.target.value || null)} />;
    case 'longText': return <Textarea id={id} data-qid={q.id} value={(v as string) ?? ''} placeholder={q.example?.[lang]} dir="auto" onChange={(e) => onChange(e.target.value || null)} />;
    case 'number': case 'currency': return <Input id={id} data-qid={q.id} type="number" min={0} inputMode="decimal" value={v == null ? '' : String(v)} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} className="num max-w-xs" />;
    case 'date': return <Input id={id} data-qid={q.id} type="date" value={(v as string) ?? ''} onChange={(e) => onChange(e.target.value || null)} className="max-w-xs" />;
    case 'singleChoice': return <Select id={id} data-qid={q.id} value={(v as string) ?? ''} onChange={(e) => onChange(e.target.value || null)} className="max-w-md"><option value="">{ar ? '— اختر —' : '— choose —'}</option>{q.options?.map((o) => <option key={o.value} value={o.value}>{o[lang]}</option>)}</Select>;
    case 'multiChoice': { const cur = (Array.isArray(v) ? v : []) as string[]; return <div className="flex flex-wrap gap-1.5" data-qid={q.id}>{q.options?.map((o) => { const on = cur.includes(o.value); return <button key={o.value} type="button" aria-pressed={on} onClick={() => { const n = on ? cur.filter((x) => x !== o.value) : [...cur, o.value]; onChange(n.length ? n : null); }} className={cn('rounded-btn border px-2.5 py-1 text-[13px]', on ? 'border-brand bg-primary-soft/50 text-brand' : 'border-line text-muted hover:text-ink')}>{o[lang]}</button>; })}</div>; }
    case 'yesNo': return <div className="inline-flex gap-1.5" data-qid={q.id}>{[[true, ar ? 'نعم' : 'Yes'], [false, ar ? 'لا' : 'No']].map(([k, l]) => <button key={String(k)} type="button" aria-pressed={v === k} onClick={() => onChange(v === k ? null : (k as boolean))} className={cn('rounded-btn border px-3 py-1 text-[13px]', v === k ? 'border-brand bg-primary-soft/50 text-brand' : 'border-line text-muted hover:text-ink')}>{l as string}</button>)}</div>;
    case 'table': case 'repeatable': {
      const cols = q.columns?.length ? q.columns : [{ key: 'a', en: 'Item', ar: 'البند' }]; const rs = rows(v as Answer);
      const set = (i: number, k: string, x: string) => onChange(rs.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
      return (<div className="space-y-1.5" data-qid={q.id}>
        {rs.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm"><thead><tr>{cols.map((c) => <th key={c.key} className="px-1 pb-1 text-start text-[11px] font-medium text-muted">{c[lang]}</th>)}<th /></tr></thead><tbody>{rs.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c.key} className="p-0.5"><Input aria-label={c[lang]} dir="auto" value={r[c.key] ?? ''} onChange={(e) => set(i, c.key, e.target.value)} /></td>)}<td className="w-8"><Button variant="ghost" size="icon" aria-label={ar ? 'حذف الصف' : 'Remove row'} onClick={() => { const n = rs.filter((_, j) => j !== i); onChange(n.length ? n : null); }}><Trash2 size={14} /></Button></td></tr>)}</tbody></table></div>}
        <Button variant="outline" size="sm" onClick={() => onChange([...rs, Object.fromEntries(cols.map((c) => [c.key, '']))])}><Plus size={13} />{ar ? 'إضافة صف' : 'Add row'}</Button></div>);
    }
  }
}

/** Renders a generated questionnaire as an answerable form. Sections are collapsible (progressive disclosure) and show answered / total. */
export function QuestionForm({ sections, answers, onChange, lang, review, errors }: { sections: GenSection[]; answers: Record<string, Answer>; onChange: (id: string, v: Answer) => void; lang: 'ar' | 'en'; review?: Set<string>; errors?: Set<string> }) {
  const ar = lang === 'ar'; const [open, setOpen] = useState<Record<string, boolean>>(() => ({ [sections[0]?.id]: true }));
  return (
    <div className="space-y-2" data-testid="question-form">
      {sections.map((s) => { const done = s.questions.filter((q) => hasValue(answers[q.id])).length; const isOpen = open[s.id] ?? false; const miss = s.questions.some((q) => errors?.has(q.id));
        return (<div key={s.id} className="rounded-card border border-line" data-section={s.id}>
          <button type="button" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [s.id]: !isOpen })} className="flex w-full items-center gap-2 px-3 py-2.5 text-start">
            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} className="rtl:rotate-180" />}<span className="flex-1 text-sm font-semibold">{s.title[lang]}</span>{miss && <Badge tone="danger">{ar ? 'ناقص' : 'Missing'}</Badge>}<span className="num text-xs text-muted">{done}/{s.questions.length}</span></button>
          {isOpen && <div className="space-y-4 border-t border-line p-3">
            {s.questions.map((q) => (<Field key={q.id} htmlFor={`qi-${q.id}`} required={q.required} error={errors?.has(q.id) ? (ar ? 'مطلوب' : 'Required') : undefined} hint={q.help?.[lang]} label={<>{q.text[lang]}{review?.has(q.id) && <Badge tone="warning" className="ms-2">{ar ? 'يحتاج مراجعة' : 'Needs review'}</Badge>}</>}>
              <QuestionInput q={q} value={answers[q.id]} onChange={(v) => onChange(q.id, v)} lang={lang} /></Field>))}</div>}
        </div>); })}
    </div>
  );
}
