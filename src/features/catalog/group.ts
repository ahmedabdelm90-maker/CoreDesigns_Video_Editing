import type { NormRow } from './normalize';
import { isUrl, parseNumber, parseStatus, truthy, splitList, type CatalogStatus } from './normalize';
import type { Grouping } from './fields';

export type IssueCode = 'missingName' | 'invalidPrice' | 'negativePrice' | 'missingPrice' | 'zeroPrice' | 'duplicateSku' | 'duplicateId' | 'duplicateVariantSku' | 'missingCategory' | 'invalidImage' | 'invalidStock' | 'unsupportedStatus' | 'orphanVariant' | 'unattachedRow' | 'invalidUrl' | 'currencyMixed' | 'originalBelowPrice' | 'costAbovePrice';
export interface Issue { code: IssueCode; severity: 'error' | 'warning'; rowNum?: number; value?: string }
export interface VariantDraft { id: string; rowNum: number; sku?: string; variantId?: string; barcode?: string; attrs: Record<string, string>; price: number | null; originalPrice: number | null; cost: number | null; stock: number | null; image?: string; include: boolean }
export interface ProductDraft {
  key: string; include: boolean; sheet: string; rowNums: number[];
  name: string; productId?: string; externalId?: string; handle?: string; sku?: string; barcode?: string;
  description?: string; shortDescription?: string; brand?: string; productType?: string;
  /** raw category text(s) from the file — split into hierarchy by `categoryPath` */
  categories: string[]; subcategory?: string; tags: string[];
  currency?: string; price: number | null; originalPrice: number | null; cost: number | null; tax?: string;
  stock: number | null; stockStatus?: 'inStock' | 'outOfStock' | 'onBackorder'; trackInventory?: boolean;
  images: string[]; video?: string; url?: string; status: CatalogStatus;
  variants: VariantDraft[]; issues: Issue[];
  /** user-chosen category id (existing) or detected path key, set in the preview */
  categoryOverride?: string;
}

export const normKey = (s?: string) => (s ?? '').toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();

/** "Men > Shirts", "Men / Shirts" (with spaces) → ['Men','Shirts'] */
export const categoryPath = (raw: string): string[] => raw.split(/\s*(?:>|›|»|\s\/\s|\\)\s*/).map((x) => x.trim()).filter(Boolean);
export const pathKey = (p: string[]) => p.map(normKey).join(' > ');

interface PriceInfo { price: number | null; original: number | null; cost: number | null; invalid: boolean; negative: boolean; raw?: string }
function resolvePrice(f: Record<string, string>): PriceInfo {
  const p = (k: string) => parseNumber(f[k]);
  const sell = p('variantPrice').value != null || p('variantPrice').invalid ? p('variantPrice') : p('sellingPrice'); const reg = p('regularPrice'); const orig = p('originalPrice'); const disc = p('discountedPrice');
  const cost = p('variantCost').value != null ? p('variantCost') : p('cost');
  const invalid = [sell, reg, orig, disc, cost].some((x) => x.invalid && x.value == null) ; const negative = [sell, reg, orig, disc].some((x) => x.value != null && x.value < 0);
  const base = sell.value ?? reg.value; let price: number | null; let original: number | null = null;
  if (disc.value != null && base != null && disc.value < base) { price = disc.value; original = orig.value ?? base; }
  else if (disc.value != null && base == null) price = disc.value;
  else { price = base; original = orig.value != null && price != null && orig.value > price ? orig.value : null; }
  return { price, original, cost: cost.value != null && cost.value >= 0 ? cost.value : null, invalid, negative, raw: f.sellingPrice ?? f.variantPrice ?? f.regularPrice ?? f.discountedPrice };
}

const VARIANT_ATTRS = ['color', 'size', 'material', 'model'] as const;
function variantAttrs(r: NormRow): Record<string, string> {
  const a: Record<string, string> = {};
  for (const k of VARIANT_ATTRS) if (r.f[k]) a[k] = r.f[k];
  for (let i = 1; i <= 3; i++) { const n = r.f[`optionName${i}`], v = r.f[`optionValue${i}`]; if (v) { const key = (n || `option${i}`).trim(); if (!/^(title)$/i.test(key) || v.toLowerCase() !== 'default title') a[key.toLowerCase() === 'color' || key === 'اللون' ? 'color' : key.toLowerCase() === 'size' || key === 'المقاس' ? 'size' : key] = v; } }
  for (const [k, v] of Object.entries(r.attrs)) a[k] = v;
  return a;
}
const hasVariantData = (r: NormRow) => Object.keys(variantAttrs(r)).length > 0 || !!(r.f.variantSku || r.f.variantId);
const idOf = (r: NormRow) => r.f.externalId || r.f.productId;

