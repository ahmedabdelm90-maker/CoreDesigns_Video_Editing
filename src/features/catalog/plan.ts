import type { DB } from '@/repositories';
import type { Rec } from '@/types';
import { categoryPath, normKey, pathKey, type Issue, type ProductDraft } from './group';

export const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
const SKIP_ISSUES = new Set(['duplicateSku', 'duplicateId', 'currencyMixed', 'originalBelowPrice']);

/** ---------- validation that needs the whole file (duplicates, mixed currencies) — re-runnable after inline edits ---------- */
export function validateProducts(products: ProductDraft[], baseCurrency?: string): void {
  for (const p of products) p.issues = p.issues.filter((i) => !SKIP_ISSUES.has(i.code) && !(i.code === 'missingName' && p.name.trim()) && !(i.code === 'missingCategory' && (p.categories.length || p.categoryOverride)));
  for (const p of products) if (!p.name.trim() && !p.issues.some((i) => i.code === 'missingName')) p.issues.push({ code: 'missingName', severity: 'error', rowNum: p.rowNums[0] });
  const skuSeen = new Map<string, string>(); const idSeen = new Map<string, string>();
  for (const p of products) {
    const skus = [p.sku, ...p.variants.map((v) => v.sku)].filter(Boolean).map(normKey);
    for (const s of new Set(skus)) { const owner = skuSeen.get(s); if (owner && owner !== p.key) p.issues.push({ code: 'duplicateSku', severity: 'error', rowNum: p.rowNums[0], value: s }); else skuSeen.set(s, p.key); }
    const id = normKey(p.externalId || p.productId || p.handle);
    if (id) { const owner = idSeen.get(id); if (owner && owner !== p.key) p.issues.push({ code: 'duplicateId', severity: 'error', rowNum: p.rowNums[0], value: id }); else idSeen.set(id, p.key); }
  }
  const cnt = new Map<string, number>(); for (const p of products) if (p.currency) cnt.set(p.currency, (cnt.get(p.currency) ?? 0) + 1);
  const dominant = baseCurrency || [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (cnt.size > 1) for (const p of products) if (p.currency && dominant && p.currency !== dominant) p.issues.push({ code: 'currencyMixed', severity: 'warning', rowNum: p.rowNums[0], value: p.currency });
  for (const p of products) { const hasErr = p.issues.some((i) => i.severity === 'error'); if (hasErr) p.include = false; }
}
export const errorsOf = (p: ProductDraft) => p.issues.filter((i) => i.severity === 'error');
export const isValid = (p: ProductDraft) => errorsOf(p).length === 0;

/** ---------- duplicate detection against the client's existing catalog ---------- */
export interface Source { platform: string; store: string }
export interface MatchIndex { byExt: Map<string, Rec>; bySku: Map<string, Rec>; byHandle: Map<string, Rec> }
export function buildIndex(db: DB, clientId: string, src: Source): MatchIndex {
  const byExt = new Map<string, Rec>(), bySku = new Map<string, Rec>(), byHandle = new Map<string, Rec>();
  for (const o of db.offers) {
    if (o.clientId !== clientId || o.kind === 'service') continue;
    const s = o.source as { platform?: string; store?: string } | undefined;
    const ext = o.externalId || o.productId;
    if (ext && s && (s.platform ?? '') === src.platform && (s.store ?? '') === (src.store ?? '')) byExt.set(normKey(String(ext)), o);
    for (const k of [o.sku, ...((o.variants ?? []) as Rec[]).map((v) => v.sku)]) if (k) bySku.set(normKey(String(k)), o);
    if (o.handle) byHandle.set(normKey(String(o.handle)), o);
  }
  return { byExt, bySku, byHandle };
}
export interface Match { offer: Rec; by: 'externalId' | 'sku' | 'handle' }
/** External ID (+ platform + store) first, then SKU, then handle. Product names are never used. */
export function matchProduct(p: ProductDraft, ix: MatchIndex): Match | null {
  const ext = normKey(p.externalId || p.productId); if (ext && ix.byExt.has(ext)) return { offer: ix.byExt.get(ext)!, by: 'externalId' };
  for (const s of [p.sku, ...p.variants.map((v) => v.sku)]) if (s && ix.bySku.has(normKey(s))) return { offer: ix.bySku.get(normKey(s))!, by: 'sku' };
  const h = normKey(p.handle); if (h && ix.byHandle.has(h)) return { offer: ix.byHandle.get(h)!, by: 'handle' };
  return null;
}

/** ---------- categories ---------- */
export type CatAction = 'create' | 'existing' | 'merge' | 'none';
export interface DetectedCat { key: string; path: string[]; name: string; parentKey?: string; count: number; action: CatAction; existingId?: string; mergeInto?: string; rename?: string; parentExistingId?: string }
export const productPath = (p: ProductDraft): string[] => { const raw = p.categories[0]; if (!raw) return []; const path = categoryPath(raw); return path.length === 1 && p.subcategory ? [path[0], p.subcategory.trim()] : path; };

export function detectCategories(products: ProductDraft[], existing: Rec[]): DetectedCat[] {
  const map = new Map<string, DetectedCat>();
  for (const p of products) {
    const path = productPath(p);
    path.forEach((name, i) => {
      const sub = path.slice(0, i + 1); const key = pathKey(sub);
      let c = map.get(key); if (!c) { c = { key, path: sub, name, parentKey: i ? pathKey(path.slice(0, i)) : undefined, count: 0, action: 'create' }; map.set(key, c); }
      if (i === path.length - 1) c.count++;
    });
  }
  const byId = new Map(existing.map((c) => [c.id, c]));
  const chain = (c: Rec): string[] => { const out: string[] = []; let cur: Rec | undefined = c; let n = 0; while (cur && n++ < 10) { out.unshift(normKey(String(typeof cur.name === 'object' ? (cur.name.ar || cur.name.en) : cur.name))); cur = cur.parentId ? byId.get(cur.parentId) : undefined; } return out; };
  for (const c of map.values()) {
    const want = c.path.map(normKey).join('>');
    const hit = existing.find((e) => chain(e).join('>') === want) ?? (c.path.length === 1 ? undefined : undefined);
    if (hit) { c.action = 'existing'; c.existingId = hit.id; }
  }
  return [...map.values()];
}
/** Final category id for a product given the (possibly edited) category plan. `ids` maps detected key → resulting category id. */
export function resolveCategoryKey(p: ProductDraft, plan: DetectedCat[]): string | undefined {
  const path = productPath(p); if (!path.length) return undefined;
  const byKey = new Map(plan.map((c) => [c.key, c])); let c = byKey.get(pathKey(path)); let guard = 0;
  while (c && c.action === 'merge' && c.mergeInto && guard++ < 10) c = byKey.get(c.mergeInto);
  return c?.key;
}

/** Category id of a product: the user's override (existing id `ex:…` or a detected key) wins, otherwise the category detected from the file. */
export function categoryIdFor(p: ProductDraft, plan: DetectedCat[], ids: Map<string, string>): string | undefined {
  if (p.categoryOverride) { if (p.categoryOverride.startsWith('ex:')) return p.categoryOverride.slice(3); const byKey = new Map(plan.map((c) => [c.key, c])); let c = byKey.get(p.categoryOverride); let g = 0; while (c && c.action === 'merge' && c.mergeInto && g++ < 10) c = byKey.get(c.mergeInto); return c ? ids.get(c.key) : undefined; }
  return ids.get(resolveCategoryKey(p, plan) ?? '');
}
/** Creates the category records that are needed (parents first) and returns detected-key → category id. */
export function materializeCategories(db: DB, clientId: string, plan: DetectedCat[]): { cats: Rec[]; ids: Map<string, string> } {
  const ids = new Map<string, string>(); const created: Rec[] = []; const byKey = new Map(plan.map((c) => [c.key, c]));
  const idFor = (key: string, depth = 0): string | undefined => {
    if (ids.has(key)) return ids.get(key); const c = byKey.get(key); if (!c || depth > 10) return undefined;
    if (c.action === 'none') return undefined;
    if (c.action === 'existing') { ids.set(key, c.existingId!); return c.existingId; }
    if (c.action === 'merge') { const t = c.mergeInto ? idFor(c.mergeInto, depth + 1) : undefined; if (t) ids.set(key, t); return t; }
    const parent = c.parentExistingId ?? (c.parentKey ? idFor(c.parentKey, depth + 1) : undefined);
    const now = new Date().toISOString(); const rec: Rec = { id: uid('oc'), clientId, name: c.rename?.trim() || c.name, parentId: parent, imported: 'yes', createdAt: now, updatedAt: now };
    created.push(rec); ids.set(key, rec.id); return rec.id;
  };
  for (const c of plan) idFor(c.key);
  void db; return { cats: created, ids };
}

/** ---------- product draft → offer record ---------- */
export interface ImportCtx { importId: string; source: Source; fileName: string; defaultCurrency?: string }
const stockStatusOf = (p: ProductDraft) => p.stockStatus ?? (p.stock != null ? (p.stock > 0 ? 'inStock' : 'outOfStock') : undefined);
export function toOfferFields(p: ProductDraft, categoryId: string | undefined, ctx: ImportCtx): Record<string, unknown> {
  const variants = p.variants.filter((v) => v.include).map((v) => ({
    id: v.id.replace(/^[^-]*-/, 'v_') + Math.random().toString(36).slice(2, 5), sku: v.sku, variantId: v.variantId, barcode: v.barcode, color: v.attrs.color, size: v.attrs.size, material: v.attrs.material, model: v.attrs.model,
    attrs: Object.fromEntries(Object.entries(v.attrs).filter(([k]) => !['color', 'size', 'material', 'model'].includes(k))), price: v.price, originalPrice: v.originalPrice, cost: v.cost, stock: v.stock, image: v.image,
  }));
  const prices = variants.map((v) => v.price).filter((x): x is number => x != null);
  const differ = prices.length > 1 && Math.min(...prices) !== Math.max(...prices);
  const price: Record<string, unknown> = differ ? { pricingModel: 'range', minPrice: Math.min(...prices), maxPrice: Math.max(...prices), fixedPrice: null, discountedPrice: null, originalPrice: null }
    : p.originalPrice != null && p.price != null && p.originalPrice > p.price ? { pricingModel: 'discounted', originalPrice: p.originalPrice, discountedPrice: p.price, fixedPrice: null, minPrice: null, maxPrice: null }
    : { pricingModel: 'fixed', fixedPrice: p.price, discountedPrice: null, originalPrice: null, minPrice: null, maxPrice: null };
  return {
    name: p.name.trim(), kind: 'product', categoryId, subcategory: p.subcategory, description: p.description, shortDescription: p.shortDescription, brand: p.brand, tags: p.tags, sku: p.sku, barcode: p.barcode,
    externalId: p.externalId || p.productId, productId: p.productId, handle: p.handle, productType: p.productType, url: p.url, images: p.images, videoUrl: p.video, currency: p.currency ?? ctx.defaultCurrency, tax: p.tax,
    stock: p.stock, stockStatus: stockStatusOf(p), trackInventory: p.trackInventory, catalogStatus: p.status, status: p.status === 'discontinued' ? 'discontinued' : 'active', archived: p.status === 'archived' ? 'yes' : undefined,
    unitCost: p.cost, variants, ...price,
  };
}

/** Catalog fields an update may touch. Anything else (strategy, audience, objectives, history, roles, priority…) is never written by an import. */
export const UPDATE_FIELDS: { id: string; keys: string[]; en: string; ar: string; defaultOn: boolean }[] = [
  { id: 'price', keys: ['pricingModel', 'fixedPrice', 'discountedPrice', 'originalPrice', 'minPrice', 'maxPrice'], en: 'Selling / original price', ar: 'سعر البيع / السعر الأصلي', defaultOn: true },
  { id: 'cost', keys: ['unitCost'], en: 'Cost', ar: 'التكلفة', defaultOn: true },
  { id: 'stock', keys: ['stock', 'stockStatus'], en: 'Inventory', ar: 'المخزون', defaultOn: true },
  { id: 'images', keys: ['images', 'videoUrl'], en: 'Images & video', ar: 'الصور والفيديو', defaultOn: true },
  { id: 'variants', keys: ['variants'], en: 'Variants', ar: 'الخيارات', defaultOn: true },
  { id: 'status', keys: ['catalogStatus', 'status', 'archived'], en: 'Status', ar: 'الحالة', defaultOn: false },
  { id: 'description', keys: ['description', 'shortDescription'], en: 'Description', ar: 'الوصف', defaultOn: false },
  { id: 'name', keys: ['name'], en: 'Name', ar: 'الاسم', defaultOn: false },
  { id: 'category', keys: ['categoryId', 'subcategory', 'productType'], en: 'Category', ar: 'التصنيف', defaultOn: false },
  { id: 'meta', keys: ['brand', 'tags', 'barcode', 'url', 'tax', 'currency'], en: 'Brand, tags, URL, barcode', ar: 'الماركة والوسوم والرابط والباركود', defaultOn: false },
];
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export interface FieldDiff { group: string; key: string; before: unknown; after: unknown }
/** Differences between an existing offer and the imported values, restricted to catalog fields. Empty imported values never erase existing data. */
export function diffProduct(existing: Rec, next: Record<string, unknown>, groups: string[]): FieldDiff[] {
  const out: FieldDiff[] = [];
  for (const g of UPDATE_FIELDS) {
    if (!groups.includes(g.id)) continue;
    if (g.id === 'price') { // price fields change together; null import never erases a stored price
      if (next.fixedPrice == null && next.discountedPrice == null && next.minPrice == null) continue;
    }
    for (const k of g.keys) { const a = next[k]; if (a === undefined || a === null || a === '' || (Array.isArray(a) && !a.length)) { if (!(g.id === 'price' && a === null)) continue; } if (!same(existing[k], a)) out.push({ group: g.id, key: k, before: existing[k], after: a }); }
  }
  return out;
}

/** ---------- executing a batch (pure; the UI loops over batches and persists each one) ---------- */
export type Mode = 'skip' | 'update' | 'review';
export interface PlannedItem { draft: ProductDraft; categoryId?: string; match: Match | null }
export interface ImportChanges { created: string[]; updated: { id: string; before: Record<string, unknown>; after: Record<string, unknown>; at: string }[]; createdCategories: string[] }
export interface BatchOpts { mode: Mode; updateGroups: string[]; reviewChoices: Record<string, string[]>; ctx: ImportCtx; orderStart: number }
export interface BatchResult { db: DB; created: number; updated: number; skipped: number; failed: { key: string; reason: string }[]; changes: ImportChanges }

export function applyBatch(db: DB, clientId: string, items: PlannedItem[], o: BatchOpts): BatchResult {
  const created: Rec[] = []; const changes: ImportChanges = { created: [], updated: [], createdCategories: [] }; const failed: BatchResult['failed'] = []; let skipped = 0, updated = 0;
  const upd = new Map<string, Rec>(); const now = new Date().toISOString(); let order = o.orderStart;
  for (const it of items) {
    try {
      const f = toOfferFields(it.draft, it.categoryId, o.ctx);
      if (it.match) {
        if (o.mode === 'skip') { skipped++; continue; }
        const groups = o.mode === 'update' ? o.updateGroups : (o.reviewChoices[it.draft.key] ?? []);
        const diff = diffProduct(it.match.offer, f, groups);
        if (!diff.length) { skipped++; continue; }
        const before: Record<string, unknown> = {}, after: Record<string, unknown> = {};
        for (const d of diff) { before[d.key] = d.before ?? null; after[d.key] = d.after; }
        const cur = upd.get(it.match.offer.id) ?? it.match.offer;
        upd.set(it.match.offer.id, { ...cur, ...after, updatedAt: now });
        changes.updated.push({ id: it.match.offer.id, before, after, at: now }); updated++;
      } else {
        const rec: Rec = { ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)), id: uid('of'), clientId, order: order++, source: { ...o.ctx.source, fileName: o.ctx.fileName, importId: o.ctx.importId }, imported: 'yes', createdAt: now, updatedAt: now } as Rec;
        created.push(rec); changes.created.push(rec.id);
      }
    } catch (e) { failed.push({ key: it.draft.key, reason: String((e as Error)?.message ?? e).slice(0, 160) }); }
  }
  const offers = (upd.size ? db.offers.map((x) => upd.get(x.id) ?? x) : db.offers).concat(created);
  return { db: { ...db, offers } as DB, created: created.length, updated, skipped, failed, changes };
}

