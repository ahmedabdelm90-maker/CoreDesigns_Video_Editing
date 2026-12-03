import type { DB } from '@/repositories';
import type { Rec } from '@/types';
import { OFFER_TABS, type OfferTab } from '@/lib/offerEntities';
import { getEntity, type FieldDef } from '@/lib/entities';
import { deriveMetrics } from './metrics';
import { descendantCategoryIds, groupMembers } from './catalog';

const num = (v: unknown): number | null => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const filled = (v: unknown) => v != null && v !== '' && !(Array.isArray(v) && v.length === 0);

/** Price used for financial maths: manual override first, otherwise derived from the pricing model. Never invents a price. */
export function sellingPriceOf(o: Rec): number | null {
  const manual = num(o.sellingPrice); if (manual != null) return manual;
  switch (o.pricingModel) {
    case 'fixed': return num(o.fixedPrice);
    case 'discounted': return num(o.discountedPrice);
    case 'subscription': return num(o.subscriptionPrice);
    case 'quotation': return num(o.avgQuote);
    default: return null; // range / packages: user must set a selling price override
  }
}

export interface Financials {
  price: number | null; unitCost: number | null; variableCosts: number | null; opCosts: number | null;
  grossProfit: number | null; grossMargin: number | null; contribution: number | null; contributionMargin: number | null;
  breakEvenRoas: number | null; targetCac: number | null; cacWithinContribution: boolean | null;
  /** Contribution was computed without variable / operational costs that are still blank. */
  partial: boolean;
}

/** Derived metrics. null = not enough information (UI shows N/A — never 0). */
export function financials(o: Rec): Financials {
  const price = sellingPriceOf(o), unitCost = num(o.unitCost), variableCosts = num(o.variableCosts), opCosts = num(o.opCosts), targetCac = num(o.targetCac);
  const grossProfit = price != null && unitCost != null ? price - unitCost : null;
  const grossMargin = grossProfit != null && price ? grossProfit / price : null;
  const contribution = grossProfit != null ? grossProfit - (variableCosts ?? 0) - (opCosts ?? 0) : null;
  const contributionMargin = contribution != null && price ? contribution / price : null;
  const breakEvenRoas = contribution != null && contribution > 0 && price != null ? price / contribution : null;
  return {
    price, unitCost, variableCosts, opCosts, grossProfit, grossMargin, contribution, contributionMargin, breakEvenRoas, targetCac,
    cacWithinContribution: contribution != null && targetCac != null ? targetCac <= contribution : null,
    partial: contribution != null && (variableCosts == null || opCosts == null),
  };
}

/** Core fields that apply to this offer (pricing fields depend on the chosen model). */
export function applicableCore(o: Rec): FieldDef[] {
  return getEntity('offers').fields.filter((f) => f.core && (!f.showIf || f.showIf(o)));
}

export interface Completion { done: number; total: number; pct: number; missing: FieldDef[]; byTab: Record<OfferTab, { done: number; total: number }> }
/** Completion % counts only applicable core fields — optional fields never lower it. */
export function completion(o: Rec): Completion {
  const core = applicableCore(o); const missing = core.filter((f) => !filled(o[f.key]));
  const byTab = Object.fromEntries(OFFER_TABS.map((t) => [t.id, { done: 0, total: 0 }])) as Completion['byTab'];
  for (const f of core) { const t = byTab[f.tab as OfferTab]; if (t) { t.total++; if (filled(o[f.key])) t.done++; } }
  return { done: core.length - missing.length, total: core.length, pct: core.length ? Math.round(((core.length - missing.length) / core.length) * 100) : 0, missing, byTab };
}

/**
 * Does a record belong to an offer scope?
 *  - `offers` targeting: offerIds contains the offer (or the offer sits in a bundle/package that is targeted)
 *  - `category` targeting: the record's category equals the offer's category
 *  - `brand` (or untouched) records never match a specific offer
 */
export interface ScopeCtx { cats?: Rec[]; groups?: Rec[] }
export function matchesOffer(rec: Rec, offerId: string, offers: Rec[], ctx: ScopeCtx = {}): boolean {
  const type = rec.targetType ?? (rec.offerIds?.length ? 'offers' : 'brand');
  const offer = offers.find((o) => o.id === offerId);
  if (type === 'offers') {
    const ids: string[] = rec.offerIds ?? [];
    if (ids.includes(offerId)) return true;
    return ids.some((id) => offers.find((o) => o.id === id)?.includedOfferIds?.includes(offerId));
  }
  if (type === 'category') return !!offer?.categoryId && !!rec.offerCategoryId && (rec.offerCategoryId === offer.categoryId || descendantCategoryIds(ctx.cats ?? [], rec.offerCategoryId).has(offer.categoryId));
  if (type === 'group') { const g = ctx.groups?.find((x) => x.id === rec.productGroupId); return !!g && !!offer && groupMembers(g, offers, ctx.cats ?? []).some((m) => m.id === offerId); }
  return false;
}
export const isBrandWide = (rec: Rec) => (rec.targetType ?? (rec.offerIds?.length ? 'offers' : 'brand')) === 'brand';

