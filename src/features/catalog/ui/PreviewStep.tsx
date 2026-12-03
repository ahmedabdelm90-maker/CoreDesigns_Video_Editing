import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Download, Plus, Scissors, Merge } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/dialog';
import { useData } from '@/stores/dataStore';
import { fmtNum, tx } from '@/lib/utils';
import { buildIndex, diffProduct, errorsOf, matchProduct, toOfferFields, validateProducts, UPDATE_FIELDS, categoryIdFor, materializeCategories, type DetectedCat, type Mode, type Source } from '../plan';
import { normKey, pathKey, type ProductDraft } from '../group';
import { ISSUE_TEXT, downloadCsv, errorReport } from '../reports';
import { Stat, VirtualTable, useBi } from './shared';
import { useUI } from '@/stores/uiStore';

export interface PreviewState { mode: Mode; updateGroups: string[]; reviewChoices: Record<string, string[]> }
const stub = { importId: 'preview', source: { platform: 'x', store: '' }, fileName: '' };

export function PreviewStep({ cid, products, setProducts, plan, setPlan, source, st, setSt, currency, onBack, onImport }: {
  cid: string; products: ProductDraft[]; setProducts: (p: ProductDraft[]) => void; plan: DetectedCat[]; setPlan: (p: DetectedCat[]) => void; source: Source; st: PreviewState; setSt: (s: PreviewState) => void; currency?: string; onBack: () => void; onImport: () => void;
}) {
  const { bi, ar, lang } = useBi(); const db = useData((s) => s.db); const [q, setQ] = useState(''); const [flt, setFlt] = useState('all'); const [sel, setSel] = useState<Set<string>>(new Set());
  const [showCats, setShowCats] = useState(false); const [review, setReview] = useState(false); const [bulkCat, setBulkCat] = useState('');
  const existingCats = db.offerCategories.filter((c) => c.clientId === cid);
  const ix = useMemo(() => buildIndex(db, cid, source), [db, cid, source]);
  const matches = useMemo(() => new Map(products.map((p) => [p.key, matchProduct(p, ix)])), [products, ix]);
  const mat = useMemo(() => materializeCategories(db, cid, plan).ids, [db, cid, plan]);
  const diffs = useMemo(() => { const m = new Map<string, ReturnType<typeof diffProduct>>(); if (st.mode === 'skip') return m; for (const p of products) { const mt = matches.get(p.key); if (!mt || !p.include) continue; const groups = st.mode === 'update' ? st.updateGroups : UPDATE_FIELDS.map((g) => g.id); m.set(p.key, diffProduct(mt.offer, toOfferFields(p, categoryIdFor(p, plan, mat), { ...stub, defaultCurrency: currency }), groups)); } return m; }, [products, matches, st.mode, st.updateGroups, plan, mat, currency]);
  const revalidate = (next: ProductDraft[]) => { validateProducts(next, currency); setProducts([...next]); };
  const edit = (key: string, patch: Partial<ProductDraft>) => revalidate(products.map((p) => { if (p.key !== key) return p; const n = { ...p, ...patch }; if (!errorsOf(n).length && patch.include === undefined) n.include = true; return n; }));

  const stats = useMemo(() => { let variants = 0, news = 0, ex = 0, upd = 0, invalid = 0, noName = 0, inc = 0; for (const p of products) { variants += p.variants.length; const bad = errorsOf(p).length > 0; if (bad) invalid++; if (!p.name.trim()) noName++; if (p.include) inc++; const m = matches.get(p.key); if (m) { ex++; if ((diffs.get(p.key)?.length ?? 0) > 0 && p.include) upd++; } else if (!bad) news++; } return { variants, news, ex, upd, invalid, noName, inc }; }, [products, matches, diffs]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) => {
      if (flt === 'new' && (matches.get(p.key) || errorsOf(p).length)) return false; if (flt === 'existing' && !matches.get(p.key)) return false; if (flt === 'invalid' && !errorsOf(p).length) return false;
      if (flt === 'warnings' && !p.issues.some((i) => i.severity === 'warning')) return false; if (flt === 'excluded' && p.include) return false; if (flt === 'uncat' && (p.categories.length || p.categoryOverride)) return false; if (flt === 'selected' && !sel.has(p.key)) return false;
      return !s || [p.name, p.sku, p.externalId, p.productId, ...p.categories].some((x) => (x ?? '').toLowerCase().includes(s));
    });
  }, [products, q, flt, matches, sel]);

  const catOptions = useMemo(() => [...plan.filter((c) => c.action !== 'none').map((c) => ({ v: c.key, l: c.path.join(' › ') })), ...existingCats.map((c) => ({ v: `ex:${c.id}`, l: `${tx(c.name, lang)} ⟵` }))], [plan, existingCats, lang]);
  const toggle = (k: string) => setSel((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const setAll = (keys: string[], include: boolean) => { const ks = new Set(keys); revalidate(products.map((p) => (ks.has(p.key) ? { ...p, include: include && errorsOf(p).length === 0 } : p))); };
  const split = (p: ProductDraft) => { const out: ProductDraft[] = []; for (const q2 of products) { if (q2.key !== p.key) { out.push(q2); continue; } out.push({ ...q2, variants: q2.variants.slice(0, 1) }); q2.variants.slice(1).forEach((v, i) => out.push({ ...q2, key: `${q2.key}-split${i + 1}`, rowNums: [v.rowNum], name: q2.name, sku: v.sku, variants: [v], price: v.price, originalPrice: v.originalPrice, cost: v.cost, stock: v.stock, issues: [], include: true })); } revalidate(out); toast.success(bi('Variants separated into standalone products', 'اتفصلت الخيارات لمنتجات مستقلة')); };
  const merge = () => { const keys = products.filter((p) => sel.has(p.key)); if (keys.length < 2) return; const target = keys[0]; const others = keys.slice(1); const vs = others.flatMap((o) => (o.variants.length ? o.variants : [{ id: `${o.key}-v1`, rowNum: o.rowNums[0], sku: o.sku, attrs: {}, price: o.price, originalPrice: o.originalPrice, cost: o.cost, stock: o.stock, include: true }]));
    const merged: ProductDraft = { ...target, variants: [...(target.variants.length ? target.variants : [{ id: `${target.key}-v0`, rowNum: target.rowNums[0], sku: target.sku, attrs: {}, price: target.price, originalPrice: target.originalPrice, cost: target.cost, stock: target.stock, include: true }]), ...vs], rowNums: [...target.rowNums, ...others.flatMap((o) => o.rowNums)] };
    const prices = merged.variants.map((v) => v.price).filter((x): x is number => x != null); merged.price = prices.length ? Math.min(...prices) : null; const sk = merged.variants.map((v) => v.stock).filter((x): x is number => x != null); merged.stock = sk.length ? sk.reduce((a, b) => a + b, 0) : null; merged.sku = undefined;
    const drop = new Set(others.map((o) => o.key)); revalidate(products.filter((p) => !drop.has(p.key)).map((p) => (p.key === target.key ? merged : p))); setSel(new Set([target.key])); toast.success(bi(`Merged ${keys.length} products into one with variants`, `اتدمج ${keys.length} منتجات في منتج واحد بخيارات`)); };
  const bulkAssign = () => { if (!bulkCat) return; revalidate(products.map((p) => (sel.has(p.key) ? { ...p, categoryOverride: bulkCat } : p))); toast.success(bi('Category assigned', 'اتعيّن التصنيف')); };

  const mode = st.mode; const reviewTotal = [...diffs.values()].reduce((n, d) => n + d.length, 0);
  const approvedProducts = Object.values(st.reviewChoices).filter((g) => g.length).length;
  return (
    <div className="space-y-4" data-testid="preview-step">
      <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <Stat label={bi('Rows detected', 'صفوف')} value={fmtNum(products.reduce((n, p) => n + p.rowNums.length, 0), lang)} testid="p-rows" /><Stat label={bi('Unique products', 'منتجات فريدة')} value={products.length} testid="p-products" /><Stat label={bi('Variants', 'خيارات')} value={stats.variants} testid="p-variants" />
        <Stat label={bi('New products', 'منتجات جديدة')} value={stats.news} tone="success" testid="p-new" /><Stat label={bi('Existing products', 'منتجات موجودة')} value={stats.ex} testid="p-existing" /><Stat label={bi('To update', 'هتتحدّث')} value={stats.upd} tone="brand" testid="p-update" />
        <Stat label={bi('Categories', 'تصنيفات مكتشفة')} value={plan.length} testid="p-cats" /><Stat label={bi('Invalid', 'غير صالحة')} value={stats.invalid} tone={stats.invalid ? 'danger' : undefined} testid="p-invalid" />
      </div>
      {stats.noName > 0 && <p className="flex items-center gap-2 text-sm text-danger"><AlertTriangle size={15} />{bi('Missing required fields', 'حقول مطلوبة ناقصة')}: {bi('product name', 'اسم المنتج')} ×{stats.noName}</p>}

      <Card><CardHeader title={bi('If a product already exists in this client workspace', 'لو المنتج موجود بالفعل في مساحة العميل')} sub={bi('Existing products are found by external ID (+ platform + store), SKU or handle — never by name alone.', 'المنتجات الموجودة بتتعرف برقم المنتج (+ المنصة + المتجر) أو SKU أو الرابط — مش بالاسم لوحده.')} />
        <CardBody className="space-y-3 text-sm">
          {([['skip', bi('Skip existing products (default)', 'تخطي المنتجات الموجودة (الافتراضي)'), bi('Import only new products.', 'استيراد المنتجات الجديدة فقط.')], ['update', bi('Update existing products', 'تحديث المنتجات الموجودة'), bi('Update the selected catalog fields only. Marketing information is never touched.', 'تحديث حقول الكتالوج المختارة فقط. المعلومات التسويقية مبتتلمسش.')], ['review', bi('Review and merge', 'مراجعة ودمج'), bi('See existing vs imported values and approve each change.', 'شوف القيم الحالية والمستوردة ووافق على كل تغيير.')]] as const).map(([v, l, d]) => (
            <label key={v} className="flex items-start gap-2"><input type="radio" name="mode" className="mt-1" checked={mode === v} onChange={() => setSt({ ...st, mode: v })} data-testid={`mode-${v}`} /><span><b>{l}</b><br /><span className="text-xs text-muted">{d}</span></span></label>))}
          {mode === 'update' && <div className="flex flex-wrap gap-3 rounded-btn border border-line p-2" data-testid="update-fields">{UPDATE_FIELDS.map((g) => <label key={g.id} className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={st.updateGroups.includes(g.id)} onChange={(e) => setSt({ ...st, updateGroups: e.target.checked ? [...st.updateGroups, g.id] : st.updateGroups.filter((x) => x !== g.id) })} />{ar ? g.ar : g.en}</label>)}</div>}
          {mode === 'review' && <div className="flex items-center gap-2"><Button size="sm" variant="outline" onClick={() => setReview(true)} data-testid="open-review">{bi('Review changes', 'مراجعة التغييرات')} ({reviewTotal})</Button><span className="text-xs text-muted">{bi('Approved for', 'موافق على')} {approvedProducts} {bi('products', 'منتج')}</span></div>}
        </CardBody></Card>

      <Card><CardHeader title={`${bi('Categories', 'التصنيفات')} (${plan.length})`} action={<Button variant="ghost" size="sm" onClick={() => setShowCats(!showCats)} data-testid="toggle-cats">{showCats ? <ChevronUp size={14} /> : <ChevronDown size={14} />}{showCats ? bi('Hide', 'إخفاء') : bi('Review categories', 'مراجعة التصنيفات')}</Button>} />
        {showCats && <CardBody><CategoryPlan plan={plan} setPlan={setPlan} existing={existingCats} /></CardBody>}</Card>

      <Card><CardBody className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input aria-label={bi('Search', 'بحث')} placeholder={bi('Search name, SKU, ID, category…', 'ابحث بالاسم أو SKU أو الرقم أو التصنيف…')} className="max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} data-testid="preview-search" />
          <Select aria-label={bi('Filter', 'فلتر')} className="w-auto" value={flt} onChange={(e) => setFlt(e.target.value)} data-testid="preview-filter">
            {[['all', bi('All', 'الكل')], ['new', bi('New', 'جديدة')], ['existing', bi('Existing', 'موجودة')], ['invalid', bi('Invalid', 'غير صالحة')], ['warnings', bi('With warnings', 'فيها تنبيهات')], ['uncat', bi('Uncategorized', 'بدون تصنيف')], ['excluded', bi('Excluded', 'مستبعدة')], ['selected', bi('Selected', 'المحددة')]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          <span className="text-xs text-muted">{rows.length} / {products.length}</span>
          <div className="ms-auto flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setAll(rows.map((r) => r.key), true)}>{bi('Include shown', 'تضمين المعروض')}</Button><Button size="sm" variant="outline" onClick={() => setAll(rows.map((r) => r.key), false)}>{bi('Exclude shown', 'استبعاد المعروض')}</Button>
            <Button size="sm" variant="outline" disabled={sel.size < 2} onClick={merge} data-testid="merge-variants"><Merge size={14} />{bi('Merge selected as variants', 'دمج المحدد كخيارات')}</Button>
            <Button size="sm" variant="outline" onClick={() => downloadCsv('product-import-errors.csv', errorReport(products, ar))} data-testid="dl-errors-2"><Download size={14} />{bi('Error report', 'تقرير الأخطاء')}</Button></div>
        </div>
        {sel.size > 0 && <div className="flex flex-wrap items-center gap-2 rounded-btn bg-primary-soft/40 p-2 text-sm" data-testid="bulk-bar"><b className="num">{sel.size}</b> {bi('selected', 'محدد')}
          <Select aria-label={bi('Assign category', 'تعيين تصنيف')} className="w-auto min-w-[180px]" value={bulkCat} onChange={(e) => setBulkCat(e.target.value)}><option value="">{bi('Assign category…', 'تعيين تصنيف…')}</option>{catOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</Select>
          <Button size="sm" disabled={!bulkCat} onClick={bulkAssign}>{bi('Apply', 'تطبيق')}</Button><Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>{bi('Clear selection', 'إلغاء التحديد')}</Button></div>}
        <VirtualTable testid="preview-table" rows={rows} rowHeight={54} height={460} rowKey={(p) => p.key} cols="28px 44px minmax(160px,2fr) minmax(90px,1fr) minmax(140px,1.4fr) 90px 70px 56px 110px 90px"
          header={[<input key="a" type="checkbox" aria-label="all" checked={rows.length > 0 && rows.every((r) => sel.has(r.key))} onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.key)) : new Set())} />, '#', bi('Product', 'المنتج'), 'SKU', bi('Category', 'التصنيف'), bi('Price', 'السعر'), bi('Stock', 'المخزون'), bi('Var.', 'خيارات'), bi('Status', 'الحالة'), bi('Include', 'ضمّن')]}
          render={(p, i) => {
            const m = matches.get(p.key); const errs = errorsOf(p); const warns = p.issues.filter((x) => x.severity === 'warning'); const dfc = diffs.get(p.key)?.length ?? 0;
            const cat = p.categoryOverride ?? (p.categories[0] ? pathKey(productPathOf(p)) : '');
            return [
              <input key="s" type="checkbox" aria-label="select" checked={sel.has(p.key)} onChange={() => toggle(p.key)} />, <span key="i" className="num text-xs text-muted">{p.rowNums[0] ?? i + 1}</span>,
              <Input key="n" aria-label="name" className={`h-8 ${!p.name.trim() ? 'border-danger' : ''}`} defaultValue={p.name} onBlur={(e) => e.target.value !== p.name && edit(p.key, { name: e.target.value })} dir="auto" />,
              <Input key="k" aria-label="sku" className="h-8" defaultValue={p.sku ?? ''} onBlur={(e) => e.target.value !== (p.sku ?? '') && edit(p.key, { sku: e.target.value || undefined })} />,
              <Select key="c" aria-label="category" className="h-8 py-0 text-xs" value={cat} onChange={(e) => edit(p.key, { categoryOverride: e.target.value || undefined })}><option value="">{bi('— none —', '— بدون —')}</option>{catOptions.some((o) => o.v === cat) || !cat ? null : <option value={cat}>{p.categories[0]}</option>}{catOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</Select>,
              <Input key="p" aria-label="price" inputMode="decimal" className={`h-8 ${errs.some((e) => e.code === 'invalidPrice' || e.code === 'negativePrice') ? 'border-danger' : ''}`} defaultValue={p.price ?? ''} placeholder={bi('N/A', 'غير محدد')} onBlur={(e) => { const raw = e.target.value.trim(); const n = raw === '' ? null : Number(raw.replace(/,/g, '')); if (n !== p.price) edit(p.key, { price: n != null && Number.isFinite(n) && n >= 0 ? n : null, issues: raw !== '' && (!Number.isFinite(n) || (n as number) < 0) ? [...p.issues, { code: 'invalidPrice', severity: 'error' as const, value: raw }] : p.issues.filter((x) => x.code !== 'invalidPrice' && x.code !== 'negativePrice') }); }} />,
              <span key="t" className="num text-xs">{p.stock ?? bi('N/A', 'غير محدد')}</span>,
              <span key="v" className="num flex items-center gap-1 text-xs">{p.variants.length || '—'}{p.variants.length > 1 && <button type="button" title={bi('Make each variant a standalone product', 'فصل كل خيار لمنتج مستقل')} aria-label="split" className="text-muted hover:text-brand" onClick={() => split(p)}><Scissors size={12} /></button>}</span>,
              <span key="x" className="flex flex-wrap items-center gap-1">{errs.length ? <span title={errs.map((e) => `${ISSUE_TEXT[e.code]?.[ar ? 1 : 0]}${e.value ? ` (${e.value})` : ''}`).join(' | ')}><Badge tone="danger">{errs.length} {bi('error', 'خطأ')}</Badge></span> : m ? <span title={`${bi('matched by', 'مطابق عن طريق')} ${m.by}`}><Badge tone={dfc ? 'brand' : 'neutral'}>{dfc ? bi('update', 'تحديث') : bi('exists', 'موجود')}</Badge></span> : <Badge tone="success">{bi('new', 'جديد')}</Badge>}{warns.length > 0 && <span title={warns.map((w) => `${ISSUE_TEXT[w.code]?.[ar ? 1 : 0]}${w.value ? ` (${w.value})` : ''}`).join(' | ')}><Badge tone="warning">{warns.length}</Badge></span>}</span>,
              <input key="inc" type="checkbox" aria-label="include" disabled={errs.length > 0} checked={p.include} onChange={(e) => edit(p.key, { include: e.target.checked })} />,
            ];
          }} />
        <p className="text-xs text-muted">{bi('Only the visible rows are rendered, so large catalogs stay fast. Fix an error inline and the record becomes importable.', 'بيتعرض الصفوف الظاهرة بس عشان الكتالوج الكبير يفضل سريع. صحّح الخطأ مباشرة والسجل بيبقى جاهز للاستيراد.')}</p>
      </CardBody></Card>

      <div className="flex flex-wrap items-center justify-between gap-2"><Button variant="outline" onClick={onBack}>{bi('Back', 'رجوع')}</Button>
        <div className="flex items-center gap-3"><span className="text-sm text-muted" data-testid="selected-count">{stats.inc} {bi('products will be processed', 'منتج هيتعالج')}</span><Button onClick={onImport} disabled={stats.inc === 0} data-testid="start-import">{bi('Import products', 'استيراد المنتجات')}</Button></div></div>
      {review && <ReviewModal products={products} matches={matches} diffs={diffs} choices={st.reviewChoices} setChoices={(c) => setSt({ ...st, reviewChoices: c })} onClose={() => setReview(false)} />}
      <span className="hidden">{useUI.name}</span>
    </div>
  );
}
const productPathOf = (p: ProductDraft) => { const raw = p.categories[0] ?? ''; const parts = raw.split(/\s*(?:>|›|»|\s\/\s|\\)\s*/).map((x) => x.trim()).filter(Boolean); return parts.length === 1 && p.subcategory ? [parts[0], p.subcategory.trim()] : parts; };

function CategoryPlan({ plan, setPlan, existing }: { plan: DetectedCat[]; setPlan: (p: DetectedCat[]) => void; existing: { id: string; name?: unknown }[] }) {
  const { bi, lang } = useBi(); const [nn, setNn] = useState(''); const [np, setNp] = useState('');
  const upd = (key: string, patch: Partial<DetectedCat>) => setPlan(plan.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const add = () => { if (!nn.trim()) return; const parent = plan.find((c) => c.key === np); const key = parent ? `${parent.key} > ${normKey(nn)}` : normKey(nn); if (plan.some((c) => c.key === key)) return toast.error(bi('Category already exists in the list', 'التصنيف موجود بالفعل')); setPlan([...plan, { key, path: [...(parent?.path ?? []), nn.trim()], name: nn.trim(), parentKey: parent?.key, count: 0, action: 'create' }]); setNn(''); setNp(''); };
  return (
    <div className="space-y-3" data-testid="category-plan">
      <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead className="text-xs text-muted"><tr><th className="py-1 text-start">{bi('Detected category', 'التصنيف المكتشف')}</th><th className="text-start">{bi('Products', 'منتجات')}</th><th className="text-start">{bi('Action', 'الإجراء')}</th><th className="text-start">{bi('Target / rename', 'الهدف / إعادة التسمية')}</th></tr></thead>
        <tbody>{plan.map((c) => (
          <tr key={c.key} className="border-t border-line align-middle">
            <td className="py-1.5" style={{ paddingInlineStart: (c.path.length - 1) * 14 }} dir="auto">{c.path.length > 1 && '↳ '}{c.name}</td><td className="num">{c.count}</td>
            <td><Select aria-label="action" className="h-8 w-auto py-0 text-xs" value={c.action} onChange={(e) => upd(c.key, { action: e.target.value as DetectedCat['action'], existingId: e.target.value === 'existing' ? (c.existingId ?? (existing[0]?.id as string)) : c.existingId, mergeInto: e.target.value === 'merge' ? (c.mergeInto ?? plan.find((x) => x.key !== c.key)?.key) : c.mergeInto })}>
              <option value="create">{bi('Create new', 'إنشاء جديد')}</option>{existing.length > 0 && <option value="existing">{bi('Use existing', 'استخدام موجود')}</option>}<option value="merge">{bi('Merge into…', 'دمج في…')}</option><option value="none">{bi('Leave uncategorized', 'بدون تصنيف')}</option></Select></td>
            <td className="flex flex-wrap gap-1.5 py-1.5">
              {c.action === 'create' && <><Input aria-label="rename" className="h-8 w-40" placeholder={c.name} defaultValue={c.rename ?? ''} onBlur={(e) => upd(c.key, { rename: e.target.value || undefined })} />{!c.parentKey && existing.length > 0 && <Select aria-label="parent" className="h-8 w-auto py-0 text-xs" value={c.parentExistingId ?? ''} onChange={(e) => upd(c.key, { parentExistingId: e.target.value || undefined })}><option value="">{bi('No parent', 'بدون أب')}</option>{existing.map((x) => <option key={x.id} value={x.id}>{typeof x.name === 'object' ? (x.name as Record<string, string>)[lang] || (x.name as Record<string, string>).en : String(x.name)}</option>)}</Select>}</>}
              {c.action === 'existing' && <Select aria-label="existing" className="h-8 w-auto py-0 text-xs" value={c.existingId ?? ''} onChange={(e) => upd(c.key, { existingId: e.target.value })}>{existing.map((x) => <option key={x.id} value={x.id}>{typeof x.name === 'object' ? (x.name as Record<string, string>)[lang] || (x.name as Record<string, string>).en : String(x.name)}</option>)}</Select>}
              {c.action === 'merge' && <Select aria-label="merge" className="h-8 w-auto py-0 text-xs" value={c.mergeInto ?? ''} onChange={(e) => upd(c.key, { mergeInto: e.target.value })}>{plan.filter((x) => x.key !== c.key && x.mergeInto !== c.key).map((x) => <option key={x.key} value={x.key}>{x.path.join(' › ')}</option>)}</Select>}
            </td></tr>))}</tbody></table></div>
      <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3"><Input aria-label="new category" className="w-48" placeholder={bi('New category name', 'اسم تصنيف جديد')} value={nn} onChange={(e) => setNn(e.target.value)} />
        <Select aria-label="new parent" className="w-auto" value={np} onChange={(e) => setNp(e.target.value)}><option value="">{bi('Top-level', 'تصنيف رئيسي')}</option>{plan.map((c) => <option key={c.key} value={c.key}>{c.path.join(' › ')}</option>)}</Select>
        <Button size="sm" variant="outline" onClick={add} disabled={!nn.trim()}><Plus size={14} />{bi('Add category', 'إضافة تصنيف')}</Button></div>
    </div>
  );
}

function ReviewModal({ products, matches, diffs, choices, setChoices, onClose }: { products: ProductDraft[]; matches: Map<string, ReturnType<typeof matchProduct>>; diffs: Map<string, ReturnType<typeof diffProduct>>; choices: Record<string, string[]>; setChoices: (c: Record<string, string[]>) => void; onClose: () => void }) {
  const { bi, ar } = useBi(); const items = products.filter((p) => (diffs.get(p.key)?.length ?? 0) > 0).slice(0, 300);
  const groupsOf = (k: string) => [...new Set((diffs.get(k) ?? []).map((d) => d.group))];
  const toggle = (k: string, g: string) => { const cur = choices[k] ?? []; setChoices({ ...choices, [k]: cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g] }); };
  const show = (v: unknown) => (v == null || v === '' ? bi('N/A', 'غير محدد') : Array.isArray(v) ? `${v.length} ${bi('items', 'عنصر')}` : String(v).slice(0, 60));
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} wide title={bi('Review and merge changes', 'مراجعة ودمج التغييرات')} description={bi('Tick the groups of fields you want to update. Nothing is changed unless approved.', 'علّم على مجموعات الحقول اللي عايز تحدّثها. مفيش حاجة بتتغير إلا بعد موافقتك.')}
      footer={<><Button variant="outline" onClick={() => setChoices({})}>{bi('Clear', 'مسح')}</Button><Button variant="outline" onClick={() => setChoices(Object.fromEntries(products.filter((p) => diffs.get(p.key)?.length).map((p) => [p.key, groupsOf(p.key)])))} data-testid="approve-all">{bi('Approve all', 'موافقة على الكل')}</Button><Button onClick={onClose}>{bi('Done', 'تم')}</Button></>}>
      <div className="max-h-[55vh] space-y-3 overflow-y-auto" data-testid="review-list">
        {items.length === 0 ? <p className="text-sm text-muted">{bi('No differences found.', 'مفيش اختلافات.')}</p> : items.map((p) => (
          <div key={p.key} className="rounded-card border border-line p-2 text-sm"><div className="mb-1 flex items-center gap-2 font-medium" dir="auto">{p.name}<Badge tone="neutral">{matches.get(p.key)?.by}</Badge></div>
            {groupsOf(p.key).map((g) => { const grp = UPDATE_FIELDS.find((x) => x.id === g)!; return (
              <div key={g} className="flex flex-wrap items-start gap-2 border-t border-line/60 py-1 text-xs"><label className="flex w-44 items-center gap-1.5 font-medium"><input type="checkbox" checked={(choices[p.key] ?? []).includes(g)} onChange={() => toggle(p.key, g)} />{ar ? grp.ar : grp.en}</label>
                <div className="min-w-0 flex-1 space-y-0.5">{(diffs.get(p.key) ?? []).filter((d) => d.group === g).map((d) => <div key={d.key}><span className="text-muted">{d.key}:</span> <span className="text-danger line-through">{show(d.before)}</span> → <span className="text-success">{show(d.after)}</span></div>)}</div></div>); })}</div>))}
      </div>
    </Modal>
  );
}