/** Decides how rows belong together. Never groups by product name. */
export function pickGrouping(rows: NormRow[], allowed: Grouping[]): Grouping {
  const dupes = (get: (r: NormRow) => string | undefined) => { const seen = new Set<string>(); for (const r of rows) { const v = normKey(get(r)); if (!v) continue; if (seen.has(v)) return true; seen.add(v); } return false; };
  for (const g of allowed) {
    if (g === 'handle' && rows.some((r) => r.f.handle) && dupes((r) => r.f.handle)) return 'handle';
    if (g === 'parent' && rows.some((r) => r.f.parentId)) return 'parent';
    if (g === 'externalId' && dupes(idOf)) return 'externalId';
  }
  // generic fall-backs for custom files that did not specify a platform
  if (rows.some((r) => r.f.parentId)) return 'parent';
  if (dupes((r) => r.f.handle) && rows.some((r) => r.f.handle)) return 'handle';
  if (dupes(idOf)) return 'externalId';
  return 'none';
}

const refVariants = (s: string) => { const t = s.trim(); return [t, t.replace(/^id:/i, ''), t.replace(/^#/, '')]; };

export interface BuildOpts { grouping: Grouping[]; defaultCurrency?: string }
export interface BuildResult { products: ProductDraft[]; grouping: Grouping; rows: number }

export function buildProducts(rows: NormRow[], opts: BuildOpts): BuildResult {
  const grouping = pickGrouping(rows, opts.grouping);
  const groups: { rows: NormRow[]; orphans?: NormRow[] }[] = []; const orphanRows: NormRow[] = [];
  if (grouping === 'handle' || grouping === 'externalId') {
    const idx = new Map<string, number>(); let last = -1;
    for (const r of rows) {
      const k = normKey(grouping === 'handle' ? r.f.handle : idOf(r));
      if (!k) { if (grouping === 'handle' && last >= 0 && !r.f.name) { groups[last].rows.push(r); continue; } groups.push({ rows: [r] }); last = groups.length - 1; continue; }
      let gi = idx.get(k); if (gi == null) { gi = groups.length; groups.push({ rows: [] }); idx.set(k, gi); }
      groups[gi].rows.push(r); last = gi;
    }
  } else if (grouping === 'parent') {
    const parents: NormRow[] = []; const children: NormRow[] = [];
    for (const r of rows) (r.f.parentId && !/^(variable|simple|grouped|external)$/i.test(r.f.productType ?? '') ? children : parents).push(r);
    const index = new Map<string, number>();
    parents.forEach((r, i) => { groups.push({ rows: [r] }); for (const k of [r.f.productId, r.f.externalId, r.f.sku, r.f.handle]) if (k) for (const v of refVariants(k)) if (!index.has(normKey(v))) index.set(normKey(v), i); });
    for (const c of children) { const gi = refVariants(c.f.parentId).map((v) => index.get(normKey(v))).find((x) => x != null); if (gi == null) orphanRows.push(c); else groups[gi].rows.push(c); }
  } else for (const r of rows) groups.push({ rows: [r] });

  const products: ProductDraft[] = [];
  groups.forEach((g, gi) => products.push(draftFromRows(`p${gi + 1}`, g.rows, grouping, opts)));
  orphanRows.forEach((r, i) => { const p = draftFromRows(`o${i + 1}`, [r], 'none', opts); p.issues.push({ code: 'orphanVariant', severity: 'error', rowNum: r.rowNum, value: r.f.parentId }); p.include = false; products.push(p); });
  return { products, grouping, rows: rows.length };
}

function first<T>(rows: NormRow[], get: (r: NormRow) => T | undefined): T | undefined { for (const r of rows) { const v = get(r); if (v !== undefined && v !== '') return v; } return undefined; }

export function draftFromRows(key: string, rows: NormRow[], grouping: Grouping, opts: BuildOpts): ProductDraft {
  const issues: Issue[] = [];
  const head = rows.find((r) => r.f.name) ?? rows[0];
  const isParentRow = (r: NormRow) => grouping === 'parent' && rows.length > 1 && r === rows[0];
  // variant rows: Shopify continuation rows w/o any variant/price data only add images
  const variantRows = rows.filter((r) => !isParentRow(r) && (hasVariantData(r) || (rows.length > 1 && (r.f.sellingPrice || r.f.variantPrice || r.f.regularPrice || r.f.sku))));
  const vRows = variantRows.length ? variantRows : (hasVariantData(rows[0]) ? [rows[0]] : []);
  const variants: VariantDraft[] = vRows.map((r, i) => {
    const pr = resolvePrice(r.f); const st = parseNumber(r.f.variantStock ?? r.f.stock);
    if (pr.invalid) issues.push({ code: 'invalidPrice', severity: 'error', rowNum: r.rowNum, value: pr.raw });
    if (pr.negative) issues.push({ code: 'negativePrice', severity: 'error', rowNum: r.rowNum, value: pr.raw });
    if (st.invalid) issues.push({ code: 'invalidStock', severity: 'warning', rowNum: r.rowNum, value: r.f.variantStock ?? r.f.stock });
    return { id: `${key}-v${i + 1}`, rowNum: r.rowNum, sku: r.f.variantSku || r.f.sku, variantId: r.f.variantId || r.f.productId, barcode: r.f.barcode, attrs: variantAttrs(r), price: pr.price, originalPrice: pr.original, cost: pr.cost, stock: st.invalid ? null : st.value, image: r.f.image, include: true };
  });
  const base = resolvePrice(head.f); const baseStock = parseNumber(head.f.stock);
  if (!variants.length) {
    if (base.invalid) issues.push({ code: 'invalidPrice', severity: 'error', rowNum: head.rowNum, value: base.raw });
    if (base.negative) issues.push({ code: 'negativePrice', severity: 'error', rowNum: head.rowNum, value: base.raw });
    if (baseStock.invalid) issues.push({ code: 'invalidStock', severity: 'warning', rowNum: head.rowNum, value: head.f.stock });
  }
  // product-level numbers: from the cheapest variant (parent price convention) or the product row
  const priced = variants.filter((v) => v.price != null).sort((a, b) => (a.price as number) - (b.price as number));
  const price = variants.length ? (priced[0]?.price ?? null) : base.price;
  const original = variants.length ? (priced[0]?.originalPrice ?? null) : base.original;
  const costs = variants.map((v) => v.cost).filter((c): c is number => c != null);
  const cost = variants.length ? (costs.length && costs.every((c) => c === costs[0]) ? costs[0] : null) : base.cost;
  const stocks = variants.map((v) => v.stock).filter((s): s is number => s != null);
  const stock = variants.length ? (stocks.length ? stocks.reduce((a, b) => a + b, 0) : null) : baseStock.invalid ? null : baseStock.value;
  const statusRaw = first(rows, (r) => r.f.status); let status = parseStatus(statusRaw);
  if (statusRaw && status == null) issues.push({ code: 'unsupportedStatus', severity: 'warning', rowNum: head.rowNum, value: statusRaw });
  const avail = truthy(first(rows, (r) => r.f.stockStatus) ?? first(rows, (r) => r.f.availability));
  status = status ?? 'active';
  const images = [...new Set(rows.flatMap((r) => r.images))]; const goodImages = images.filter(isUrl);
  for (const u of images) if (!isUrl(u)) issues.push({ code: 'invalidImage', severity: 'warning', value: u.slice(0, 80) });
  const url = first(rows, (r) => r.f.url); if (url && !isUrl(url)) issues.push({ code: 'invalidUrl', severity: 'warning', value: url.slice(0, 80) });
  const video = first(rows, (r) => r.f.video);
  const name = (head.f.name ?? '').trim();
  if (!name) issues.push({ code: 'missingName', severity: 'error', rowNum: head.rowNum });
  const cats = [...new Set(rows.flatMap((r) => splitList(r.f.category, /[\n|;،]+|,(?!\s*\d)/)))];
  const pt = first(rows, (r) => r.f.productType); if (!cats.length && pt && !/^(simple|variable|variation|grouped|external|physical|digital|product|service)$/i.test(pt)) cats.push(pt);
  if (!cats.length) issues.push({ code: 'missingCategory', severity: 'warning', rowNum: head.rowNum });
  if (price == null && !variants.some((v) => v.price != null) && !base.invalid) issues.push({ code: 'missingPrice', severity: 'warning', rowNum: head.rowNum });
  if (price === 0) issues.push({ code: 'zeroPrice', severity: 'warning', rowNum: head.rowNum });
  if (price != null && cost != null && cost > price) issues.push({ code: 'costAbovePrice', severity: 'warning', rowNum: head.rowNum });
  const skuV = variants.map((v) => normKey(v.sku)).filter(Boolean); if (new Set(skuV).size < skuV.length) issues.push({ code: 'duplicateVariantSku', severity: 'warning', rowNum: head.rowNum });
  const currency = (first(rows, (r) => r.f.currency) ?? opts.defaultCurrency)?.toUpperCase().trim();
  return {
    key, include: !issues.some((i) => i.severity === 'error'), sheet: head.sheet, rowNums: rows.map((r) => r.rowNum), name,
    productId: head.f.productId, externalId: head.f.externalId, handle: first(rows, (r) => r.f.handle), sku: variants.length > 1 ? (head.f.sku && !head.f.variantSku ? head.f.sku : undefined) : (variants[0]?.sku ?? head.f.sku), barcode: variants.length > 1 ? undefined : head.f.barcode,
    description: first(rows, (r) => r.f.description), shortDescription: first(rows, (r) => r.f.shortDescription), brand: first(rows, (r) => r.f.brand), productType: first(rows, (r) => r.f.productType),
    categories: cats, subcategory: first(rows, (r) => r.f.subcategory), tags: [...new Set(rows.flatMap((r) => r.tags))], currency, price, originalPrice: original, cost, tax: first(rows, (r) => r.f.tax),
    stock, stockStatus: avail === false ? 'outOfStock' : avail === true ? 'inStock' : undefined, trackInventory: truthy(first(rows, (r) => r.f.trackInventory)) ?? undefined,
    images: goodImages, video, url: url && isUrl(url) ? url : undefined, status: status === 'active' && avail === false && stock === 0 ? 'outOfStock' : status, variants, issues,
  };
}
