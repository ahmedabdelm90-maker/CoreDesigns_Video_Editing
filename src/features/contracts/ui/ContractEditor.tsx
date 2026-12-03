import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Eye, EyeOff, FileDown, Plus, Save, Trash2, PenLine } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Textarea, Select, Field } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Tabs } from '@/components/ui/tabs';
import { cn, uid } from '@/lib/utils';
import { DocPreview } from '../../documents/DocPreview';
import { downloadDocx, downloadPdf } from '../../documents/browser';
import type { DocModel } from '../../documents/model';
import { fileToLogo } from '../../onboarding/StepBusiness';
import { libraryClauses, renderContract } from '../generate';
import type { Clause, ContractContent, ContractSnapshot } from '../types';
import { RichClause } from './RichClause';

const KEY_LABEL: Record<string, [string, string]> = { contract_ref: ['Contract reference', 'الرقم المرجعي'], contract_date: ['Contract date', 'تاريخ العقد'], provider_name: ['Provider name', 'اسم مقدم الخدمة'], provider_legal_name: ['Provider legal name', 'الاسم القانوني لمقدم الخدمة'], provider_rep: ['Provider representative', 'ممثل مقدم الخدمة'], business_name: ['Brand name', 'اسم البراند'], legal_name: ['Client legal name', 'الاسم القانوني للعميل'], signatory_name: ['Client signatory', 'المفوّض بالتوقيع من العميل'], client_name: ['Client contact', 'جهة اتصال العميل'], client_phone: ['Client phone', 'هاتف العميل'], client_email: ['Client email', 'بريد العميل'], client_address: ['Client address', 'عنوان العميل'], start_date: ['Start date', 'تاريخ البداية'], end_date: ['End date', 'تاريخ النهاية'], duration: ['Duration', 'المدة'], total_value: ['Total fixed value (needs duration & fees)', 'إجمالي القيمة الثابتة (محتاج مدة وأتعاب)'], governing_law: ['Governing law', 'القانون الواجب التطبيق'], jurisdiction: ['Dispute forum', 'جهة تسوية المنازعات'] };

export function ExportBar({ doc, name, disabled }: { doc: DocModel; name: string; disabled?: boolean }) {
  const [busy, setBusy] = useState<string | null>(null); const ar = doc.lang === 'ar';
  const go = async (k: 'pdf' | 'docx') => { setBusy(k); try { await (k === 'pdf' ? downloadPdf : downloadDocx)(doc, name); toast.success(ar ? 'تم تجهيز الملف' : 'File ready'); } catch { toast.error(ar ? 'تعذر إنشاء الملف' : 'Could not generate the file'); } finally { setBusy(null); } };
  return <div className="flex gap-1.5"><Button size="sm" variant="outline" disabled={disabled || !!busy} onClick={() => go('docx')} data-testid="export-contract-docx"><FileDown size={13} />Word</Button><Button size="sm" variant="outline" disabled={disabled || !!busy} onClick={() => go('pdf')} data-testid="export-contract-pdf"><FileDown size={13} />PDF</Button></div>;
}