/** Rollback: removes products created by the import (unless they are now linked to strategies / content / campaigns) and restores updated fields that were not edited since. */
export function rollbackCatalogImport(db: DB, ch: ImportChanges, linkedCount: (offerId: string) => number): { db: DB; removed: number; restored: number; kept: string[] } {
  const kept: string[] = []; const drop = new Set<string>();
  for (const id of ch.created) { const o = db.offers.find((x) => x.id === id); if (!o) continue; if (linkedCount(id) > 0 || (o.updatedAt && o.createdAt && o.updatedAt !== o.createdAt)) kept.push(id); else drop.add(id); }
  const dropCats = new Set(ch.createdCategories.filter((cid) => !db.offers.some((o) => o.categoryId === cid && !drop.has(o.id)) && !db.offerCategories.some((c) => c.parentId === cid)));
  const byId = new Map<string, Rec>(); let restored = 0;
  for (const u of [...ch.updated].reverse()) {
    const cur = byId.get(u.id) ?? db.offers.find((o) => o.id === u.id); if (!cur) continue;
    const patch: Record<string, unknown> = {}; for (const k of Object.keys(u.before)) if (same(cur[k], u.after[k])) patch[k] = u.before[k] === null ? undefined : u.before[k];
    if (Object.keys(patch).length) { byId.set(u.id, { ...cur, ...patch, updatedAt: new Date().toISOString() }); restored++; }
  }
  return { db: { ...db, offers: db.offers.filter((o) => !drop.has(o.id)).map((o) => byId.get(o.id) ?? o), offerCategories: db.offerCategories.filter((c) => !dropCats.has(c.id)) } as DB, removed: drop.size, restored, kept };
}
export type { Issue };
