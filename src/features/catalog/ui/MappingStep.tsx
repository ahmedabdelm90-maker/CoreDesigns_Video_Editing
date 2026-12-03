import { useMemo, useState } from 'react';
import { AlertTriangle, Download, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { FIELDS, GROUP_LABEL, normHeader, type FieldGroup } from '../fields';
import { autoMap } from '../fields';
import type { SheetPlan } from '../pipeline';
import { useData } from '@/stores/dataStore';
import { ISSUE_TEXT, downloadCsv, errorReport } from '../reports';
import type { BuildAll } from '../pipeline';
import { Stat, useBi } from './shared';

export type Plan = SheetPlan & { file: string };

export function MappingStep({ cid, plans, setPlans, platform, onNext, onBack }: { cid: string; plans: Plan[]; setPlans: (p: Plan[]) => void; platform: string; onNext: () => void; onBack: () => void }) {
  const { bi, ar } = useBi(); const [tab, setTab] = useState(0); const [tplName, setTplName] = useState('');
  const templates = useData((s) => s.db.catalogMappings).filter((t) => t.clientId === cid); const create = useData((s) => s.create);
  const cur = plans[tab]; const groups = useMemo(() => (Object.keys(GROUP_LABEL) as FieldGroup[]), []);
  const set = (i: number, v: string) => setPlans(plans.map((p, k) => (k === tab ? { ...p, mapping: p.mapping.map((m, j) => (j === i ? v : m)), confidence: p.confidence.map((c, j) => (j === i ? 'exact' : c)) } : p)));
  const reauto = () => setPlans(plans.map((p, k) => { if (k !== tab) return p; const m = autoMap(p.sheet.headers, platform); return { ...p, mapping: m.mapping, confidence: m.confidence }; }));
  const apply = (tid: string) => { const t = templates.find((x) => x.id === tid); if (!t) return; const map = t.map as Record<string, string>; setPlans(plans.map((p, k) => (k !== tab ? p : { ...p, mapping: p.sheet.headers.map((h, i) => map[normHeader(h)] ?? p.mapping[i] ?? ''), confidence: p.sheet.headers.map((h, i) => (map[normHeader(h)] !== undefined ? 'exact' : p.confidence[i])) }))); toast.success(bi('Template applied', 'اتطبق النموذج')); };
  const save = () => { if (!tplName.trim()) return; const map: Record<string, string> = {}; cur.sheet.headers.forEach((h, i) => { if (cur.mapping[i]) map[normHeader(h)] = cur.mapping[i]; }); create('catalogMappings', { clientId: cid, name: tplName.trim(), platform, map }); setTplName(''); toast.success(bi('Mapping template saved', 'اتحفظ نموذج الربط')); };
  const usable = plans.filter((p) => p.include && p.mapping.includes('name'));
  const conf = (c: string) => c === 'none' ? <Badge tone="neutral">{bi('Not mapped', 'غير مربوط')}</Badge> : c === 'exact' ? <Badge tone="success">{bi('Auto', 'تلقائي')}</Badge> : c === 'platform' ? <Badge tone="success">{bi('Platform', 'حسب المنصة')}</Badge> : <Badge tone="warning">{bi('Check', 'راجعه')}</Badge>;
  return (
    <div className="space-y-4" data-testid="mapping-step">
      {plans.length > 1 && <div className="flex flex-wrap gap-1.5" role="tablist">{plans.map((p, i) => <button key={i} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={`rounded-btn border px-3 py-1.5 text-sm ${tab === i ? 'border-brand bg-primary-soft/50 font-semibold' : 'border-line text-muted'}`}>{p.sheet.name}{!p.include && ` (${bi('skipped', 'متجاهل')})`}</button>)}</div>}
      <Card><CardHeader title={`${bi('Column mapping', 'ربط الأعمدة')} — ${cur.sheet.name}`} sub={bi('Every mapping can be corrected. Unmapped columns are ignored.', 'تقدر تصحح أي ربط. الأعمدة غير المربوطة بتتجاهل.')}
        action={<label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={cur.include} onChange={(e) => setPlans(plans.map((p, k) => (k === tab ? { ...p, include: e.target.checked } : p)))} />{bi('Import this sheet', 'استيراد الورقة دي')}</label>} />
        <CardBody className="space-y-3">
          {!cur.mapping.includes('name') && cur.include && <p className="flex items-center gap-2 rounded-btn border border-danger/40 bg-danger/5 p-2 text-sm text-danger" role="alert" data-testid="no-name-map"><AlertTriangle size={15} />{bi('Map a column to "Product name" — it is the only required field.', 'اربط عمود بـ "اسم المنتج" — هو الحقل الوحيد المطلوب.')}</p>}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Button variant="outline" size="sm" onClick={reauto}>{bi('Re-detect automatically', 'إعادة الربط التلقائي')}</Button>
            {templates.length > 0 && <Select aria-label={bi('Apply saved template', 'تطبيق نموذج محفوظ')} className="w-auto min-w-[200px]" value="" onChange={(e) => apply(e.target.value)}><option value="">{bi('Apply saved template…', 'تطبيق نموذج محفوظ…')}</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}
            <Input aria-label={bi('Template name', 'اسم النموذج')} className="w-48" placeholder={bi('Template name', 'اسم النموذج')} value={tplName} onChange={(e) => setTplName(e.target.value)} />
            <Button variant="outline" size="sm" disabled={!tplName.trim()} onClick={save} data-testid="save-mapping"><Save size={14} />{bi('Save mapping as template', 'حفظ الربط كنموذج')}</Button>
          </div>
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-surface2 text-xs text-muted"><tr><th className="px-3 py-2 text-start">{bi('Column in file', 'العمود في الملف')}</th><th className="px-3 py-2 text-start">{bi('Sample values', 'قيم من الملف')}</th><th className="px-3 py-2 text-start">{bi('STRATEGY OS field', 'الحقل في STRATEGY OS')}</th><th className="px-3 py-2" /></tr></thead>
              <tbody>{cur.sheet.headers.map((h, i) => (
                <tr key={i} className="border-t border-line align-middle">
                  <td className="px-3 py-1.5 font-medium" dir="auto">{h}</td>
                  <td className="max-w-[260px] truncate px-3 py-1.5 text-xs text-muted" dir="auto">{cur.sheet.rows.slice(0, 3).map((r) => r[i]).filter(Boolean).join(' · ') || '—'}</td>
                  <td className="px-3 py-1.5">
                    <Select aria-label={`${h}`} data-testid={`map-${i}`} value={cur.mapping[i]?.startsWith('attr:') ? 'attr:' : cur.mapping[i] ?? ''} onChange={(e) => set(i, e.target.value === 'attr:' ? `attr:${h}` : e.target.value)}>
                      <option value="">{bi('— Ignore —', '— تجاهل —')}</option>
                      {groups.map((g) => <optgroup key={g} label={GROUP_LABEL[g][ar ? 1 : 0]}>{FIELDS.filter((f) => f.group === g).map((f) => <option key={f.id} value={f.id}>{ar ? f.ar : f.en}{f.required ? ' *' : ''}</option>)}</optgroup>)}
                      <option value="attr:">{bi('Custom variant attribute', 'خاصية مخصصة للخيار')}</option>
                    </Select></td>
                  <td className="px-3 py-1.5">{conf(cur.confidence[i] ?? 'none')}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </CardBody></Card>
      <div className="flex justify-between"><Button variant="outline" onClick={onBack}>{bi('Back', 'رجوع')}</Button><Button disabled={!usable.length} onClick={onNext} data-testid="mapping-next">{bi('Validate data', 'فحص البيانات')}</Button></div>
    </div>
  );
}

export function ValidationStep({ built, building, onNext, onBack }: { built: BuildAll | null; building: boolean; onNext: () => void; onBack: () => void }) {
  const { bi, ar } = useBi();
  const sum = useMemo(() => {
    if (!built) return null; const by = new Map<string, { sev: string; n: number; rows: number[]; names: string[] }>(); let errors = 0, warnings = 0, variants = 0, valid = 0;
    for (const p of built.products) { variants += p.variants.length; if (!p.issues.some((i) => i.severity === 'error')) valid++; for (const i of p.issues) { const e = by.get(i.code) ?? { sev: i.severity, n: 0, rows: [], names: [] }; e.n++; if (e.rows.length < 8) { e.rows.push(i.rowNum ?? p.rowNums[0]); e.names.push(p.name || '—'); } by.set(i.code, e); if (i.severity === 'error') errors++; else warnings++; } }
    return { by: [...by.entries()].sort((a, b) => (a[1].sev === 'error' ? -1 : 1) - (b[1].sev === 'error' ? -1 : 1) || b[1].n - a[1].n), errors, warnings, variants, valid };
  }, [built]);
  if (building || !built || !sum) return <Card><CardBody className="py-10 text-center text-sm text-muted" role="status">{bi('Checking the data…', 'جاري فحص البيانات…')}</CardBody></Card>;
  return (
    <div className="space-y-4" data-testid="validation-step">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label={bi('Rows read', 'الصفوف المقروءة')} value={built.rows} testid="v-rows" /><Stat label={bi('Unique products', 'منتجات فريدة')} value={built.products.length} testid="v-products" /><Stat label={bi('Variants', 'الخيارات')} value={sum.variants} testid="v-variants" />
        <Stat label={bi('Valid products', 'منتجات سليمة')} value={sum.valid} tone="success" testid="v-valid" /><Stat label={bi('Errors', 'أخطاء')} value={sum.errors} tone={sum.errors ? 'danger' : undefined} testid="v-errors" /><Stat label={bi('Warnings', 'تنبيهات')} value={sum.warnings} tone={sum.warnings ? 'warning' : undefined} testid="v-warnings" />
      </div>
      <Card><CardHeader title={bi('Detected structure', 'الهيكل المكتشف')} /><CardBody className="space-y-1 text-sm">{built.sheets.map((s) => <p key={s.name}><b dir="auto">{s.name}</b>: {s.skipped ? <span className="text-danger">{bi('no "Product name" column mapped — skipped', 'مفيش عمود لاسم المنتج — اتجاهلت')}</span> : <>{s.rows} {bi('rows', 'صف')} → {s.products} {bi('products', 'منتج')} · {bi('grouping by', 'التجميع حسب')} <Badge tone="neutral">{s.grouping === 'none' ? bi('one row = one product', 'كل صف = منتج') : s.grouping === 'handle' ? 'Handle' : s.grouping === 'parent' ? bi('Parent ID', 'رقم المنتج الأب') : bi('Product ID', 'رقم المنتج')}</Badge></>}</p>)}</CardBody></Card>
      <Card><CardHeader title={bi('Validation results', 'نتائج الفحص')} sub={bi('Records with errors are skipped; the valid ones can still be imported. Warnings do not block import.', 'السجلات اللي فيها أخطاء بتتخطى، والسليمة بتتستورد عادي. التنبيهات مبتمنعش الاستيراد.')}
        action={<Button variant="outline" size="sm" onClick={() => downloadCsv('product-import-errors.csv', errorReport(built.products, ar))} disabled={!sum.by.length} data-testid="dl-errors"><Download size={14} />{bi('Download error report', 'تحميل تقرير الأخطاء')}</Button>} />
        <CardBody>{sum.by.length === 0 ? <p className="text-sm text-success">✓ {bi('No problems found.', 'مفيش مشاكل.')}</p> : (
          <ul className="divide-y divide-line text-sm" data-testid="issue-list">{sum.by.map(([code, v]) => (
            <li key={code} className="flex flex-wrap items-center gap-2 py-2"><Badge tone={v.sev === 'error' ? 'danger' : 'warning'}>{v.sev === 'error' ? bi('Error', 'خطأ') : bi('Warning', 'تنبيه')}</Badge><span className="font-medium">{ISSUE_TEXT[code]?.[ar ? 1 : 0] ?? code}</span><span className="num text-muted">×{v.n}</span>
              <span className="text-xs text-muted" dir="auto">{v.names.slice(0, 3).join('، ')}{v.rows.length ? ` — ${bi('rows', 'الصفوف')} ${v.rows.slice(0, 5).join(', ')}${v.n > 5 ? '…' : ''}` : ''}</span></li>))}</ul>)}</CardBody></Card>
      <div className="flex justify-between"><Button variant="outline" onClick={onBack}>{bi('Back', 'رجوع')}</Button><Button disabled={!built.products.length} onClick={onNext} data-testid="validation-next">{bi('Preview products', 'معاينة المنتجات')}</Button></div>
    </div>
  );
}
