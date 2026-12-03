import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal, ConfirmDialog } from '@/components/ui/dialog';
import { useData } from '@/stores/dataStore';
import { useCan } from '@/hooks';
import { OPTIONS, optLabel } from '@/lib/options';
import { catalogPrice, groupMembers, isProduct, RULE_FIELDS, type Rule } from '@/services/catalog';
import { tx } from '@/lib/utils';
import type { Rec } from '@/types';
import { useBi } from './shared';

const RULE_LABEL: Record<Rule['field'], [string, string]> = { category: ['Category', 'التصنيف'], price: ['Selling price', 'سعر البيع'], margin: ['Margin %', 'الهامش %'], stock: ['Stock', 'المخزون'], status: ['Status', 'الحالة'], role: ['Classification', 'التصنيف التسويقي'], priority: ['Marketing priority', 'الأولوية التسويقية'], tag: ['Tag', 'وسم'], brand: ['Brand', 'الماركة'], newDays: ['Added in last N days', 'أضيف خلال آخر N يوم'], hasVariants: ['Has variants', 'له خيارات'] };
const defaultOp = (f: Rule['field']): Rule['op'] => (['price', 'stock'].includes(f) ? 'lt' : f === 'margin' ? 'gt' : 'is');

export function GroupsPanel({ cid }: { cid: string }) {
  const { bi, ar, lang } = useBi(); const { can } = useCan(); const edit = can('business', 'edit'); const db = useData((s) => s.db); const { create, update, remove } = useData();
  const groups = db.productGroups.filter((g) => g.clientId === cid); const offers = useMemo(() => db.offers.filter((o) => o.clientId === cid && isProduct(o)), [db.offers, cid]); const cats = db.offerCategories.filter((c) => c.clientId === cid);
  const [form, setForm] = useState<Rec | null>(null); const [del, setDel] = useState<Rec | null>(null); const [q, setQ] = useState('');
  const blank = (): Rec => ({ createdAt: '', updatedAt: '', id: '', clientId: cid, name: '', type: 'manual', description: '', offerIds: [], rules: [] });
  const save = () => { if (!form) return; const name = (form.name ?? '').toString().trim(); if (!name) return toast.error(bi('Group name is required', 'اسم المجموعة مطلوب')); const rec = { ...form, name }; if (form.id) update('productGroups', form.id, rec); else { const { id: _id, ...rest } = rec; void _id; create('productGroups', rest); } setForm(null); toast.success(bi('Group saved', 'اتحفظت المجموعة')); };
  const rules: Rule[] = form?.rules ?? []; const setRules = (r: Rule[]) => setForm({ ...form!, rules: r });
  const preview = form ? groupMembers({ ...form, clientId: cid }, db.offers, cats) : [];
  const shown = useMemo(() => { const s = q.trim().toLowerCase(); return offers.filter((o) => !s || [tx(o.name, lang), o.sku].some((x) => String(x ?? '').toLowerCase().includes(s))).slice(0, 100); }, [offers, q, lang]);
  const ids: string[] = form?.offerIds ?? [];
  return (
    <div className="space-y-4" data-testid="groups-panel">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="max-w-2xl text-sm text-muted">{bi('Marketing product groups let one strategy, campaign or creative target many products — e.g. "Summer collection" or "Products under 500 EGP". Rule-based groups update automatically as the catalog changes.', 'المجموعات التسويقية بتخلي استراتيجية أو حملة أو كرييتيف واحد يستهدف منتجات كتير — زي "كولكشن الصيف" أو "منتجات أقل من 500 جنيه". المجموعات بالقواعد بتتحدث تلقائيًا مع تغيّر الكتالوج.')}</p>{edit && <Button onClick={() => setForm(blank())} data-testid="new-group"><Plus size={15} />{bi('New group', 'مجموعة جديدة')}</Button>}</div>
      {groups.length === 0 ? <Card><CardBody className="py-10 text-center text-sm text-muted" data-testid="groups-empty">{bi('No groups yet.', 'مفيش مجموعات لسه.')}</CardBody></Card> :
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{groups.map((g) => { const m = groupMembers(g, db.offers, cats); const prices = m.map(catalogPrice).filter((x): x is number => x != null); return (
          <Card key={g.id} data-testid="group-card"><CardBody className="space-y-2"><div className="flex items-start gap-2"><b className="flex-1" dir="auto">{tx(g.name, lang)}</b><Badge tone="neutral">{optLabel('groupType', g.type, lang)}</Badge></div>
            <p className="text-xs text-muted" dir="auto">{tx(g.description, lang)}</p><p className="text-sm"><b className="num" data-testid="group-count">{m.length}</b> {bi('products', 'منتج')}{prices.length ? <span className="num text-xs text-muted"> · {Math.min(...prices)}–{Math.max(...prices)}</span> : null}</p>
            {edit && <div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => setForm({ ...g })}><Pencil size={13} />{bi('Edit', 'تعديل')}</Button><Button size="sm" variant="ghost" onClick={() => setDel(g)}><Trash2 size={13} />{bi('Delete', 'حذف')}</Button></div>}</CardBody></Card>); })}</div>}
      {form && <Modal open onOpenChange={(o) => !o && setForm(null)} wide title={form.id ? bi('Edit group', 'تعديل المجموعة') : bi('New marketing group', 'مجموعة تسويقية جديدة')} footer={<><Button variant="outline" onClick={() => setForm(null)}>{bi('Cancel', 'إلغاء')}</Button><Button onClick={save} data-testid="save-group">{bi('Save', 'حفظ')}</Button></>}>
        <div className="space-y-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-2"><label><span className="mb-1 block text-xs text-muted">{bi('Group name', 'اسم المجموعة')} *</span><Input aria-label="group name" value={tx(form.name, lang)} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="group-name" /></label>
            <label><span className="mb-1 block text-xs text-muted">{bi('Selection method', 'طريقة الاختيار')}</span><Select aria-label="type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} data-testid="group-type">{OPTIONS.groupType.map((o) => <option key={o.value} value={o.value}>{optLabel('groupType', o.value, lang)}</option>)}</Select></label></div>
          <label className="block"><span className="mb-1 block text-xs text-muted">{bi('Description', 'الوصف')}</span><Textarea aria-label="description" rows={2} value={tx(form.description, lang)} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          {form.type === 'rule' ? (<div className="space-y-2" data-testid="rule-editor"><p className="text-xs text-muted">{bi('A product joins the group when it matches ALL rules. Products with a missing value never match a numeric rule.', 'المنتج بيدخل المجموعة لما يطابق كل القواعد. المنتج اللي قيمته ناقصة مبيطابقش قاعدة رقمية.')}</p>
            {rules.map((r, i) => <div key={i} className="flex flex-wrap items-center gap-2"><Select aria-label="rule field" className="w-auto" value={r.field} onChange={(e) => { const f = e.target.value as Rule['field']; setRules(rules.map((x, k) => (k === i ? { field: f, op: defaultOp(f), value: '' } : x))); }}>{RULE_FIELDS.map((f) => <option key={f} value={f}>{RULE_LABEL[f][ar ? 1 : 0]}</option>)}</Select>
              {['price', 'stock', 'margin'].includes(r.field) && <Select aria-label="op" className="w-auto" value={r.op} onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, op: e.target.value as Rule['op'] } : x)))}>{r.field === 'price' ? <><option value="lt">{'<'}</option><option value="gt">{'>'}</option><option value="between">{bi('between', 'بين')}</option></> : r.field === 'margin' ? <option value="gt">{'≥'}</option> : <><option value="lt">{'<'}</option><option value="gt">{'>'}</option></>}</Select>}
              {r.field === 'category' ? <Select aria-label="value" className="w-auto" value={String(r.value)} onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{tx(c.name, lang)}</option>)}</Select>
                : r.field === 'status' ? <Select aria-label="value" className="w-auto" value={String(r.value)} onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))}><option value="">—</option>{OPTIONS.catalogStatus.map((o) => <option key={o.value} value={o.value}>{optLabel('catalogStatus', o.value, lang)}</option>)}</Select>
                : r.field === 'role' ? <Select aria-label="value" className="w-auto" value={String(r.value)} onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))}><option value="">—</option>{OPTIONS.offerRole.map((o) => <option key={o.value} value={o.value}>{optLabel('offerRole', o.value, lang)}</option>)}</Select>
                : r.field === 'priority' ? <Select aria-label="value" className="w-auto" value={String(r.value)} onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))}><option value="">—</option>{OPTIONS.growthPriority.map((o) => <option key={o.value} value={o.value}>{optLabel('growthPriority', o.value, lang)}</option>)}</Select>
                : r.field === 'hasVariants' ? <Select aria-label="value" className="w-auto" value={String(r.value)} onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))}><option value="">—</option><option value="yes">{bi('Yes', 'نعم')}</option><option value="no">{bi('No', 'لا')}</option></Select>
                : <Input aria-label="value" className="w-32" inputMode={['price', 'stock', 'margin', 'newDays'].includes(r.field) ? 'decimal' : 'text'} value={String(r.value)} onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, value: ['price', 'stock', 'margin', 'newDays'].includes(r.field) ? e.target.value.replace(/[^\d.]/g, '') : e.target.value } : x)))} data-testid="rule-value" />}
              {r.op === 'between' && <Input aria-label="value2" className="w-28" inputMode="decimal" value={String(r.value2 ?? '')} onChange={(e) => setRules(rules.map((x, k) => (k === i ? { ...x, value2: Number(e.target.value) } : x)))} />}
              <Button size="icon" variant="ghost" aria-label={bi('Remove rule', 'حذف القاعدة')} onClick={() => setRules(rules.filter((_, k) => k !== i))}><Trash2 size={14} /></Button></div>)}
            <Button size="sm" variant="outline" onClick={() => setRules([...rules, { field: 'price', op: 'lt', value: '' }])} data-testid="add-rule"><Plus size={14} />{bi('Add rule', 'إضافة قاعدة')}</Button></div>)
          : (<div className="space-y-2" data-testid="manual-picker"><Input aria-label="search" placeholder={bi('Search products to add…', 'ابحث عن منتجات للإضافة…')} value={q} onChange={(e) => setQ(e.target.value)} data-testid="group-search" />
            <div className="max-h-48 overflow-y-auto rounded-btn border border-line">{shown.map((o) => <label key={o.id} className="flex items-center gap-2 border-b border-line/60 px-2 py-1 text-sm last:border-0"><input type="checkbox" checked={ids.includes(o.id)} onChange={(e) => setForm({ ...form, offerIds: e.target.checked ? [...ids, o.id] : ids.filter((x) => x !== o.id) })} /><span className="flex-1 truncate" dir="auto">{tx(o.name, lang)}</span><span className="text-xs text-muted">{o.sku}</span></label>)}{shown.length === 0 && <p className="p-2 text-xs text-muted">{bi('No products found', 'مفيش منتجات')}</p>}</div>
            <p className="text-xs text-muted">{ids.length} {bi('selected', 'محدد')}{offers.length > 100 ? ` · ${bi('showing first 100 matches — refine the search', 'بيعرض أول 100 نتيجة — ضيّق البحث')}` : ''}</p></div>)}
          <p className="rounded-btn bg-surface2 p-2 text-xs" data-testid="group-preview">{bi('Matching products now', 'المنتجات المطابقة حاليًا')}: <b className="num">{preview.length}</b></p>
        </div></Modal>}
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={bi('Delete this group?', 'تحذف المجموعة دي؟')} body={bi('Products are not deleted. Strategies linked to this group become brand-wide until you retarget them.', 'المنتجات مبتتحذفش. الاستراتيجيات المربوطة بالمجموعة هتبقى للبراند كله لحد ما تعيد استهدافها.')} confirmLabel={bi('Delete', 'حذف')} onConfirm={() => { if (del) { remove('productGroups', del.id); toast.success(bi('Group deleted', 'اتحذفت المجموعة')); } }} />
    </div>
  );
}
