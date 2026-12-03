import type { Rec } from '@/types';

export interface PricingCheck { ok: boolean; errors: ('minGtAvg' | 'avgGtMax' | 'minGtMax' | 'negative')[] }
const has = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** Minimum ≤ Average ≤ Maximum, checked only between values that are present. */
export function validatePricing(min?: number | null, avg?: number | null, max?: number | null): PricingCheck {
  const errors: PricingCheck['errors'] = [];
  if ([min, avg, max].some((v) => has(v) && v < 0)) errors.push('negative');
  if (has(min) && has(max) && min > max) errors.push('minGtMax');
  if (has(min) && has(avg) && min > avg) errors.push('minGtAvg');
  if (has(avg) && has(max) && avg > max) errors.push('avgGtMax');
  return { ok: errors.length === 0, errors };
}
/** Position (0–100) of the average between min and max; null when it cannot be placed. */
export function avgPosition(min?: number | null, avg?: number | null, max?: number | null): number | null {
  if (!has(min) || !has(max) || !has(avg) || max <= min) return null;
  return Math.max(0, Math.min(100, ((avg - min) / (max - min)) * 100));
}

export interface PortfolioPricing { min: number | null; max: number | null; avg: number | null; comparable: number; fixedCount: number; excluded: number; reason?: 'few' | 'none' }
/**
 * Business-level price summary suggested from the portfolio. Only comparable, one-time prices in the business currency count:
 * fixed / discounted prices and price ranges. Subscriptions, quotations and packages without a price, and offers priced in another
 * currency are excluded. The average needs ≥ 3 comparable fixed prices and is the mean of those prices — never (min+max)/2.
 */
export function portfolioPricing(offers: Rec[], currency?: string): PortfolioPricing {
  const prices: number[] = []; const lows: number[] = []; const highs: number[] = []; let excluded = 0;
  for (const o of offers) {
    if (o.archived === 'yes') continue;
    if (o.currency && currency && o.currency !== currency) { excluded++; continue; }
    const m = o.pricingModel;
    if (m === 'fixed' && has(o.fixedPrice)) { prices.push(o.fixedPrice); lows.push(o.fixedPrice); highs.push(o.fixedPrice); }
    else if (m === 'discounted' && has(o.discountedPrice)) { prices.push(o.discountedPrice); lows.push(o.discountedPrice); highs.push(o.discountedPrice); }
    else if (m === 'range' && (has(o.minPrice) || has(o.maxPrice))) { if (has(o.minPrice)) lows.push(o.minPrice); if (has(o.maxPrice)) highs.push(o.maxPrice); }
    else excluded++;
  }
  const min = lows.length ? Math.min(...lows) : null; const max = highs.length ? Math.max(...highs) : null;
  const avg = prices.length >= 3 ? Math.round((prices.reduce((s, x) => s + x, 0) / prices.length) * 100) / 100 : null;
  return { min, max, avg, comparable: Math.max(lows.length, highs.length), fixedCount: prices.length, excluded, reason: !lows.length && !highs.length ? 'none' : avg == null ? 'few' : undefined };
}
