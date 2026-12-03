import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea, Field } from '@/components/ui/input';
import { cn, uid } from '@/lib/utils';
import { useData } from '@/stores/dataStore';
import { FREQUENCIES, defaultScope, supportsPlatforms, type ScopeOfWork } from '../agreements/services';
import { OPTIONS } from '@/lib/options';
import type { ServiceDraft } from './model';

const lines = (a: string[]) => a.join('\n'); const toLines = (s: string) => s.split(/\r?\n/);
export function LinesField({ label, value, onChange, rows = 3, id }: { label: string; value: string[]; onChange: (v: string[]) => void; rows?: number; id: string }) {
  return <Field label={label} htmlFor={id}><Textarea id={id} rows={rows} dir="auto" value={lines(value)} onChange={(e) => onChange(toLines(e.target.value))} onBlur={(e) => onChange(toLines(e.target.value).map((x) => x.trim()).filter(Boolean))} /></Field>;
}
/** Editor for one service's scope of work. Every part of the proposed scope is editable before approval. */
export function ScopeEditor({ svc, onChange, lang, team }: { svc: ServiceDraft; onChange: (s: ServiceDraft) => void; lang: 'ar' | 'en'; team: { id: string; name: unknown }[] }) {
  const ar = lang === 'ar'; const sc = svc.scope; const set = (p: Partial<ScopeOfWork>) => onChange({ ...svc, scope: { ...sc, ...p } }); const [adv, setAdv] = useState(false); const id = (k: string) => `sc-${svc.id}-${k}`;
  const templates = useData((s) => s.db.scopeTemplates).filter((t) => t.serviceId === svc.serviceId); const create = useData((s) => s.create); const [tn, setTn] = useState('');
  const nm = (m: { name: unknown }) => (typeof m.name === 'string' ? m.name : (m.name as { ar: string; en: string })[lang]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => { onChange({ ...svc, scope: defaultScope({ id: svc.serviceId, categoryId: svc.categoryId, name: svc.name }, ar) }); toast.success(ar ? 'اتعاد ضبط النطاق للقالب الافتراضي' : 'Scope reset to the default template'); }}><RotateCcw size={13} />{ar ? 'إعادة للافتراضي' : 'Reset to default'}</Button>
        {templates.length > 0 && <Select aria-label={ar ? 'تطبيق قالب محفوظ' : 'Apply saved template'} className="h-8 w-52" value="" onChange={(e) => { const t = templates.find((x) => x.id === e.target.value); if (t) onChange({ ...svc, scope: JSON.parse(JSON.stringify(t.scope)) as ScopeOfWork }); }}><option value="">{ar ? 'تطبيق قالب محفوظ…' : 'Apply saved template…'}</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}
        <div className="ms-auto flex items-center gap-1.5"><Input className="h-8 w-40" aria-label={ar ? 'اسم القالب' : 'Template name'} placeholder={ar ? 'اسم القالب' : 'Template name'} value={tn} onChange={(e) => setTn(e.target.value)} /><Button size="sm" variant="outline" disabled={!tn.trim()} data-testid={`save-scope-${svc.id}`} onClick={() => { create('scopeTemplates', { name: tn.trim(), serviceId: svc.serviceId, scope: sc } as never); setTn(''); toast.success(ar ? 'اتحفظ قالب النطاق لعملاء المستقبل' : 'Scope template saved for future clients'); }}><Save size={13} />{ar ? 'حفظ كقالب' : 'Save as template'}</Button></div>
      </div>
      <Field label={ar ? 'وصف الخدمة' : 'Service description'} htmlFor={id('desc')}><Textarea id={id('desc')} dir="auto" value={sc.description} onChange={(e) => set({ description: e.target.value })} /></Field>
      <div className="rounded-card border border-line p-2.5"><p className="mb-1.5 text-[13px] font-medium">{ar ? 'المخرجات والكميات والجدول الزمني' : 'Deliverables, quantities & schedule'}</p>
        <div className="space-y-1.5">{sc.deliverables.map((d, i) => <div key={d.id} className="grid grid-cols-[1fr_88px_130px_32px] gap-1.5"><Input aria-label={ar ? 'المخرج' : 'Deliverable'} dir="auto" value={d.name} onChange={(e) => set({ deliverables: sc.deliverables.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} /><Input aria-label={ar ? 'الكمية' : 'Quantity'} type="number" min={0} className="num" placeholder={ar ? 'كمية' : 'Qty'} value={d.qty ?? ''} onChange={(e) => set({ deliverables: sc.deliverables.map((x, j) => (j === i ? { ...x, qty: e.target.value === '' ? null : Number(e.target.value) } : x)) })} /><Select aria-label={ar ? 'التكرار' : 'Frequency'} value={d.frequency} onChange={(e) => set({ deliverables: sc.deliverables.map((x, j) => (j === i ? { ...x, frequency: e.target.value } : x)) })}>{FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{ar ? f.ar : f.en}</option>)}</Select><Button variant="ghost" size="icon" aria-label={ar ? 'حذف' : 'Remove'} onClick={() => set({ deliverables: sc.deliverables.filter((_, j) => j !== i) })}><Trash2 size={14} /></Button></div>)}
          <Button size="sm" variant="outline" onClick={() => set({ deliverables: [...sc.deliverables, { id: uid('d'), name: '', qty: null, frequency: 'monthly' }] })}><Plus size={13} />{ar ? 'مخرج' : 'Deliverable'}</Button></div></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={ar ? 'تاريخ البداية' : 'Start date'} htmlFor={id('s')}><Input id={id('s')} type="date" value={sc.startDate ?? ''} onChange={(e) => set({ startDate: e.target.value || undefined })} /></Field>
        <Field label={ar ? 'تاريخ النهاية' : 'End date'} htmlFor={id('e')}><Input id={id('e')} type="date" value={sc.endDate ?? ''} onChange={(e) => set({ endDate: e.target.value || undefined })} /></Field>
        <Field label={ar ? 'عدد التعديلات المشمولة' : 'Included revisions'} htmlFor={id('r')}><Input id={id('r')} type="number" min={0} className="num" value={sc.revisions ?? ''} onChange={(e) => set({ revisions: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
      </div>
      {supportsPlatforms(svc.categoryId) && <Field label={ar ? 'المنصات المستهدفة' : 'Target platforms'}><div className="flex flex-wrap gap-1.5">{OPTIONS.platform.map((o) => { const v = String(o.value); const on = sc.platforms.includes(v); return <button key={v} type="button" aria-pressed={on} onClick={() => set({ platforms: on ? sc.platforms.filter((x) => x !== v) : [...sc.platforms, v] })} className={cn('rounded-btn border px-2.5 py-1 text-[13px]', on ? 'border-brand bg-primary-soft/50 text-brand' : 'border-line text-muted hover:text-ink')}>{ar ? (o.label as { ar: string }).ar : (o.label as { en: string }).en}</button>; })}</div></Field>}
      <Field label={ar ? 'الفريق المسؤول' : 'Assigned team'}><div className="flex flex-wrap gap-1.5">{team.map((m) => { const on = sc.assignedIds.includes(m.id); return <button key={m.id} type="button" aria-pressed={on} onClick={() => set({ assignedIds: on ? sc.assignedIds.filter((x) => x !== m.id) : [...sc.assignedIds, m.id] })} className={cn('rounded-btn border px-2.5 py-1 text-[13px]', on ? 'border-brand bg-primary-soft/50 text-brand' : 'border-line text-muted hover:text-ink')}>{nm(m)}</button>; })}{!team.length && <span className="text-xs text-muted">—</span>}</div></Field>
      <div className="grid gap-3 sm:grid-cols-2"><LinesField id={id('inc')} label={ar ? 'الأنشطة المشمولة (سطر لكل نشاط)' : 'Included activities (one per line)'} value={sc.included} onChange={(v) => set({ included: v })} /><LinesField id={id('exc')} label={ar ? 'الأنشطة المستبعدة' : 'Excluded activities'} value={sc.excluded} onChange={(v) => set({ excluded: v })} /></div>
      <button type="button" className="flex items-center gap-1 text-[13px] font-medium text-brand" aria-expanded={adv} onClick={() => setAdv(!adv)} data-testid={`scope-adv-${svc.id}`}>{adv ? <ChevronDown size={14} /> : <ChevronRight size={14} className="rtl:rotate-180" />}{ar ? 'إعدادات متقدمة (المسؤوليات، الاعتماد، التقارير…)' : 'Advanced (responsibilities, approval, reporting…)'}</button>
      {adv && <div className="space-y-3 rounded-card bg-surface2 p-3">
        <div className="grid gap-3 sm:grid-cols-2"><LinesField id={id('cr')} label={ar ? 'مسؤوليات العميل' : 'Client responsibilities'} value={sc.clientResponsibilities} onChange={(v) => set({ clientResponsibilities: v })} /><LinesField id={id('pr')} label={ar ? 'مسؤوليات مقدم الخدمة' : 'Provider responsibilities'} value={sc.providerResponsibilities} onChange={(v) => set({ providerResponsibilities: v })} /></div>
        <div className="grid gap-3 sm:grid-cols-2"><Field label={ar ? 'دورية التقارير' : 'Reporting frequency'} htmlFor={id('rep')}><Input id={id('rep')} dir="auto" value={sc.reporting} onChange={(e) => set({ reporting: e.target.value })} /></Field><Field label={ar ? 'آلية الاعتماد' : 'Approval requirements'} htmlFor={id('app')}><Input id={id('app')} dir="auto" value={sc.approval} onChange={(e) => set({ approval: e.target.value })} /></Field></div>
        <LinesField id={id('dep')} label={ar ? 'الاعتماديات (Dependencies)' : 'Dependencies'} value={sc.dependencies} onChange={(v) => set({ dependencies: v })} />
        <Field label={ar ? 'طلبات الخدمات الإضافية' : 'Additional service requests'} htmlFor={id('add')}><Textarea id={id('add')} dir="auto" value={sc.additionalRequests} onChange={(e) => set({ additionalRequests: e.target.value })} /></Field>
        <Field label={ar ? 'شروط خاصة بالخدمة' : 'Service-specific terms'} htmlFor={id('terms')}><Textarea id={id('terms')} dir="auto" value={sc.terms} onChange={(e) => set({ terms: e.target.value })} /></Field></div>}
    </div>
  );
}
export const scopeComplete = (s: ServiceDraft) => !!(s.scope.description.trim() || s.scope.deliverables.length);
export function ScopeBadge({ s, ar }: { s: ServiceDraft; ar: boolean }) { return <Badge tone={scopeComplete(s) ? 'success' : 'warning'}>{scopeComplete(s) ? (ar ? 'مكتمل' : 'Defined') : (ar ? 'ناقص' : 'Empty')}</Badge>; }
