import { ADAPTER_BY_ID, autoMap, detectPlatform, type Mapping } from './fields';
import { buildProducts, type ProductDraft } from './group';
import { normalizeSheet } from './normalize';
import type { ParsedFile, Sheet } from './parse';
import { validateProducts } from './plan';

export interface SheetPlan { sheet: Sheet; include: boolean; mapping: Mapping; confidence: ('exact' | 'platform' | 'fuzzy' | 'none')[] }
export const planSheets = (file: ParsedFile, platform: string): SheetPlan[] => file.sheets.map((s) => { const m = autoMap(s.headers, platform); return { sheet: s, include: true, mapping: m.mapping, confidence: m.confidence }; });
export const detectFilePlatform = (file: ParsedFile) => { const best = file.sheets.map((s) => detectPlatform(s.headers)).sort((a, b) => b.score - a.score)[0]; return best ?? { id: 'custom', score: 0 }; };
export const hasNameMapping = (m: Mapping) => m.includes('name');

export interface BuildAll { products: ProductDraft[]; rows: number; sheets: { name: string; rows: number; products: number; grouping: string; skipped?: 'noName' }[] }
/** Mapping → normalised rows → grouped products → validation. Pure and synchronous; the UI calls it on a worker-sized chunk of the file when needed. */
export function buildAll(plans: SheetPlan[], platform: string, opts: { defaultCurrency?: string } = {}): BuildAll {
  const ad = ADAPTER_BY_ID[platform] ?? ADAPTER_BY_ID.custom; const products: ProductDraft[] = []; const sheets: BuildAll['sheets'] = []; let rows = 0;
  plans.forEach((pl, si) => {
    if (!pl.include) return;
    if (!hasNameMapping(pl.mapping)) { sheets.push({ name: pl.sheet.name, rows: pl.sheet.rows.length, products: 0, grouping: 'none', skipped: 'noName' }); return; }
    const nr = normalizeSheet(pl.sheet, pl.mapping); rows += nr.length;
    const r = buildProducts(nr, { grouping: ad.grouping, defaultCurrency: opts.defaultCurrency });
    for (const p of r.products) p.key = `s${si}-${p.key}`;
    products.push(...r.products); sheets.push({ name: pl.sheet.name, rows: nr.length, products: r.products.length, grouping: r.grouping });
  });
  validateProducts(products, opts.defaultCurrency);
  return { products, rows, sheets };
}
