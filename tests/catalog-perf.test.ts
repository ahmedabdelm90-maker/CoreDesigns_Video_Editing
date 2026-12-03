import { describe, it, expect } from 'vitest';
import { COLLECTIONS } from '../src/types';
import type { DB } from '../src/repositories';
import { parseCatalogFile } from '../src/features/catalog/parse';
import { buildAll, detectFilePlatform, planSheets } from '../src/features/catalog/pipeline';
import { applyBatch, buildIndex, detectCategories, materializeCategories, matchProduct, resolveCategoryKey, UPDATE_FIELDS } from '../src/features/catalog/plan';

export const bigCsv = (products: number, variantsEvery = 4) => {
  const rows = [['Handle', 'Title', 'Body (HTML)', 'Vendor', 'Product Category', 'Type', 'Tags', 'Option1 Name', 'Option1 Value', 'Variant SKU', 'Variant Inventory Qty', 'Variant Price', 'Variant Compare At Price', 'Cost per item', 'Image Src', 'Status']];
  for (let i = 0; i < products; i++) {
    const cat = `Dept ${i % 12} > Group ${i % 37}`; const nv = i % variantsEvery === 0 ? 3 : 1;
    for (let v = 0; v < nv; v++) rows.push([`item-${i}`, v ? '' : `Product number ${i}`, v ? '' : `<p>Description of product ${i} with some words to make it realistic.</p>`, v ? '' : 'Brand', v ? '' : cat, v ? '' : 'Type', v ? '' : 'a,b', 'Size', ['S', 'M', 'L'][v], `SKU-${i}-${v}`, String(10 + v), String(100 + (i % 900)), '', String(50 + (i % 300)), v ? '' : `https://cdn.example.com/${i}.jpg`, 'active']);
  }
  return '﻿' + rows.map((r) => r.join(',')).join('\r\n');
};
const emptyDb = () => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB;
describe.each([1000, 5000])('catalog performance %i products', (n) => {
  it('parses, builds, plans and imports in batches', async () => {
    const csv = new TextEncoder().encode(bigCsv(n)); const t0 = performance.now();
    const f = await parseCatalogFile(csv.buffer as ArrayBuffer, 'big.csv'); const t1 = performance.now();
    const pf = detectFilePlatform(f).id; const res = buildAll(planSheets(f, pf), pf); const t2 = performance.now();
    expect(res.products.length).toBe(n); expect(pf).toBe('shopify');
    const db0 = emptyDb(); const cats = detectCategories(res.products, []); const { cats: nc, ids } = materializeCategories(db0, 'c1', cats); db0.offerCategories = nc; const ix = buildIndex(db0, 'c1', { platform: 'shopify', store: '' });
    const items = res.products.map((draft) => ({ draft, categoryId: ids.get(resolveCategoryKey(draft, cats) ?? ''), match: matchProduct(draft, ix) }));
    let db = db0; const opts = { mode: 'skip' as const, updateGroups: UPDATE_FIELDS.map((g) => g.id), reviewChoices: {}, ctx: { importId: 'i', source: { platform: 'shopify', store: '' }, fileName: 'big.csv' }, orderStart: 1 };
    for (let i = 0; i < items.length; i += 250) db = applyBatch(db, 'c1', items.slice(i, i + 250), opts).db; const t3 = performance.now();
    expect(db.offers.length).toBe(n);
    const kb = Math.round(JSON.stringify(db).length / 1024);
    console.log(`PERF ${n}: file ${Math.round(csv.byteLength / 1024)}KB parse ${Math.round(t1 - t0)}ms build ${Math.round(t2 - t1)}ms import ${Math.round(t3 - t2)}ms → db ${kb}KB`);
    // second import of the same file: everything is detected as existing
    const ix2 = buildIndex(db, 'c1', { platform: 'shopify', store: '' }); const t4 = performance.now(); const hits = res.products.filter((p) => matchProduct(p, ix2)).length; console.log(`PERF ${n}: re-match ${Math.round(performance.now() - t4)}ms`); expect(hits).toBe(n);
  }, 60000);
});
