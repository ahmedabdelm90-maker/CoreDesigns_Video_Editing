import type { Rec } from '@/types';
import { sellingPriceOf } from './offers';

const num = (v: unknown): number | null => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

/**
 * The price of a catalog product = ONE price per parent product (variants are never counted separately).
 * With variants priced differently the parent price is the LOWEST variant price ("starting at"), stored as `minPrice`.
 */
export function catalogPrice(o: Rec): number | null {
  const p = sellingPriceOf(o); if (p != null) return p;
  if (o.pricingModel === 'range') return num(o.minPrice);
  const vs = ((o.variants ?? []) as Rec[]).map((v) => num(v.price)).filter((x): x is number => x != null);
  return vs.length ? Math.min(...vs) : null;
}
export const catalogMargin = (o: Rec): number | null => { const p = catalogPrice(o), c = num(o.unitCost); return p != null && c != null && p > 0 ? (p - c) / p : null; };
export const isProduct = (o: Rec) => o.kind !== 'service' && o.kind !== 'package';
export const catalogStatusOf = (o: Rec): string => o.catalogStatus ?? (o.archived === 'yes' ? 'archived' : o.status === 'discontinued' ? 'discontinued' : 'active');
export const isActiveProduct = (o: Rec) => isProduct(o) && o.archived !== 'yes' && ['active', 'outOfStock'].includes(catalogStatusOf(o));

export interface CatalogPricing { min: number | null; max: number | null; avg: number | null; median: number | null; priced: number; activeProducts: number; categories: number; excluded: number; currencies: string[]; basis: 'parent' }
/**
 * Business-level price proposal from the imported/managed catalog. Uses ACTUAL parent-product selling prices of active products in ONE currency.
 * average = mean of those prices (needs ≥ 3) — never (min+max)/2 and never AOV. Subscriptions / quotations / other currencies are excluded.
 */
export function catalogPricing(offers: Rec[], currency?: string): CatalogPricing {
  const act = offers.filter(isActiveProduct); const cur = new Map<string, number>();
  for (const o of act) cur.set(o.currency ?? '', (cur.get(o.currency ?? '') ?? 0) + 1);
  const target = currency || [...cur.entries()].filter(([k]) => k).sort((a, b) => b[1] - a[1])[0]?.[0];
  const prices: number[] = []; let excluded = 0;
  for (const o of act) {
    if (o.currency && target && o.currency !== target) { excluded++; continue; }
    if (['subscription', 'quotation', 'packages'].includes(o.pricingModel)) { excluded++; continue; }
    const p = catalogPrice(o); if (p == null) { excluded++; continue; } prices.push(p);
  }
  const s = [...prices].sort((a, b) => a - b); const n = s.length; const r2 = (x: number) => Math.round(x * 100) / 100;
  const median = n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
  return { min: n ? s[0] : null, max: n ? s[n - 1] : null, avg: n >= 3 ? r2(s.reduce((a, b) => a + b, 0) / n) : null, median: median != null && n >= 3 ? r2(median) : null, priced: n, activeProducts: act.length, categories: new Set(act.map((o) => o.categoryId).filter(Boolean)).size, excluded, currencies: [...cur.keys()].filter(Boolean), basis: 'parent' };
}

/** ---------- marketing product groups ---------- */
export interface Rule { field: 'category' | 'price' | 'margin' | 'stock' | 'status' | 'role' | 'priority' | 'tag' | 'brand' | 'newDays' | 'hasVariants'; op: 'is' | 'lt' | 'gt' | 'between' | 'in'; value: string | number; value2?: number }
export const RULE_FIELDS: Rule['field'][] = ['category', 'price', 'margin', 'stock', 'status', 'role', 'priority', 'tag', 'brand', 'newDays', 'hasVariants'];
export function descendantCategoryIds(cats: Rec[], id: string): Set<string> { const out = new Set([id]); let grew = true; while (grew) { grew = false; for (const c of cats) if (c.parentId && out.has(c.parentId) && !out.has(c.id)) { out.add(c.id); grew = true; } } return out; }
export function ruleMatches(o: Rec, r: Rule, cats: Rec[], now = Date.now()): boolean {
  switch (r.field) {
    case 'category': return !!o.categoryId && descendantCategoryIds(cats, String(r.value)).has(o.categoryId);
    case 'price': { const p = catalogPrice(o); if (p == null) return false; return r.op === 'lt' ? p < Number(r.value) : r.op === 'gt' ? p > Number(r.value) : r.op === 'between' ? p >= Number(r.value) && p <= Number(r.value2) : p === Number(r.value); }
    case 'margin': { const m = catalogMargin(o); if (m == null) return false; const v = Number(r.value) / 100; return r.op === 'lt' ? m < v : m >= v; }
    case 'stock': { const s = num(o.stock); if (s == null) return false; return r.op === 'lt' ? s < Number(r.value) : s > Number(r.value); }
    case 'status': return catalogStatusOf(o) === r.value;
    case 'role': return (o.roles ?? []).includes(r.value);
    case 'priority': return o.priority === r.value;
    case 'tag': return (o.tags ?? []).some((t: string) => t.toLowerCase() === String(r.value).toLowerCase());
    case 'brand': return String(o.brand ?? '').toLowerCase() === String(r.value).toLowerCase();
    case 'newDays': return !!o.createdAt && now - new Date(o.createdAt).getTime() <= Number(r.value) * 86400000;
    case 'hasVariants': return (((o.variants ?? []) as unknown[]).length > 0) === (r.value === 'yes');
  }
}
/** Members of a group. Manual groups list product ids; rule groups evaluate every rule (AND). Missing data never matches a numeric rule. */
export function groupMembers(g: Rec, offers: Rec[], cats: Rec[]): Rec[] {
  const live = offers.filter((o) => o.clientId === g.clientId && o.archived !== 'yes' || (g.includeArchived && o.clientId === g.clientId));
  if (g.type === 'rule') { const rules: Rule[] = g.rules ?? []; return rules.length ? live.filter((o) => rules.every((r) => ruleMatches(o, r, cats))) : []; }
  const ids = new Set<string>(g.offerIds ?? []); return live.filter((o) => ids.has(o.id));
}
