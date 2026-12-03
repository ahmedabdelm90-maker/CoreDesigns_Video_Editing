import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { COLLECTIONS } from '../src/types';
import type { DB } from '../src/repositories';
import { parseCatalogFile, CatalogParseError } from '../src/features/catalog/parse';
import { detectFilePlatform, planSheets, buildAll } from '../src/features/catalog/pipeline';
import { parseNumber, parseStatus } from '../src/features/catalog/normalize';
import { autoMap, normHeader } from '../src/features/catalog/fields';
import { applyBatch, buildIndex, detectCategories, matchProduct, materializeCategories, resolveCategoryKey, rollbackCatalogImport, validateProducts, diffProduct, UPDATE_FIELDS, type DetectedCat, type PlannedItem, type ImportCtx } from '../src/features/catalog/plan';
import { catalogPricing, catalogPrice, groupMembers } from '../src/services/catalog';
import type { ProductDraft } from '../src/features/catalog/group';

const dir = new URL('./fixtures/catalog/', import.meta.url);
const load = async (n: string) => { const b = readFileSync(new URL(n, dir)); return parseCatalogFile(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, n); };
const emptyDb = (): DB => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB;
const analyze = async (n: string, platform?: string) => { const f = await load(n); const pf = platform ?? detectFilePlatform(f).id; return { f, pf, res: buildAll(planSheets(f, pf), pf) }; };
const ctx: ImportCtx = { importId: 'imp1', source: { platform: 'shopify', store: 's1' }, fileName: 'x' };
const byName = (ps: ProductDraft[], n: string) => ps.find((p) => p.name === n)!;
const plan = (db: DB, ps: ProductDraft[], src = ctx.source): { items: PlannedItem[]; cats: DetectedCat[] } => {
  const cats = detectCategories(ps, db.offerCategories); const { cats: newCats, ids } = materializeCategories(db, 'c1', cats);
  db.offerCategories = [...db.offerCategories, ...newCats]; const ix = buildIndex(db, 'c1', src);
  return { cats, items: ps.filter((p) => p.include).map((draft) => ({ draft, categoryId: ids.get(resolveCategoryKey(draft, cats) ?? ''), match: matchProduct(draft, ix) })) };
};
const opts = { mode: 'skip' as const, updateGroups: UPDATE_FIELDS.filter((g) => g.defaultOn).map((g) => g.id), reviewChoices: {}, ctx, orderStart: 1 };