/** Split-screen contract editor: clauses + rich text on one side, the exact document (same model as DOCX/PDF) on the other. */
export function ContractEditor({ content, onChange, snapshot, readOnly, onSaveTemplate, bar }: { content: ContractContent; onChange: (c: ContractContent) => void; snapshot: ContractSnapshot; readOnly?: boolean; onSaveTemplate?: (name: string) => void; bar?: React.ReactNode }) {
  const lang = content.lang; const ar = lang === 'ar'; const [tab, setTab] = useState<'clauses' | 'details' | 'terms'>('clauses'); const [sel, setSel] = useState<string>(content.clauses.find((c) => !c.front)?.id ?? content.clauses[0]?.id); const [showPrev, setShowPrev] = useState(true); const [tn, setTn] = useState(''); const logoRef = useRef<HTMLInputElement>(null);
  const sorted = useMemo(() => [...content.clauses].sort((a, b) => a.order - b.order), [content.clauses]);
  const dContent = useDeferredValue(content); const rendered = useMemo(() => renderContract(dContent, snapshot), [dContent, snapshot]);
  const cur = content.clauses.find((c) => c.id === sel);
  const setC = (p: Partial<ContractContent>) => onChange({ ...content, ...p });
  const upd = (id: string, p: Partial<Clause>) => setC({ clauses: content.clauses.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const move = (id: string, dir: -1 | 1) => { const i = sorted.findIndex((c) => c.id === id); const j = i + dir; if (j < 0 || j >= sorted.length) return; const a = sorted[i], b = sorted[j]; setC({ clauses: content.clauses.map((c) => (c.id === a.id ? { ...c, order: b.order } : c.id === b.id ? { ...c, order: a.order } : c)) }); };
  const missingKeys = content.clauses.filter((c) => c.enabled).length ? rendered.missing : [];
  const missingLib = libraryClauses(content.type, lang).filter((l) => !content.clauses.some((c) => c.key === l.key));
  const addClause = (v: string) => { if (!v) return; const order = Math.max(0, ...content.clauses.map((c) => c.order)) + 1; let c: Clause; if (v === '__custom') c = { id: uid('cl'), key: 'custom', title: ar ? 'بند جديد' : 'New clause', body: { type: 'doc', content: [{ type: 'paragraph' }] }, enabled: true, order }; else { const l = missingLib.find((x) => x.key === v)!; c = { ...l, id: uid('cl'), order }; } setC({ clauses: [...content.clauses, c] }); setSel(c.id); };
  const setVar = (k: string, v: string) => setC({ vars: { ...content.vars, [k]: v } });
  const V = (k: string, label: string, o: { area?: boolean; ph?: string; num?: boolean } = {}) => <Field label={label} htmlFor={`cv-${k}`}>{o.area ? <Textarea id={`cv-${k}`} dir="auto" disabled={readOnly} value={content.vars[k] ?? ''} placeholder={o.ph} onChange={(e) => setVar(k, e.target.value)} /> : <Input id={`cv-${k}`} dir="auto" disabled={readOnly} type={o.num ? 'number' : 'text'} className={o.num ? 'num' : undefined} value={content.vars[k] ?? ''} placeholder={o.ph} onChange={(e) => setVar(k, e.target.value)} />}</Field>;
  return (
    <div className="space-y-3" data-testid="contract-editor">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs className="flex-1" value={tab} onChange={(v) => setTab(v as typeof tab)} items={[{ value: 'clauses', label: ar ? 'البنود' : 'Clauses', count: content.clauses.filter((c) => c.enabled).length }, { value: 'details', label: ar ? 'البيانات والترويسة' : 'Details & header' }, { value: 'terms', label: ar ? 'الشروط والمتغيرات' : 'Terms & variables' }]} />
        <Button size="sm" variant={showPrev ? 'primary' : 'outline'} onClick={() => setShowPrev(!showPrev)} data-testid="toggle-split"><Eye size={13} />{ar ? 'المعاينة' : 'Preview'}</Button>
        <ExportBar doc={rendered.doc} name={content.ref || content.name} />{bar}
      </div>
      {(missingKeys.length > 0 || rendered.unknown.length > 0) && <div className="rounded-btn border border-warning/50 bg-warning/5 p-2 text-xs" data-testid="contract-warnings"><p className="mb-1 flex items-center gap-1 font-medium"><AlertTriangle size={13} />{ar ? 'بيانات ناقصة بتظهر كفراغ (________) — لازم تتراجع قبل الاعتماد:' : 'Missing data shows as a blank (________) — review before approval:'}</p><div className="flex flex-wrap gap-1">{missingKeys.map((k) => <Badge key={k} tone="warning">{(KEY_LABEL[k] ?? [k, k])[ar ? 1 : 0]}</Badge>)}{rendered.unknown.map((k) => <Badge key={k} tone="danger">{`{{${k}}}`} {ar ? 'غير معروف' : 'unknown'}</Badge>)}</div></div>}
      <p className="text-[11px] text-muted"><PenLine size={11} className="me-1 inline" />{ar ? 'مسودة قالبية قابلة للتعديل بالكامل — مش استشارة قانونية. لازم تتراجع من متخصص قانوني قبل التوقيع.' : 'An editable template draft — not legal advice. It must be reviewed by a qualified legal professional before signing.'}</p>
      <div className={cn('grid gap-3', showPrev && 'xl:grid-cols-2')}>
        <div className="min-w-0 space-y-3">
          {tab === 'clauses' && <div className="grid gap-3 lg:grid-cols-[230px_1fr]">
            <div className="space-y-1" role="list" aria-label={ar ? 'قائمة البنود' : 'Clause list'}>
              {sorted.map((c) => (<div key={c.id} role="listitem" data-clause={c.key} className={cn('flex items-center gap-0.5 rounded-btn border px-1 py-0.5 text-[13px]', sel === c.id ? 'border-brand bg-primary-soft/30' : 'border-line', !c.enabled && 'opacity-50')}>
                <button type="button" className="min-w-0 flex-1 truncate px-1 text-start" onClick={() => setSel(c.id)}>{c.title}</button>
                <button type="button" aria-label={ar ? 'أعلى' : 'Move up'} disabled={readOnly} onClick={() => move(c.id, -1)} className="p-1 text-muted hover:text-ink"><ArrowUp size={12} /></button><button type="button" aria-label={ar ? 'أسفل' : 'Move down'} disabled={readOnly} onClick={() => move(c.id, 1)} className="p-1 text-muted hover:text-ink"><ArrowDown size={12} /></button>
                <button type="button" aria-label={c.enabled ? (ar ? 'إخفاء من العقد' : 'Exclude') : (ar ? 'تضمين' : 'Include')} disabled={readOnly} onClick={() => upd(c.id, { enabled: !c.enabled })} className="p-1 text-muted hover:text-ink">{c.enabled ? <Eye size={12} /> : <EyeOff size={12} />}</button>
                <button type="button" aria-label={ar ? 'حذف' : 'Remove'} disabled={readOnly} data-testid={`rm-clause-${c.key}`} onClick={() => { setC({ clauses: content.clauses.filter((x) => x.id !== c.id) }); if (sel === c.id) setSel(sorted.find((x) => x.id !== c.id)?.id ?? ''); }} className="p-1 text-muted hover:text-danger"><Trash2 size={12} /></button></div>))}
              {!readOnly && <Select aria-label={ar ? 'إضافة بند' : 'Add clause'} data-testid="add-clause" className="h-8" value="" onChange={(e) => addClause(e.target.value)}><option value="">+ {ar ? 'إضافة بند / شرط…' : 'Add clause / condition…'}</option><option value="__custom">{ar ? 'بند مخصص' : 'Custom clause'}</option>{missingLib.map((l) => <option key={l.key} value={l.key}>{l.title}</option>)}</Select>}
            </div>
            <div className="min-w-0">{cur ? <div className="space-y-2" data-testid="clause-editor">
              <Field label={ar ? 'عنوان البند' : 'Clause heading'} htmlFor="cl-title"><Input id="cl-title" dir="auto" disabled={readOnly} value={cur.title} onChange={(e) => upd(cur.id, { title: e.target.value })} /></Field>
              <RichClause key={cur.id} clauseId={cur.id} value={cur.body} lang={lang} readOnly={readOnly} onChange={(b) => upd(cur.id, { body: b })} />
              {cur.auto && <p className="text-xs text-muted">{ar ? 'البند ده بيعرض كمان جداول/بيانات مولّدة من الاتفاق المعتمد (الخدمات، الأتعاب، الدفعات، التوقيعات…) — بتتحدّث تلقائيًا لحد الاعتماد.' : 'This clause also shows tables / data generated from the agreement (services, fees, payments, signatures…) — they update automatically until approval.'}</p>}
            </div> : <p className="text-sm text-muted">{ar ? 'اختار بند للتعديل.' : 'Select a clause to edit.'}</p>}</div>
          </div>}
          {tab === 'details' && <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2"><Field label={ar ? 'اسم العقد' : 'Contract name'} htmlFor="cd-name"><Input id="cd-name" dir="auto" disabled={readOnly} value={content.name} onChange={(e) => setC({ name: e.target.value })} /></Field><Field label={ar ? 'الرقم المرجعي' : 'Reference no.'} htmlFor="cd-ref"><Input id="cd-ref" dir="ltr" disabled={readOnly} value={content.ref} onChange={(e) => setC({ ref: e.target.value })} /></Field>
              <Field label={ar ? 'تاريخ العقد' : 'Contract date'} htmlFor="cd-date"><Input id="cd-date" type="date" disabled={readOnly} value={content.date} onChange={(e) => setC({ date: e.target.value })} /></Field><span />
              <Field label={ar ? 'بداية العقد' : 'Start date'} htmlFor="cd-start"><Input id="cd-start" type="date" disabled={readOnly} value={content.startDate} onChange={(e) => setC({ startDate: e.target.value })} /></Field><Field label={ar ? 'نهاية العقد' : 'End date'} htmlFor="cd-end"><Input id="cd-end" type="date" disabled={readOnly} value={content.endDate} onChange={(e) => setC({ endDate: e.target.value })} /></Field></div>
            <Switch checked={content.includeAppendix} onChange={(v) => setC({ includeAppendix: v })} label={ar ? 'تضمين ملحق نطاق العمل' : 'Include the Scope of Work appendix'} />
            <div className="grid gap-3 sm:grid-cols-2"><Field label={ar ? 'نص الترويسة (Header)' : 'Header text'} htmlFor="cd-h"><Input id="cd-h" dir="auto" disabled={readOnly} value={content.header.text} onChange={(e) => setC({ header: { ...content.header, text: e.target.value } })} /></Field><Field label={ar ? 'سطر فرعي للترويسة' : 'Header sub-line'} htmlFor="cd-hs"><Input id="cd-hs" dir="auto" disabled={readOnly} value={content.header.sub} onChange={(e) => setC({ header: { ...content.header, sub: e.target.value } })} /></Field>
              <Field label={ar ? 'نص التذييل (Footer)' : 'Footer text'} htmlFor="cd-f"><Input id="cd-f" dir="auto" disabled={readOnly} value={content.footer.text} onChange={(e) => setC({ footer: { ...content.footer, text: e.target.value } })} /></Field><div className="flex items-end pb-1"><Switch checked={content.footer.pageNumbers} onChange={(v) => setC({ footer: { ...content.footer, pageNumbers: v } })} label={ar ? 'ترقيم الصفحات' : 'Page numbers'} /></div></div>
            <div className="flex items-center gap-3"><div className="grid h-14 w-24 place-items-center overflow-hidden rounded-btn border border-dashed border-line bg-surface2">{content.header.logo ? <img src={content.header.logo} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-[11px] text-muted">{ar ? 'بدون لوجو' : 'No logo'}</span>}</div>
              <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" data-testid="contract-logo-file" onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { setC({ header: { ...content.header, logo: await fileToLogo(f) } }); } catch { /* not an image */ } }} /><Button size="sm" variant="outline" disabled={readOnly} onClick={() => logoRef.current?.click()}>{ar ? 'رفع لوجو للعقد' : 'Upload contract logo'}</Button>{content.header.logo && <Button size="sm" variant="ghost" disabled={readOnly} onClick={() => setC({ header: { ...content.header, logo: undefined } })}>{ar ? 'إزالة' : 'Remove'}</Button>}</div>
          </div>}
          {tab === 'terms' && <div className="space-y-3">
            <p className="text-xs text-muted">{ar ? 'القيم دي بتتحط مكان المتغيرات في البنود. القانون الواجب التطبيق وجهة التقاضي مش بيتولّدوا — لازم تكتبهم بنفسك.' : 'These values fill the placeholders in the clauses. Governing law and dispute forum are never generated — enter them yourself.'}</p>
            <div className="grid gap-3 sm:grid-cols-3">{V('notice_days', ar ? 'مهلة الإخطار بالإنهاء (أيام)' : 'Termination notice (days)', { num: true })}{V('cure_days', ar ? 'مهلة تصحيح الإخلال (أيام)' : 'Breach cure period (days)', { num: true })}{V('acceptance_days', ar ? 'مدة القبول الضمني (أيام)' : 'Deemed acceptance (days)', { num: true })}</div>
            <div className="grid gap-3 sm:grid-cols-2">{V('governing_law', ar ? 'القانون الواجب التطبيق' : 'Governing law', { ph: ar ? 'مثال: جمهورية مصر العربية' : 'e.g. the laws of …' })}{V('jurisdiction', ar ? 'جهة تسوية المنازعات' : 'Dispute resolution forum', { ph: ar ? 'مثال: المحاكم المختصة في …' : 'e.g. the competent courts of …' })}</div>
            {V('approval_text', ar ? 'تفاصيل إضافية لآلية الاعتماد' : 'Additional approval details', { area: true })}{V('additional_terms', ar ? 'شروط إضافية (تتحط في بند "شروط إضافية")' : 'Additional conditions (used in the "Additional conditions" clause)', { area: true })}{V('renewal_text', ar ? 'نص التجديد (فاضي = النص الافتراضي)' : 'Renewal text (empty = default)', { area: true })}
          </div>}
          {onSaveTemplate && !readOnly && <div className="flex items-center gap-1.5 border-t border-line pt-2"><Input className="w-52" placeholder={ar ? 'اسم قالب العقد' : 'Contract template name'} aria-label={ar ? 'اسم قالب العقد' : 'Contract template name'} value={tn} onChange={(e) => setTn(e.target.value)} /><Button size="sm" variant="outline" disabled={!tn.trim()} data-testid="save-contract-template" onClick={() => { onSaveTemplate(tn.trim()); setTn(''); toast.success(ar ? 'اتحفظ قالب العقد' : 'Contract template saved'); }}><Save size={13} />{ar ? 'حفظ كقالب' : 'Save as template'}</Button></div>}
        </div>
        {showPrev && <div className="max-h-[78vh] min-w-0 overflow-auto rounded-card bg-surface2 p-2" data-testid="contract-preview"><DocPreview doc={rendered.doc} /></div>}
      </div>
    </div>
  );
}