/** Scope filter value: 'all' | '__brand' | offer id. */
export function matchesScope(rec: Rec, scope: string | undefined, offers: Rec[], ctx: ScopeCtx = {}): boolean {
  if (!scope || scope === 'all') return true;
  if (scope === '__brand') return isBrandWide(rec);
  const type = rec.targetType ?? (rec.offerIds?.length ? 'offers' : 'brand');
  if (scope.startsWith('cat:')) { // a category scope shows records for that category (or a parent category) and for any product inside it
    const id = scope.slice(4); if (type === 'category') return !!rec.offerCategoryId && (rec.offerCategoryId === id || descendantCategoryIds(ctx.cats ?? [], rec.offerCategoryId).has(id) || descendantCategoryIds(ctx.cats ?? [], id).has(rec.offerCategoryId));
    const inCat = descendantCategoryIds(ctx.cats ?? [], id); return type === 'offers' && (rec.offerIds ?? []).some((oid: string) => inCat.has(offers.find((o) => o.id === oid)?.categoryId));
  }
  if (scope.startsWith('grp:')) { const g = ctx.groups?.find((x) => x.id === scope.slice(4)); if (!g) return false; if (type === 'group') return rec.productGroupId === g.id; const members = new Set(groupMembers(g, offers, ctx.cats ?? []).map((m) => m.id)); return type === 'offers' && (rec.offerIds ?? []).some((oid: string) => members.has(oid)); }
  return matchesOffer(rec, scope, offers, ctx);
}

export const LINK_COLLECTIONS = ['audiences', 'insights', 'competitors', 'plans', 'pillars', 'topics', 'angles', 'concepts', 'content', 'campaigns', 'tests', 'learnings'] as const;

export function linkedRecords(db: DB, clientId: string, offerId: string) {
  const offers = db.offers.filter((o) => o.clientId === clientId); const ctx = { cats: db.offerCategories.filter((c) => c.clientId === clientId), groups: db.productGroups.filter((g) => g.clientId === clientId) };
  const out = {} as Record<(typeof LINK_COLLECTIONS)[number], Rec[]>;
  for (const c of LINK_COLLECTIONS) out[c] = db[c].filter((r) => r.clientId === clientId && matchesOffer(r, offerId, offers, ctx));
  return out;
}
export const linkedTotal = (l: ReturnType<typeof linkedRecords>) => Object.values(l).reduce((a, r) => a + r.length, 0);

/** Aggregated results of everything linked to an offer. Blank inputs stay null (N/A). */
export function performanceOf(db: DB, clientId: string, offerId: string) {
  const l = linkedRecords(db, clientId, offerId);
  const sumKnown = (rows: Rec[], k: string) => { const v = rows.map((r) => num(r[k])).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
  const spend = sumKnown(l.campaigns, 'a_spend'), revenue = sumKnown(l.campaigns, 'a_revenue'), leads = sumKnown(l.campaigns, 'a_leads');
  const budget = sumKnown(l.campaigns, 'budget');
  const testMetrics = l.tests.map((t) => ({ test: t, c: deriveMetrics(t, 'c'), v: deriveMetrics(t, 'v') }));
  return { spend, revenue, leads, budget, roas: spend && revenue != null ? revenue / spend : null, cpl: spend != null && leads ? spend / leads : null, tests: testMetrics, campaigns: l.campaigns.length };
}

/** Rows of a legacy business-profile text that still need human review (split into offers). Nothing is guessed. */
export function legacyItems(profile: Rec | undefined, offers: Rec[]): { key: string; text: string; raw: any; source: 'products' | 'pricing' | 'revenueStreams' }[] {
  if (!profile) return [];
  const reviewed: string[] = profile.legacyReviewed ?? []; const done = new Set(offers.map((o) => o.legacyKey).filter(Boolean));
  const out: { key: string; text: string; raw: any; source: 'products' | 'pricing' | 'revenueStreams' }[] = [];
  const asText = (v: any) => (v && typeof v === 'object' && 'en' in v ? `${v.en}${v.ar && v.ar !== v.en ? ` / ${v.ar}` : ''}` : String(v ?? ''));
  for (const source of ['products', 'revenueStreams'] as const) (profile[source] ?? []).forEach((x: any, i: number) => out.push({ key: `${source}:${i}`, text: asText(x), raw: x, source }));
  if (profile.pricing) out.push({ key: 'pricing:0', text: asText(profile.pricing), raw: profile.pricing, source: 'pricing' });
  return out.filter((x) => x.text.trim() && !reviewed.includes(x.key) && !done.has(x.key));
}