describe('parsing', () => {
  it('reads CSV with UTF-8 BOM, .xlsx with several Arabic sheets, and legacy .xls', async () => {
    expect((await load('shopify.csv')).sheets[0].rows.length).toBe(8);
    const x = await load('arabic-store.xlsx'); expect(x.sheets.map((s) => s.name)).toEqual(['منتجات', 'نسائي']); expect(x.sheets[0].rows[0][0]).toBe('قميص قطن');
    const l = await load('legacy.xls'); expect(l.kind).toBe('xls'); expect(l.sheets[0].rows.length).toBe(2);
  });
  it('rejects wrong types and fake Excel files', async () => {
    await expect(parseCatalogFile(new TextEncoder().encode('hello').buffer as ArrayBuffer, 'a.xlsx')).rejects.toBeInstanceOf(CatalogParseError);
    await expect(parseCatalogFile(new ArrayBuffer(4), 'a.pdf')).rejects.toMatchObject({ code: 'type' });
  });
});
describe('numbers & headers', () => {
  it('parses Arabic digits, separators and currencies; empty is null not 0', () => {
    expect(parseNumber('٣٥٠').value).toBe(350); expect(parseNumber('١٬٢٠٠').value).toBe(1200); expect(parseNumber('1,250.50').value).toBe(1250.5); expect(parseNumber('1.250,50').value).toBe(1250.5);
    expect(parseNumber('12,5').value).toBe(12.5); expect(parseNumber('30,000').value).toBe(30000); expect(parseNumber('EGP 450').value).toBe(450); expect(parseNumber('450 جنيه').value).toBe(450);
    expect(parseNumber('').value).toBeNull(); expect(parseNumber('abc').invalid).toBe(true); expect(parseNumber('-5').invalid).toBe(true);
  });
  it('maps alternative English and Arabic column names', () => {
    expect(autoMap(['Title', 'Variant Price', 'Variant SKU', 'Image Src', 'Product Type']).mapping).toEqual(['name', 'sellingPrice', 'variantSku', 'image', 'productType']);
    expect(autoMap(['اسم المنتج', 'السعر', 'كود المنتج', 'صورة المنتج', 'التصنيف']).mapping).toEqual(['name', 'sellingPrice', 'sku', 'image', 'category']);
    expect(normHeader('  الـسعر؟ ')).toBe('السعر');
  });
  it('status words', () => { expect(parseStatus('Draft')).toBe('draft'); expect(parseStatus('نعم')).toBe('active'); expect(parseStatus('مؤرشف')).toBe('archived'); expect(parseStatus('weird')).toBeNull(); });
});
describe('platforms & variant grouping', () => {
  it('detects Shopify / WooCommerce / Salla-style exports', async () => {
    expect((await analyze('shopify.csv')).pf).toBe('shopify'); expect((await analyze('woocommerce.csv')).pf).toBe('woocommerce'); expect((await analyze('salla-style.csv')).pf).toBe('salla'); expect((await analyze('custom-problems.csv')).pf).toBe('custom');
  });
  it('Shopify: groups rows by handle — 3 products, 5 variants, extra image rows are not variants', async () => {
    const { res } = await analyze('shopify.csv'); expect(res.rows).toBe(8); expect(res.products.length).toBe(3);
    const tee = byName(res.products, 'Oversize T-Shirt'); expect(tee.variants.length).toBe(4); expect(tee.images.length).toBe(2);
    expect(tee.variants.map((v) => v.sku)).toEqual(['TEE-BLK-M', 'TEE-BLK-L', 'TEE-WHT-M', 'TEE-WHT-L']);
    expect(tee.variants[0].attrs).toEqual({ color: 'Black', size: 'Medium' }); expect(tee.variants[2]).toMatchObject({ price: 480, originalPrice: 550, cost: 210, stock: 0 });
    expect(tee.price).toBe(450); expect(tee.stock).toBe(25); expect(tee.cost).toBeNull(); // costs differ per variant: parent cost N/A, not an average
    expect(tee.categories[0]).toBe('Apparel > Clothing > Shirts'); expect(byName(res.products, 'Classic Cap')).toMatchObject({ sku: 'CAP-1', price: 199, stock: 30 });
    expect(byName(res.products, 'Denim Jacket').status).toBe('draft');
  });
  it('WooCommerce: variations attach to the variable parent; orphan variation is an error', async () => {
    const { res } = await analyze('woocommerce.csv'); const h = byName(res.products, 'Cotton Hoodie');
    expect(h.variants.length).toBe(3); expect(h.variants[1]).toMatchObject({ price: 750, originalPrice: 900 }); expect(h.categories).toEqual(['Clothing > Hoodies', 'Winter']); expect(h.images.length).toBe(2);
    expect(byName(res.products, 'Sport Socks').variants.length).toBe(0);
    const orphan = res.products.find((p) => p.name === 'Orphan variation')!; expect(orphan.issues.some((i) => i.code === 'orphanVariant')).toBe(true); expect(orphan.include).toBe(false);
  });
  it('never merges products by similar names', async () => {
    const { res } = await analyze('custom-problems.csv'); expect(res.products.filter((p) => p.name.startsWith('Wooden Chair')).length).toBe(2);
  });
  it('explicit Parent Product ID (template) groups variants', async () => {
    const { res } = await analyze('template-filled.csv'); expect(res.products.length).toBe(1); expect(res.products[0].variants.length).toBe(2); expect(res.products[0].price).toBe(90);
  });
  it('Arabic Excel: two sheets, Arabic digits, grouped by product id, hierarchy', async () => {
    const { res } = await analyze('arabic-store.xlsx'); expect(res.sheets.length).toBe(2); expect(res.products.length).toBe(3);
    const shirt = byName(res.products, 'قميص قطن'); expect(shirt.variants.length).toBe(2); expect(shirt.price).toBe(350); expect(byName(res.products, 'حذاء رياضي')).toMatchObject({ price: 1200, originalPrice: 1500 });
  });
});
describe('validation', () => {
  it('detects missing names, invalid/negative/missing prices, duplicate SKUs, bad images, stock and status issues', async () => {
    const { res } = await analyze('custom-problems.csv'); const codes = (n: string) => byName(res.products, n).issues.map((i) => i.code);
    expect(res.products.find((p) => p.sku === 'NONAME-1')!.issues.map((i) => i.code)).toContain('missingName');
    expect(codes('Wooden Chair Duplicate')).toContain('duplicateSku'); expect(codes('Wooden Chair')).not.toContain('duplicateSku');
    expect(codes('Bad Price Table')).toContain('invalidPrice'); expect(codes('Negative Lamp')).toContain('negativePrice');
    expect(codes('No Price Sofa')).toEqual(expect.arrayContaining(['missingPrice', 'invalidImage'])); expect(byName(res.products, 'No Price Sofa').price).toBeNull();
    expect(codes('Stock Issue Desk')).toEqual(expect.arrayContaining(['invalidStock', 'unsupportedStatus', 'missingCategory'])); expect(byName(res.products, 'Stock Issue Desk').stock).toBeNull();
    expect(codes('Dollar Item')).toContain('currencyMixed'); expect(codes('Free Gift')).toContain('zeroPrice');
    expect(byName(res.products, 'Wooden Chair').price).toBe(1250.5);
    expect(res.products.filter((p) => p.include).length).toBe(res.products.length - 4); // dup sku, no name, bad price, negative are excluded; the rest import
  });
  it('re-validation after inline fixes clears the issue', async () => {
    const { res } = await analyze('custom-problems.csv'); const d = byName(res.products, 'Wooden Chair Duplicate'); d.sku = 'CH-2'; validateProducts(res.products); expect(d.issues.some((i) => i.code === 'duplicateSku')).toBe(false);
  });
});
describe('categories', () => {
  it('keeps hierarchy, proposes creation and reuses existing categories', async () => {
    const { res } = await analyze('shopify.csv'); const db = emptyDb();
    const cats = detectCategories(res.products, db.offerCategories); expect(cats.map((c) => c.key)).toEqual(expect.arrayContaining(['apparel', 'apparel > clothing', 'apparel > clothing > shirts', 'apparel > accessories']));
    expect(cats.find((c) => c.key === 'apparel > clothing')!.parentKey).toBe('apparel'); expect(cats.every((c) => c.action === 'create')).toBe(true);
    db.offerCategories = [{ id: 'oc_x', clientId: 'c1', name: 'Apparel', createdAt: '', updatedAt: '' } as never];
    expect(detectCategories(res.products, db.offerCategories).find((c) => c.key === 'apparel')).toMatchObject({ action: 'existing', existingId: 'oc_x' });
  });
  it('merge + rename produce one category', async () => {
    const { res } = await analyze('shopify.csv'); const cats = detectCategories(res.products, []);
    cats.find((c) => c.key === 'apparel > accessories')!.action = 'merge'; cats.find((c) => c.key === 'apparel > accessories')!.mergeInto = 'apparel > clothing'; cats.find((c) => c.key === 'apparel')!.rename = 'Fashion';
    const { cats: made, ids } = materializeCategories(emptyDb(), 'c1', cats); expect(made.find((c) => c.name === 'Fashion')).toBeTruthy(); expect(ids.get('apparel > accessories')).toBe(ids.get('apparel > clothing'));
    expect(made.find((c) => c.name === 'Clothing')!.parentId).toBe(made.find((c) => c.name === 'Fashion')!.id);
  });
});
describe('import execution, duplicates, updates, rollback', () => {
  it('creates parent products with their variants; repeated import skips existing (default mode)', async () => {
    const { res } = await analyze('shopify.csv'); const db0 = emptyDb(); db0.clients = [{ id: 'c1' } as never];
    const p1 = plan(db0, res.products); const r1 = applyBatch(db0, 'c1', p1.items, opts); expect(r1.created).toBe(3); expect(r1.db.offers.length).toBe(3);
    const tee = r1.db.offers.find((o) => o.name === 'Oversize T-Shirt')!; expect(tee.variants.length).toBe(4); expect(tee).toMatchObject({ pricingModel: 'range', minPrice: 450, maxPrice: 480, kind: 'product', source: { platform: 'shopify', importId: 'imp1' } });
    expect(catalogPrice(tee)).toBe(450);
    const again = (await analyze('shopify.csv')).res; const p2 = plan(r1.db, again.products); expect(p2.items.every((i) => i.match)).toBe(true);
    const r2 = applyBatch(r1.db, 'c1', p2.items, opts); expect(r2.created).toBe(0); expect(r2.skipped).toBe(3); expect(r2.db.offers.length).toBe(3);
  });
  it('matches by SKU across a different platform label and never by name', async () => {
    const { res } = await analyze('shopify.csv'); const db0 = emptyDb(); const r1 = applyBatch(db0, 'c1', plan(db0, res.products).items, opts);
    const renamed = (await analyze('shopify-newer.csv')).res; byName(renamed.products, 'Classic Cap').name = 'Totally different name'; const ix = buildIndex(r1.db, 'c1', { platform: 'other', store: '' });
    expect(matchProduct(byName(renamed.products, 'Totally different name'), ix)?.by).toBe('sku');
    const x = { ...byName(renamed.products, 'Classic Cap'), sku: undefined, variants: [], externalId: undefined } as ProductDraft; expect(matchProduct(x, ix)).toBeNull();
  });
  it('update mode changes catalog fields only and never touches marketing data; empty imports never erase values', async () => {
    const { res } = await analyze('shopify.csv'); const db0 = emptyDb(); let db = applyBatch(db0, 'c1', plan(db0, res.products).items, opts).db;
    db = { ...db, offers: db.offers.map((o) => (o.name === 'Oversize T-Shirt' ? { ...o, roles: ['hero'], priority: 'high', valueProp: 'MY STRATEGY', idealCustomer: 'Gen Z', monthlyRevenue: 99999, description: 'manual copy' } : o)) };
    const newer = (await analyze('shopify-newer.csv')).res; const p = plan(db, newer.products);
    const r = applyBatch(db, 'c1', p.items, { ...opts, mode: 'update' }); expect(r.updated).toBeGreaterThan(0); expect(r.created).toBe(0);
    const tee = r.db.offers.find((o) => o.name === 'Oversize T-Shirt')!; expect(tee.variants[0].price).toBe(420); expect(tee.minPrice).toBe(420);
    expect(tee).toMatchObject({ roles: ['hero'], priority: 'high', valueProp: 'MY STRATEGY', idealCustomer: 'Gen Z', monthlyRevenue: 99999, description: 'manual copy' });
    expect(r.db.offers.length).toBe(3); // nothing deleted although... nothing absent either
  });
  it('products absent from a newer file are never deleted', async () => {
    const { res } = await analyze('shopify.csv'); const db0 = emptyDb(); const db = applyBatch(db0, 'c1', plan(db0, res.products).items, opts).db;
    const partial = { ...(await analyze('shopify.csv')).res }; partial.products = partial.products.filter((p) => p.name === 'Classic Cap'); const r = applyBatch(db, 'c1', plan(db, partial.products).items, { ...opts, mode: 'update' });
    expect(r.db.offers.length).toBe(3);
  });
  it('review mode applies only the approved field groups', async () => {
    const { res } = await analyze('shopify.csv'); const db0 = emptyDb(); const db = applyBatch(db0, 'c1', plan(db0, res.products).items, opts).db;
    const newer = (await analyze('shopify-newer.csv')).res; const p = plan(db, newer.products); const key = p.items.find((i) => i.draft.name === 'Oversize T-Shirt')!.draft.key;
    const none = applyBatch(db, 'c1', p.items, { ...opts, mode: 'review', reviewChoices: {} }); expect(none.updated).toBe(0);
    const some = applyBatch(db, 'c1', p.items, { ...opts, mode: 'review', reviewChoices: { [key]: ['price'] } }); expect(some.updated).toBe(1);
    expect(diffProduct(db.offers.find((o) => o.name === 'Oversize T-Shirt')!, { unitCost: 1 }, ['cost'])[0]).toMatchObject({ key: 'unitCost', after: 1 });
  });
  it('rollback removes created products and categories, restores updates, keeps products that are linked or edited', async () => {
    const { res } = await analyze('shopify.csv'); const db0 = emptyDb(); const p = plan(db0, res.products); const r1 = applyBatch(db0, 'c1', p.items, opts);
    const made = { ...r1.db, offerCategories: db0.offerCategories }; r1.changes.createdCategories = made.offerCategories.map((c) => c.id);
    const cap = made.offers.find((o) => o.name === 'Classic Cap')!; const rb = rollbackCatalogImport(made, r1.changes, (id) => (id === cap.id ? 2 : 0));
    expect(rb.removed).toBe(2); expect(rb.kept).toEqual([cap.id]); expect(rb.db.offers.length).toBe(1);
    const newer = (await analyze('shopify-newer.csv')).res; const base = applyBatch(emptyDb(), 'c1', plan(emptyDb(), (await analyze('shopify.csv')).res.products).items, opts).db;
    const up = applyBatch(base, 'c1', plan(base, newer.products).items, { ...opts, mode: 'update' }); const back = rollbackCatalogImport(up.db, up.changes, () => 0);
    expect(back.restored).toBeGreaterThan(0); expect(back.db.offers.find((o) => o.name === 'Oversize T-Shirt')!.minPrice).toBe(450);
  });
});
describe('business brief pricing from the catalog', () => {
  const mk = (n: number, price: number | null, extra: Record<string, unknown> = {}) => ({ id: `o${n}`, clientId: 'c1', kind: 'product', pricingModel: 'fixed', fixedPrice: price, currency: 'EGP', catalogStatus: 'active', ...extra });
  it('uses parent prices (no variant double counting), median, mean, counts; never (min+max)/2', () => {
    const offers = [mk(1, 100), mk(2, 200), mk(3, 900, { variants: [{ price: 900 }, { price: 950 }, { price: 990 }] }), mk(4, 400), mk(5, null), mk(6, 50, { archived: 'yes' }), mk(7, 5, { currency: 'USD' }), mk(8, 70, { pricingModel: 'subscription', subscriptionPrice: 70 })] as never[];
    const r = catalogPricing(offers, 'EGP'); expect(r).toMatchObject({ min: 100, max: 900, avg: 400, median: 300, priced: 4, activeProducts: 7, basis: 'parent' }); expect(r.avg).not.toBe((100 + 900) / 2); expect(r.excluded).toBe(3);
  });
  it('needs 3 prices for an average; range products use the lowest variant price', () => {
    expect(catalogPricing([mk(1, 100), mk(2, 200)] as never[], 'EGP')).toMatchObject({ min: 100, max: 200, avg: null, median: null });
    expect(catalogPrice({ pricingModel: 'range', minPrice: 450, maxPrice: 480 } as never)).toBe(450);
  });
});
describe('marketing groups', () => {
  it('rule-based and manual groups; missing margin never matches', () => {
    const cats = [{ id: 'a', clientId: 'c1' }, { id: 'b', clientId: 'c1', parentId: 'a' }] as never[];
    const offers = [{ id: '1', clientId: 'c1', categoryId: 'b', pricingModel: 'fixed', fixedPrice: 300, unitCost: 100 }, { id: '2', clientId: 'c1', categoryId: 'a', pricingModel: 'fixed', fixedPrice: 800 }, { id: '3', clientId: 'c2', categoryId: 'a', pricingModel: 'fixed', fixedPrice: 10 }] as never[];
    expect(groupMembers({ clientId: 'c1', type: 'rule', rules: [{ field: 'category', op: 'is', value: 'a' }] } as never, offers, cats).map((o) => o.id)).toEqual(['1', '2']);
    expect(groupMembers({ clientId: 'c1', type: 'rule', rules: [{ field: 'price', op: 'lt', value: 500 }] } as never, offers, cats).map((o) => o.id)).toEqual(['1']);
    expect(groupMembers({ clientId: 'c1', type: 'rule', rules: [{ field: 'margin', op: 'gt', value: 50 }] } as never, offers, cats).map((o) => o.id)).toEqual(['1']);
    expect(groupMembers({ clientId: 'c1', type: 'manual', offerIds: ['2', '3'] } as never, offers, cats).map((o) => o.id)).toEqual(['2']);
  });
});
