import { describe, it, expect } from 'vitest';
import { financials, completion, matchesOffer, matchesScope, sellingPriceOf, legacyItems } from '@/services/offers';
import { migrate } from '@/stores/dataStore';
import { buildSeed } from '@/mocks/seed';
import type { Rec } from '@/types';

const o = (x: Record<string, any>) => ({ id: 'o1', clientId: 'c', createdAt: '', updatedAt: '', ...x }) as Rec;

describe('offer financials', () => {
  it('returns null (N/A) — never 0 — when inputs are missing', () => {
    const f = financials(o({ pricingModel: 'fixed', fixedPrice: 1000 }));
    expect(f.grossProfit).toBeNull(); expect(f.grossMargin).toBeNull(); expect(f.breakEvenRoas).toBeNull(); expect(f.contribution).toBeNull();
  });
  it('computes gross profit, margin, contribution and break-even ROAS', () => {
    const f = financials(o({ pricingModel: 'fixed', fixedPrice: 1000, unitCost: 600, variableCosts: 100, opCosts: 50 }));
    expect(f.grossProfit).toBe(400); expect(f.grossMargin).toBeCloseTo(0.4); expect(f.contribution).toBe(250); expect(f.breakEvenRoas).toBeCloseTo(4); expect(f.partial).toBe(false);
  });
  it('flags partial contribution when variable costs are blank', () => {
    const f = financials(o({ pricingModel: 'fixed', fixedPrice: 1000, unitCost: 600 }));
    expect(f.contribution).toBe(400); expect(f.partial).toBe(true);
  });
  it('no break-even ROAS when contribution is not positive', () => {
    expect(financials(o({ pricingModel: 'fixed', fixedPrice: 500, unitCost: 600 })).breakEvenRoas).toBeNull();
  });
  it('derives selling price from the pricing model; range needs a manual price', () => {
    expect(sellingPriceOf(o({ pricingModel: 'discounted', originalPrice: 100, discountedPrice: 80 }))).toBe(80);
    expect(sellingPriceOf(o({ pricingModel: 'range', minPrice: 10, maxPrice: 20 }))).toBeNull();
    expect(sellingPriceOf(o({ pricingModel: 'range', minPrice: 10, maxPrice: 20, sellingPrice: 15 }))).toBe(15);
  });
});

describe('completion', () => {
  it('counts only applicable core fields (pricing fields depend on the model)', () => {
    const a = completion(o({ pricingModel: 'fixed' })); const b = completion(o({ pricingModel: 'quotation' }));
    expect(a.missing.some((f) => f.key === 'fixedPrice')).toBe(true); expect(a.missing.some((f) => f.key === 'quotationNote')).toBe(false);
    expect(b.missing.some((f) => f.key === 'quotationNote')).toBe(true);
  });
  it('optional fields never change the percentage', () => {
    const base = { name: 'x', kind: 'product', pricingModel: 'fixed' };
    expect(completion(o(base)).pct).toBe(completion(o({ ...base, url: 'https://x.com', faq: ['q'] })).pct);
  });
});

describe('scope matching', () => {
  const offers = [o({ id: 'a', categoryId: 'cat1' }), o({ id: 'b', categoryId: 'cat1' }), o({ id: 'bundle', includedOfferIds: ['a'] })];
  it('brand-wide records never match a specific offer', () => { expect(matchesOffer(o({ targetType: 'brand' }), 'a', offers)).toBe(false); expect(matchesScope(o({}), '__brand', offers)).toBe(true); });
  it('matches by offerIds, bundles and category', () => {
    expect(matchesOffer(o({ targetType: 'offers', offerIds: ['a'] }), 'a', offers)).toBe(true);
    expect(matchesOffer(o({ targetType: 'offers', offerIds: ['bundle'] }), 'a', offers)).toBe(true);
    expect(matchesOffer(o({ targetType: 'category', offerCategoryId: 'cat1' }), 'b', offers)).toBe(true);
    expect(matchesOffer(o({ targetType: 'offers', offerIds: ['b'] }), 'a', offers)).toBe(false);
  });
});

