import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Download, FileSpreadsheet, LayoutGrid, Package, Rows3, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { Segmented, Tabs } from '@/components/ui/tabs';
import { useClientId, useCan, useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { OPTIONS, optLabel, optTone } from '@/lib/options';
import { catalogMargin, catalogPrice, catalogStatusOf, descendantCategoryIds, groupMembers, isProduct } from '@/services/catalog';
import { linkedRecords } from '@/services/offers';
import { fmtNum, tx } from '@/lib/utils';
import type { Rec } from '@/types';
import { Pager, Stat, useBi } from './ui/shared';
import { GroupsPanel } from './ui/GroupsPanel';
import { ImportHistory } from './ui/ImportHistory';
import { downloadBlob, downloadCsv } from './reports';

type View = 'table' | 'grid' | 'category';
const firstImage = (o: Rec): string | undefined => { const v = (o.images ?? [])[0]; const s = typeof v === 'string' ? v : v && typeof v === 'object' ? (v.en ?? v.ar ?? '') : ''; return /^https?:\/\//i.test(s) ? s : undefined; };

export default function CatalogPage() {
  const { bi, ar, lang } = useBi(); const { t } = useT(); const cid = useClientId()!; const { can } = useCan(); const edit = can('business', 'edit');
  const db = useData((s) => s.db); const applyDb = useData((s) => s.applyDb);
  const [tab, setTab] = useState<'products' | 'groups' | 'history'>('products'); const [view, setView] = useState<View>('table');
  const [q, setQ] = useState(''); const [f, setF] = useState({ cat: '', status: '', priority: '', role: '', group: '', stock: '', archived: 'active' }); const [sort, setSort] = useState('order'); const [page, setPage] = useState(1); const [size, setSize] = useState(25);
  const [sel, setSel] = useState<Set<string>>(new Set()); const [bulk, setBulk] = useState({ cat: '', priority: '', role: '', status: '' });
  const cats = useMemo(() => db.offerCategories.filter((c) => c.clientId === cid), [db.offerCategories, cid]); const groups = useMemo(() => db.productGroups.filter((g) => g.clientId === cid), [db.productGroups, cid]);
  const all = useMemo(() => db.offers.filter((o) => o.clientId === cid && isProduct(o)), [db.offers, cid]);
  const catName = (id?: string) => { const c = cats.find((x) => x.id === id); return c ? tx(c.name, lang) : ''; };
  const catPath = (id?: string) => { const out: string[] = []; let c = cats.find((x) => x.id === id); let n = 0; while (c && n++ < 6) { out.unshift(tx(c.name, lang)); c = cats.find((x) => x.id === c!.parentId); } return out.join(' › '); };
  const groupSet = useMemo(() => (f.group ? new Set(groupMembers(groups.find((g) => g.id === f.group) ?? ({ id: '', clientId: cid, createdAt: '', updatedAt: '' } as Rec), db.offers, cats).map((o) => o.id)) : null), [f.group, groups, db.offers, cats, cid]);
  const catSet = useMemo(() => (f.cat && f.cat !== 'none' ? descendantCategoryIds(cats, f.cat) : null), [f.cat, cats]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const r = all.filter((o) => {
      if (f.archived === 'active' && o.archived === 'yes') return false; if (f.archived === 'archived' && o.archived !== 'yes') return false;
      if (f.cat === 'none' ? !!o.categoryId : catSet && !(o.categoryId && catSet.has(o.categoryId))) return false;
      if (f.status && catalogStatusOf(o) !== f.status) return false; if (f.priority && o.priority !== f.priority) return false; if (f.role && !(o.roles ?? []).includes(f.role)) return false;
      if (groupSet && !groupSet.has(o.id)) return false; if (f.stock === 'out' && !(o.stock === 0)) return false; if (f.stock === 'unknown' && o.stock != null && o.stock !== '') return false;
      if (!s) return true; return [tx(o.name, lang), o.sku, o.externalId, o.brand, catName(o.categoryId)].some((x) => String(x ?? '').toLowerCase().includes(s));
    });
    const n = (v: unknown, d: 1 | -1) => (v == null ? 1e18 * d : Number(v)); const cmp: Record<string, (a: Rec, b: Rec) => number> = {
      order: (a, b) => (a.order ?? 0) - (b.order ?? 0), name: (a, b) => tx(a.name, lang).localeCompare(tx(b.name, lang)), priceAsc: (a, b) => n(catalogPrice(a), 1) - n(catalogPrice(b), 1), priceDesc: (a, b) => n(catalogPrice(b), -1) - n(catalogPrice(a), -1), marginDesc: (a, b) => n(catalogMargin(b), -1) - n(catalogMargin(a), -1), stockAsc: (a, b) => n(a.stock, 1) - n(b.stock, 1), newest: (a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')),
    };
    return [...r].sort(cmp[sort] ?? cmp.order);
  }, [all, q, f, sort, lang, catSet, groupSet]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(rows.length / size)); const pg = Math.min(page, pages); const pageRows = rows.slice((pg - 1) * size, pg * size);
  const na = bi('N/A', 'غير محدد'); const money = (v: number | null) => (v == null ? na : `${fmtNum(v, lang)} ${lang === 'ar' ? 'ج.م' : 'EGP'}`);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const setF1 = (k: keyof typeof f, v: string) => { setF({ ...f, [k]: v }); setPage(1); };

  const patchSel = (patch: Record<string, unknown>, msg: string) => { const ids = sel; applyDb({ ...db, offers: db.offers.map((o) => (ids.has(o.id) ? { ...o, ...patch, updatedAt: new Date().toISOString() } : o)) }); toast.success(`${msg} (${ids.size})`); };
  const addRole = () => { if (!bulk.role) return; const ids = sel; applyDb({ ...db, offers: db.offers.map((o) => { if (!ids.has(o.id)) return o; const cur: string[] = o.roles ?? []; const roles = bulk.role === 'notSelected' ? ['notSelected'] : [...cur.filter((r) => r !== 'notSelected'), ...(cur.includes(bulk.role) ? [] : [bulk.role])]; return { ...o, roles }; }) }); toast.success(`${bi('Classification added', 'اتضاف التصنيف')} (${ids.size})`); };

  const exportRows = (kind: 'csv' | 'xlsx') => {
    const src = sel.size ? rows.filter((o) => sel.has(o.id)) : rows;
    const head = ['Name', 'SKU', 'Category', 'Selling price', 'Original price', 'Cost', 'Margin %', 'Stock', 'Variants', 'Status', 'Marketing priority', 'Classification', 'Currency', 'Product URL', 'Image URL'];
    const body = src.map((o) => { const m = catalogMargin(o); return [tx(o.name, lang), o.sku ?? '', catPath(o.categoryId), catalogPrice(o) ?? '', o.originalPrice ?? '', o.unitCost ?? '', m == null ? '' : Math.round(m * 1000) / 10, o.stock ?? '', (o.variants ?? []).length, catalogStatusOf(o), o.priority ?? '', (o.roles ?? []).join('|'), o.currency ?? '', o.url ?? '', firstImage(o) ?? '']; });
    if (kind === 'csv') return downloadCsv('product-catalog.csv', [head, ...body]);
    void import('exceljs').then(async ({ default: Excel }) => { const wb = new Excel.Workbook(); const ws = wb.addWorksheet('Catalog'); ws.addRow(head).font = { bold: true }; body.forEach((r) => ws.addRow(r)); ws.columns.forEach((c) => { c.width = 18; }); const buf = await wb.xlsx.writeBuffer(); downloadBlob('product-catalog.xlsx', buf as ArrayBuffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); });
  };

  const stat = useMemo(() => ({ total: all.filter((o) => o.archived !== 'yes').length, noPrice: all.filter((o) => o.archived !== 'yes' && catalogPrice(o) == null).length, noCat: all.filter((o) => o.archived !== 'yes' && !o.categoryId).length }), [all]);
  const lk = (o: Rec) => { const l = linkedRecords(db, cid, o.id); return { camps: l.campaigns.length, creatives: l.concepts.length + l.content.length }; };
  const pri = (v?: string) => (v ? <Badge tone={optTone('growthPriority', v)}>{optLabel('growthPriority', v, lang)}</Badge> : <span className="text-muted">{na}</span>);
  const stBadge = (o: Rec) => <Badge tone={optTone('catalogStatus', catalogStatusOf(o))}>{optLabel('catalogStatus', catalogStatusOf(o), lang)}</Badge>;
  const roleBadges = (o: Rec) => ((o.roles ?? []) as string[]).slice(0, 2).map((r) => <Badge key={r} tone="neutral">{optLabel('offerRole', r, lang)}</Badge>);
  const Img = ({ o, cls }: { o: Rec; cls: string }) => { const u = firstImage(o); return u ? <img src={u} alt="" loading="lazy" className={`${cls} rounded-btn object-cover`} onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} /> : <div className={`${cls} flex items-center justify-center rounded-btn bg-surface2 text-muted`}><Package size={16} /></div>; };

  return (
    <div>
      <PageHeader icon={<Package size={20} />} title={bi('Product catalog', 'كتالوج المنتجات')} sub={bi('Every product imported or added for this client, with marketing priority and links to strategies.', 'كل المنتجات المستوردة أو المضافة للعميل، مع الأولوية التسويقية والربط بالاستراتيجيات.')}
        actions={<div className="flex flex-wrap gap-2">{edit && <Link to={`/c/${cid}/catalog/import`}><Button data-testid="go-import"><Upload size={15} />{bi('Import from online store', 'استيراد من المتجر الإلكتروني')}</Button></Link>}<Link to={`/c/${cid}/offers`}><Button variant="outline">{t('nav.offers')}</Button></Link></div>} />
      <Tabs className="mb-4" value={tab} onChange={(v) => setTab(v as typeof tab)} items={[{ value: 'products', label: bi('Products', 'المنتجات'), count: stat.total }, { value: 'groups', label: bi('Marketing groups', 'مجموعات تسويقية'), count: groups.length }, { value: 'history', label: bi('Import history', 'سجل الاستيراد') }]} />
      {tab === 'groups' && <GroupsPanel cid={cid} />}
      {tab === 'history' && <ImportHistory cid={cid} />}
      {tab === 'products' && (<div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4"><Stat label={bi('Active products', 'منتجات نشطة')} value={stat.total} testid="c-total" /><Stat label={bi('Categories', 'تصنيفات')} value={cats.length} /><Stat label={bi('Without price', 'بدون سعر')} value={stat.noPrice} tone={stat.noPrice ? 'warning' : undefined} testid="c-noprice" /><Stat label={bi('Uncategorized', 'بدون تصنيف')} value={stat.noCat} tone={stat.noCat ? 'warning' : undefined} /></div>
        {all.length === 0 ? <Card><CardBody className="flex flex-col items-center gap-3 py-12 text-center" data-testid="catalog-empty"><FileSpreadsheet size={30} className="text-brand" /><p className="max-w-md text-sm text-muted">{bi('No products yet. Add products manually, or import your store export file (Excel or CSV).', 'مفيش منتجات لسه. ضيف منتجات يدويًا أو استورد ملف تصدير المتجر (Excel أو CSV).')}</p>{edit && <Link to={`/c/${cid}/catalog/import`}><Button>{bi('Import products', 'استيراد المنتجات')}</Button></Link>}</CardBody></Card> : (<>
          <Card><CardBody className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Input aria-label={bi('Search', 'بحث')} className="max-w-xs" placeholder={bi('Search name, SKU, category…', 'ابحث بالاسم أو SKU أو التصنيف…')} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} data-testid="catalog-search" />
              <Select aria-label={bi('Category', 'التصنيف')} className="w-auto" value={f.cat} onChange={(e) => setF1('cat', e.target.value)} data-testid="f-cat"><option value="">{bi('All categories', 'كل التصنيفات')}</option><option value="none">{bi('Uncategorized', 'بدون تصنيف')}</option>{cats.map((c) => <option key={c.id} value={c.id}>{catPath(c.id)}</option>)}</Select>
              <Select aria-label={bi('Status', 'الحالة')} className="w-auto" value={f.status} onChange={(e) => setF1('status', e.target.value)}><option value="">{bi('Any status', 'أي حالة')}</option>{OPTIONS.catalogStatus.map((o) => <option key={o.value} value={o.value}>{optLabel('catalogStatus', o.value, lang)}</option>)}</Select>
              <Select aria-label={bi('Priority', 'الأولوية')} className="w-auto" value={f.priority} onChange={(e) => setF1('priority', e.target.value)}><option value="">{bi('Any priority', 'أي أولوية')}</option>{OPTIONS.growthPriority.map((o) => <option key={o.value} value={o.value}>{optLabel('growthPriority', o.value, lang)}</option>)}</Select>
              <Select aria-label={bi('Classification', 'التصنيف التسويقي')} className="w-auto" value={f.role} onChange={(e) => setF1('role', e.target.value)}><option value="">{bi('Any classification', 'أي تصنيف تسويقي')}</option>{OPTIONS.offerRole.map((o) => <option key={o.value} value={o.value}>{optLabel('offerRole', o.value, lang)}</option>)}</Select>
              {groups.length > 0 && <Select aria-label={bi('Group', 'المجموعة')} className="w-auto" value={f.group} onChange={(e) => setF1('group', e.target.value)} data-testid="f-group"><option value="">{bi('Any group', 'أي مجموعة')}</option>{groups.map((g) => <option key={g.id} value={g.id}>{tx(g.name, lang)}</option>)}</Select>}
              <Select aria-label={bi('Stock', 'المخزون')} className="w-auto" value={f.stock} onChange={(e) => setF1('stock', e.target.value)}><option value="">{bi('Any stock', 'أي مخزون')}</option><option value="out">{bi('Out of stock', 'نفذ')}</option><option value="unknown">{bi('Stock unknown', 'المخزون غير محدد')}</option></Select>
              <Select aria-label={bi('Archive', 'الأرشيف')} className="w-auto" value={f.archived} onChange={(e) => setF1('archived', e.target.value)}><option value="active">{bi('Not archived', 'غير مؤرشف')}</option><option value="archived">{bi('Archived', 'مؤرشف')}</option><option value="all">{bi('All', 'الكل')}</option></Select>
              <Select aria-label={bi('Sort', 'ترتيب')} className="w-auto" value={sort} onChange={(e) => setSort(e.target.value)} data-testid="catalog-sort">{[['order', bi('Default order', 'الترتيب الافتراضي')], ['name', bi('Name', 'الاسم')], ['priceAsc', bi('Price: low → high', 'السعر: الأقل أولًا')], ['priceDesc', bi('Price: high → low', 'السعر: الأعلى أولًا')], ['marginDesc', bi('Margin', 'الهامش')], ['stockAsc', bi('Stock: low first', 'المخزون: الأقل أولًا')], ['newest', bi('Newest', 'الأحدث')]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
              <div className="ms-auto flex items-center gap-2"><Segmented value={view} onChange={(v) => setView(v as View)} items={[{ value: 'table', label: <Rows3 size={15} />, title: bi('Table', 'جدول') }, { value: 'grid', label: <LayoutGrid size={15} />, title: bi('Grid', 'شبكة') }, { value: 'category', label: bi('By category', 'حسب التصنيف') }]} />
                <Button size="sm" variant="outline" onClick={() => exportRows('csv')} data-testid="export-csv"><Download size={14} />CSV</Button><Button size="sm" variant="outline" onClick={() => exportRows('xlsx')} data-testid="export-xlsx"><Download size={14} />Excel</Button></div>
            </div>
            {sel.size > 0 && edit && <div className="flex flex-wrap items-center gap-2 rounded-btn bg-primary-soft/40 p-2 text-sm" data-testid="catalog-bulk"><b className="num">{sel.size}</b> {bi('selected', 'محدد')}
              <Select aria-label="bulk cat" className="w-auto" value={bulk.cat} onChange={(e) => { const v = e.target.value; setBulk({ ...bulk, cat: '' }); if (v) patchSel({ categoryId: v === 'none' ? undefined : v }, bi('Category assigned', 'اتعيّن التصنيف')); }}><option value="">{bi('Assign category…', 'تعيين تصنيف…')}</option><option value="none">{bi('— Uncategorized —', '— بدون تصنيف —')}</option>{cats.map((c) => <option key={c.id} value={c.id}>{catPath(c.id)}</option>)}</Select>
              <Select aria-label="bulk priority" className="w-auto" value={bulk.priority} onChange={(e) => { const v = e.target.value; setBulk({ ...bulk, priority: '' }); if (v) patchSel({ priority: v }, bi('Priority set', 'اتحددت الأولوية')); }} data-testid="bulk-priority"><option value="">{bi('Marketing priority…', 'الأولوية التسويقية…')}</option>{OPTIONS.growthPriority.map((o) => <option key={o.value} value={o.value}>{optLabel('growthPriority', o.value, lang)}</option>)}</Select>
              <Select aria-label="bulk role" className="w-auto" value={bulk.role} onChange={(e) => setBulk({ ...bulk, role: e.target.value })} data-testid="bulk-role"><option value="">{bi('Add classification…', 'إضافة تصنيف تسويقي…')}</option>{OPTIONS.offerRole.map((o) => <option key={o.value} value={o.value}>{optLabel('offerRole', o.value, lang)}</option>)}</Select><Button size="sm" variant="outline" disabled={!bulk.role} onClick={addRole}>{bi('Apply', 'تطبيق')}</Button>
              <Select aria-label="bulk status" className="w-auto" value={bulk.status} onChange={(e) => { const v = e.target.value; setBulk({ ...bulk, status: '' }); if (v) patchSel({ catalogStatus: v, archived: v === 'archived' ? 'yes' : 'no' }, bi('Status updated', 'اتحدّثت الحالة')); }} data-testid="bulk-status"><option value="">{bi('Set status…', 'تغيير الحالة…')}</option>{OPTIONS.catalogStatus.map((o) => <option key={o.value} value={o.value}>{optLabel('catalogStatus', o.value, lang)}</option>)}</Select>
              <Button size="sm" variant="outline" onClick={() => patchSel({ archived: 'yes', catalogStatus: 'archived' }, bi('Archived', 'اتأرشفت'))} data-testid="bulk-archive"><Archive size={14} />{bi('Archive', 'أرشفة')}</Button><Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>{bi('Clear', 'إلغاء')}</Button></div>}
            <p className="text-xs text-muted" data-testid="catalog-count">{rows.length} / {all.length} {bi('products', 'منتج')}</p>
          </CardBody></Card>

          {view === 'table' && <Card><CardBody className="space-y-3"><div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-sm" data-testid="catalog-table"><thead className="text-xs text-muted"><tr><th className="w-8"><input type="checkbox" aria-label="all" checked={pageRows.length > 0 && pageRows.every((o) => sel.has(o.id))} onChange={(e) => setSel(e.target.checked ? new Set([...sel, ...pageRows.map((o) => o.id)]) : new Set([...sel].filter((id) => !pageRows.some((o) => o.id === id))))} /></th>{[bi('Image', 'صورة'), bi('Product', 'المنتج'), 'SKU', bi('Category', 'التصنيف'), bi('Price', 'السعر'), bi('Cost', 'التكلفة'), bi('Margin', 'الهامش'), bi('Stock', 'المخزون'), bi('Variants', 'خيارات'), bi('Status', 'الحالة'), bi('Priority', 'الأولوية'), bi('Campaigns', 'حملات'), bi('Creatives', 'كرييتيف')].map((h, i) => <th key={i} className="py-1 text-start">{h}</th>)}</tr></thead>
            <tbody>{pageRows.map((o) => { const m = catalogMargin(o); const l = lk(o); return (
              <tr key={o.id} className="border-t border-line align-middle" data-testid="catalog-row"><td><input type="checkbox" aria-label="select" checked={sel.has(o.id)} onChange={() => toggle(o.id)} /></td><td className="py-1.5"><Img o={o} cls="h-10 w-10" /></td>
                <td className="max-w-[220px]"><Link to={`/c/${cid}/offers/${o.id}`} className="block truncate font-medium hover:text-brand" dir="auto">{tx(o.name, lang)}</Link><span className="flex gap-1">{roleBadges(o)}</span></td><td className="text-xs">{o.sku || na}</td><td className="max-w-[150px] truncate text-xs">{catPath(o.categoryId) || na}</td>
                <td className="num">{o.pricingModel === 'range' && o.minPrice != null && o.maxPrice != null ? `${fmtNum(o.minPrice, lang)}–${fmtNum(o.maxPrice, lang)}` : money(catalogPrice(o))}</td><td className="num">{money(o.unitCost ?? null)}</td><td className="num">{m == null ? na : `${Math.round(m * 100)}%`}</td><td className="num">{o.stock == null || o.stock === '' ? na : o.stock}</td><td className="num">{(o.variants ?? []).length || '—'}</td>
                <td>{stBadge(o)}</td><td>{pri(o.priority)}</td><td className="num">{l.camps}</td><td className="num">{l.creatives}</td></tr>); })}</tbody></table></div>
            <Pager page={pg} pages={pages} onPage={setPage} total={rows.length} size={size} onSize={(n) => { setSize(n); setPage(1); }} /></CardBody></Card>}

          {view === 'grid' && <div className="space-y-3"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="catalog-grid">{pageRows.map((o) => <Card key={o.id}><CardBody className="space-y-2"><div className="flex items-start gap-2"><input type="checkbox" aria-label="select" className="mt-1" checked={sel.has(o.id)} onChange={() => toggle(o.id)} /><Img o={o} cls="h-24 w-full" /></div>
            <Link to={`/c/${cid}/offers/${o.id}`} className="block truncate font-medium hover:text-brand" dir="auto">{tx(o.name, lang)}</Link><div className="flex items-center justify-between text-sm"><span className="num font-semibold">{money(catalogPrice(o))}</span>{stBadge(o)}</div><div className="flex flex-wrap items-center gap-1 text-xs text-muted"><span>{catPath(o.categoryId) || na}</span>{pri(o.priority)}</div></CardBody></Card>)}</div>
            <Pager page={pg} pages={pages} onPage={setPage} total={rows.length} size={size} onSize={(n) => { setSize(n); setPage(1); }} /></div>}

          {view === 'category' && <CategoryView cats={cats} rows={rows} catPath={catPath} cid={cid} money={money} na={na} lang={lang} setF1={(id) => { setF1('cat', id); setView('table'); }} ar={ar} />}
          <p className="text-xs text-muted">{bi('Prices shown are the selling price; for products with variants it is the cheapest variant. A missing value is shown as N/A, never 0.', 'السعر المعروض هو سعر البيع؛ ولو المنتج له خيارات فهو أرخص خيار. القيمة الناقصة بتظهر "غير محدد" مش 0.')}</p>
        </>)}
      </div>)}
    </div>
  );
}

function CategoryView({ cats, rows, catPath, cid, money, na, setF1, ar }: { cats: Rec[]; rows: Rec[]; catPath: (id?: string) => string; cid: string; money: (v: number | null) => string; na: string; lang: string; setF1: (id: string) => void; ar: boolean }) {
  const by = useMemo(() => { const m = new Map<string, Rec[]>(); for (const o of rows) { const k = o.categoryId ?? ''; m.set(k, [...(m.get(k) ?? []), o]); } return m; }, [rows]);
  const list = [...cats.map((c) => ({ id: c.id as string, label: catPath(c.id) })).sort((a, b) => a.label.localeCompare(b.label)), { id: '', label: ar ? 'بدون تصنيف' : 'Uncategorized' }].filter((c) => by.has(c.id));
  return (<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="catalog-categories">{list.map((c) => { const items = by.get(c.id)!; const prices = items.map(catalogPrice).filter((x): x is number => x != null); return (
    <Card key={c.id || 'none'}><CardBody className="space-y-1.5"><div className="flex items-center justify-between gap-2"><b className="truncate" dir="auto">{c.label}</b><Badge tone="neutral">{items.length}</Badge></div>
      <p className="text-xs text-muted">{prices.length ? `${money(Math.min(...prices))} – ${money(Math.max(...prices))}` : na}</p><ul className="space-y-0.5 text-xs">{items.slice(0, 4).map((o) => <li key={o.id} className="truncate" dir="auto"><Link className="hover:text-brand" to={`/c/${cid}/offers/${o.id}`}>{typeof o.name === 'string' ? o.name : o.name?.[ar ? 'ar' : 'en'] ?? o.name?.en}</Link></li>)}</ul>
      {c.id && <Button size="sm" variant="ghost" onClick={() => setF1(c.id)}>{ar ? 'عرض كل المنتجات' : 'View all products'}</Button>}</CardBody></Card>); })}</div>);
}
