import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, FilePlus2, RefreshCw } from 'lucide-react';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, Field, Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useData } from '@/stores/dataStore';
import { today } from '@/lib/utils';
import { useProvider, isProviderReady } from '../agreements/store';
import { suggestType } from '../contracts/clauses';
import { buildContent } from '../contracts/generate';
import { contractRef } from '../contracts/status';
import { CONTRACT_TYPES, type ContractContent, type ContractTemplate, type ContractType } from '../contracts/types';
import { ContractEditor } from '../contracts/ui/ContractEditor';
import { snapshotFromOnboarding } from './model';
import type { StepProps } from './stepProps';

/** Contract generation is optional. Drafts are template-based (no AI) and editable; approval + signing happen later in the client's Contracts section. */
export default function StepContract({ data, setData, lang }: StepProps) {
  const ar = lang === 'ar'; const c = data.contract; const provider = useProvider(); const create = useData((s) => s.create); const contractRows = useData((s) => s.db.contracts); const refs = useMemo(() => contractRows.map((x) => x.ref as string), [contractRows]); const templates = useData((s) => s.db.contractTemplates) as unknown as (ContractTemplate & { id: string })[];
  const snap = useMemo(() => snapshotFromOnboarding(data, provider), [data, provider]); const [confirm, setConfirm] = useState(false);
  const type = (c.content?.type ?? c.type) as ContractType;
  const set = (p: Partial<typeof c>) => setData((d) => ({ ...d, contract: { ...d.contract, ...p } }));
  const generate = (t: ContractType = c.type, l: 'ar' | 'en' = c.lang) => { const ref = c.ref || contractRef(t, refs); const content = buildContent(snap, { type: t, lang: l, ref, date: today(), startDate: data.financial.startDate, endDate: data.financial.endDate }); set({ content, ref, type: t, lang: l }); };
  const fromTemplate = (id: string) => { const t = templates.find((x) => x.id === id); if (!t) return; const base = buildContent(snap, { type: t.type, lang: t.lang, ref: c.ref || contractRef(t.type, refs), date: today(), startDate: data.financial.startDate, endDate: data.financial.endDate }); set({ type: t.type, lang: t.lang, ref: base.ref, content: { ...base, ...(JSON.parse(JSON.stringify(t.content)) as object), ref: base.ref, date: base.date, startDate: base.startDate, endDate: base.endDate, name: base.name } as ContractContent }); };
  return (
    <div className="space-y-4" data-testid="step-contract">
      <Card><CardBody className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-muted">{ar ? 'العقد اختياري، ومش لازم يكون موقّع عشان يتفعل الـ workspace.' : 'The contract is optional, and a signed contract is not required to activate the workspace.'}</span><Switch checked={c.enabled} onChange={(v) => set({ enabled: v })} label={ar ? 'إنشاء مسودة عقد' : 'Generate a contract draft'} /></CardBody></Card>
      {c.enabled && <>
        {!isProviderReady(provider) && <p className="flex items-center gap-2 rounded-btn border border-warning/50 bg-warning/5 p-2.5 text-xs" data-testid="provider-warning"><AlertTriangle size={14} className="shrink-0 text-warning" />{ar ? 'بيانات مقدم الخدمة (شركتك) لسه فاضية — هتظهر كفراغات في العقد. ' : 'Service provider details are empty — they will appear as blanks in the contract. '}<Link to="/settings?tab=provider" className="font-medium text-brand underline">{ar ? 'أكمل الملف التعريفي' : 'Complete the provider profile'}</Link></p>}
        <Card><CardBody className="grid items-end gap-3 sm:grid-cols-4">
          <Field label={ar ? 'نوع العقد' : 'Contract type'} htmlFor="ct-type"><Select id="ct-type" value={c.type} onChange={(e) => set({ type: e.target.value as ContractType })}>{CONTRACT_TYPES.map((t) => <option key={t.value} value={t.value}>{ar ? t.ar : t.en}</option>)}</Select></Field>
          <Field label={ar ? 'لغة العقد' : 'Contract language'} htmlFor="ct-lang"><Select id="ct-lang" value={c.lang} onChange={(e) => set({ lang: e.target.value as 'ar' | 'en' })}><option value="ar">العربية (RTL)</option><option value="en">English (LTR)</option></Select></Field>
          <Field label={ar ? 'الرقم المرجعي' : 'Reference'} htmlFor="ct-ref"><Input id="ct-ref" dir="ltr" value={c.ref} placeholder={contractRef(c.type, refs)} onChange={(e) => set({ ref: e.target.value })} /></Field>
          <div className="flex gap-1.5">{c.content ? <Button variant="outline" onClick={() => setConfirm(true)} data-testid="regenerate"><RefreshCw size={14} />{ar ? 'إعادة التوليد' : 'Regenerate'}</Button> : <Button onClick={() => generate()} data-testid="generate-contract"><FilePlus2 size={14} />{ar ? 'توليد المسودة' : 'Generate draft'}</Button>}</div>
        </CardBody>
          {data.services.length > 0 && !c.content && <CardBody className="border-t border-line pt-3 text-xs text-muted">{ar ? 'النوع المقترح حسب خدماتك: ' : 'Suggested type for your services: '}<button type="button" className="font-medium text-brand underline" onClick={() => set({ type: suggestType(data.services.map((s) => s.serviceId)) })}>{(() => { const t = CONTRACT_TYPES.find((x) => x.value === suggestType(data.services.map((s) => s.serviceId)))!; return ar ? t.ar : t.en; })()}</button>{templates.length > 0 && <span className="ms-3">{ar ? 'أو ابدأ من قالب محفوظ: ' : 'or start from a saved template: '}<Select aria-label={ar ? 'قالب محفوظ' : 'Saved template'} className="inline-block h-7 w-48" value="" onChange={(e) => fromTemplate(e.target.value)}><option value="">—</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></span>}</CardBody>}
        </Card>
        {c.content ? <ContractEditor content={c.content} snapshot={snap} onChange={(content) => set({ content, ref: content.ref })} onSaveTemplate={(name) => { const { ref: _r, date: _d, startDate: _s, endDate: _e, name: _n, ...rest } = c.content!; void _r; void _d; void _s; void _e; void _n; create('contractTemplates', { name, type: c.content!.type, lang: c.content!.lang, content: rest } as never); }} /> : <p className="text-sm text-muted">{ar ? 'ولّد المسودة عشان تبدأ التعديل والمعاينة. هتتحوّل لعقد معتمد من قسم العقود بعد التفعيل.' : 'Generate the draft to start editing and previewing. It is approved and signed later from the Contracts section.'}</p>}
        <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={ar ? 'إعادة توليد العقد؟' : 'Regenerate the contract?'} body={ar ? 'هتفقد التعديلات اليدوية على النص الحالي.' : 'Manual edits to the current text will be lost.'} confirmLabel={ar ? 'إعادة التوليد' : 'Regenerate'} danger={false} onConfirm={() => generate(type, c.lang)} />
      </>}
    </div>
  );
}