describe('legacy review & migration', () => {
  it('lists legacy lines without inventing data and hides reviewed ones', () => {
    const p = o({ products: ['Sofa', 'Bed'], pricing: '100 EGP', legacyReviewed: ['products:0'] });
    expect(legacyItems(p, []).map((x) => x.key)).toEqual(['products:1', 'pricing:0']);
  });
  it('migrates a v3 database additively and keeps user data', () => {
    const seed = buildSeed() as any; const v3: any = { ...seed, __v: 3 };
    for (const c of ['offers', 'offerCategories', 'revenueStreams']) delete v3[c];
    v3.audiences = [...v3.audiences, { id: 'user_aud', clientId: 'c_tree', name: 'User segment', createdAt: '', updatedAt: '' }];
    const m = migrate(v3);
    expect(m.audiences.some((a) => a.id === 'user_aud')).toBe(true);
    expect(m.offers.filter((x) => x.clientId === 'c_tree').length).toBe(5);
    expect(m.offers.every((x) => x.clientId === 'c_tree')).toBe(true);
  });
  it('seed isolates offers per client', () => {
    const s = buildSeed() as any; expect(s.offers.length).toBe(5); expect(s.offers.every((x: Rec) => x.clientId === 'c_tree')).toBe(true);
  });
});

describe('demo text repair', () => {
  it('turns [en, ar] arrays into bilingual text during migration, only for demo clients', () => {
    const seed = buildSeed() as any; const v3: any = { ...seed, __v: 3 };
    for (const c of ['offers', 'offerCategories', 'revenueStreams']) delete v3[c];
    v3.campaigns = [...v3.campaigns, { id: 'x', clientId: 'c_tree', name: ['A', 'ب'] }, { id: 'y', clientId: 'user_client', name: ['A', 'ب'] }];
    const m = migrate(v3);
    expect(m.campaigns.find((c) => c.id === 'x')!.name).toEqual({ en: 'A', ar: 'ب' });
    expect(m.campaigns.find((c) => c.id === 'y')!.name).toEqual(['A', 'ب']);
  });
});

import { validatePricing, avgPosition, portfolioPricing } from '../src/services/pricing';
describe('business pricing summary', () => {
  it('validates min ≤ avg ≤ max only between present values', () => {
    expect(validatePricing(30000, undefined, 45000).ok).toBe(true); expect(validatePricing(30000, 37000, 45000).ok).toBe(true);
    expect(validatePricing(30000, 50000, 45000).errors).toContain('avgGtMax'); expect(validatePricing(30000, 20000, 45000).errors).toContain('minGtAvg'); expect(validatePricing(50000, undefined, 45000).errors).toContain('minGtMax');
    expect(validatePricing(null, null, null).ok).toBe(true);
  });
  it('positions the average on the range; null when it cannot be placed', () => { expect(avgPosition(0, 50, 100)).toBe(50); expect(avgPosition(10, null, 20)).toBeNull(); expect(avgPosition(10, 5, 10)).toBeNull(); });
  const o = (x: Record<string, unknown>) => ({ id: Math.random().toString(), createdAt: '', updatedAt: '', ...x }) as any;
  it('suggests min/max from comparable prices; average needs ≥3 fixed prices and is their mean', () => {
    const few = portfolioPricing([o({ pricingModel: 'fixed', fixedPrice: 30000 }), o({ pricingModel: 'fixed', fixedPrice: 45000 })], 'EGP'); expect(few).toMatchObject({ min: 30000, max: 45000, avg: null, reason: 'few' });
    const many = portfolioPricing([o({ pricingModel: 'fixed', fixedPrice: 30000 }), o({ pricingModel: 'fixed', fixedPrice: 33000 }), o({ pricingModel: 'fixed', fixedPrice: 45000 })], 'EGP'); expect(many.avg).toBe(36000); // not (30000+45000)/2
  });
  it('excludes subscriptions, quotations, archived and other-currency offers', () => {
    const r = portfolioPricing([o({ pricingModel: 'subscription', subscriptionPrice: 100 }), o({ pricingModel: 'quotation' }), o({ pricingModel: 'fixed', fixedPrice: 5, archived: 'yes' }), o({ pricingModel: 'fixed', fixedPrice: 9, currency: 'USD' }), o({ pricingModel: 'range', minPrice: 1000, maxPrice: 2000 })], 'EGP');
    expect(r).toMatchObject({ min: 1000, max: 2000, avg: null, excluded: 3 }); expect(portfolioPricing([], 'EGP').reason).toBe('none');
  });
});
