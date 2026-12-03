/** Product import field catalogue + platform adapters. Everything deterministic — no AI is needed for structured exports. */
export type FieldGroup = 'basic' | 'pricing' | 'inventory' | 'variants' | 'media' | 'status';
export interface CatalogField { id: string; group: FieldGroup; en: string; ar: string; required?: boolean; multi?: boolean; syn: string[] }

const F = (id: string, group: FieldGroup, en: string, ar: string, syn: string[], extra: Partial<CatalogField> = {}): CatalogField => ({ id, group, en, ar, syn, ...extra });

/** Synonyms are compared after `normHeader` (case, diacritics, hamza, punctuation removed), so write them naturally. */
export const FIELDS: CatalogField[] = [
  F('name', 'basic', 'Product name', 'اسم المنتج', ['title', 'name', 'product name', 'product title', 'item name', 'item', 'name (en)', 'name (ar)', 'اسم المنتج', 'أسم المنتج', 'الاسم', 'اسم', 'عنوان المنتج', 'المنتج', 'اسم الصنف'], { required: true }),
  F('productId', 'basic', 'Product ID', 'رقم المنتج', ['product id', 'id', 'product_id', 'item id', 'رقم المنتج', 'معرف المنتج', 'المعرف']),
  F('externalId', 'basic', 'External product ID', 'المعرف الخارجي', ['external id', 'external product id', 'external_id', 'store product id', 'المعرف الخارجي']),
  F('handle', 'basic', 'Handle / slug', 'الرابط المختصر', ['handle', 'slug', 'permalink', 'url handle', 'الرابط المختصر']),
  F('sku', 'basic', 'SKU', 'كود المنتج (SKU)', ['sku', 'product sku', 'item sku', 'كود المنتج', 'رمز المنتج', 'رمز المنتج sku', 'كود', 'sku المنتج', 'رقم الصنف']),
  F('barcode', 'basic', 'Barcode', 'الباركود', ['barcode', 'variant barcode', 'gtin', 'ean', 'upc', 'isbn', 'الباركود', 'باركود']),
  F('description', 'basic', 'Description', 'الوصف', ['description', 'body html', 'body (html)', 'long description', 'details', 'الوصف', 'وصف المنتج', 'تفاصيل المنتج', 'وصف']),
  F('shortDescription', 'basic', 'Short description', 'وصف مختصر', ['short description', 'excerpt', 'summary', 'وصف مختصر', 'وصف قصير', 'نبذة']),
  F('brand', 'basic', 'Brand', 'العلامة التجارية', ['brand', 'vendor', 'manufacturer', 'brands', 'العلامة التجارية', 'الماركة', 'ماركة', 'البراند', 'براند']),
  F('productType', 'basic', 'Product type', 'نوع المنتج', ['product type', 'type', 'نوع المنتج', 'النوع']),
  F('category', 'basic', 'Main category', 'التصنيف الرئيسي', ['category', 'categories', 'product category', 'main category', 'collection', 'collections', 'التصنيف', 'تصنيف المنتج', 'القسم', 'الفئة', 'الفئات', 'التصنيفات', 'الصنف']),
  F('subcategory', 'basic', 'Subcategory', 'التصنيف الفرعي', ['subcategory', 'sub category', 'sub-category', 'التصنيف الفرعي', 'الفئة الفرعية', 'القسم الفرعي']),
  F('tags', 'basic', 'Tags', 'الوسوم', ['tags', 'tag', 'keywords', 'labels', 'الوسوم', 'الكلمات المفتاحية', 'وسوم']),
  F('sellingPrice', 'pricing', 'Selling price', 'سعر البيع', ['price', 'selling price', 'variant price', 'sale price now', 'current price', 'السعر', 'سعر البيع', 'سعر المنتج', 'سعر']),
  F('regularPrice', 'pricing', 'Regular price', 'السعر العادي', ['regular price', 'regular_price', 'list price', 'msrp', 'السعر العادي', 'السعر الاساسي']),
  F('originalPrice', 'pricing', 'Original price', 'السعر الأصلي', ['original price', 'compare at price', 'variant compare at price', 'compare_at_price', 'old price', 'was price', 'السعر الاصلي', 'السعر قبل الخصم', 'السعر القديم']),
  F('discountedPrice', 'pricing', 'Discounted price', 'السعر بعد الخصم', ['discounted price', 'sale price', 'sale_price', 'special price', 'offer price', 'السعر بعد الخصم', 'السعر المخفض', 'سعر الخصم', 'سعر العرض', 'سعر التخفيض']),
  F('cost', 'pricing', 'Cost price', 'سعر التكلفة', ['cost', 'cost price', 'cost per item', 'unit cost', 'purchase price', 'wholesale price', 'سعر التكلفة', 'التكلفة', 'تكلفة المنتج', 'سعر الشراء']),
  F('currency', 'pricing', 'Currency', 'العملة', ['currency', 'currency code', 'العملة']),
  F('tax', 'pricing', 'Tax information', 'الضريبة', ['tax', 'tax class', 'tax status', 'taxable', 'variant taxable', 'vat', 'tax code', 'الضريبة', 'ضريبة', 'ضريبة القيمة المضافة']),
  F('stock', 'inventory', 'Stock quantity', 'الكمية المتاحة', ['stock', 'stock quantity', 'quantity', 'qty', 'inventory', 'variant inventory qty', 'inventory quantity', 'الكمية', 'المخزون', 'الكمية المتاحة', 'كمية المخزون', 'المتوفر']),
  F('stockStatus', 'inventory', 'Stock status', 'حالة المخزون', ['stock status', 'in stock', 'in stock?', 'stock_status', 'حالة المخزون', 'حالة التوفر']),
  F('availability', 'inventory', 'Availability', 'التوفر', ['availability', 'available', 'available for sale', 'التوفر', 'متاح']),
  F('trackInventory', 'inventory', 'Inventory tracking', 'تتبع المخزون', ['track inventory', 'variant inventory tracker', 'manage stock', 'manage stock?', 'inventory tracker', 'تتبع المخزون']),
  F('variantId', 'variants', 'Variant ID', 'رقم الخيار', ['variant id', 'variation id', 'variant_id', 'رقم الخيار', 'معرف الخيار']),
  F('parentId', 'variants', 'Parent product ID', 'رقم المنتج الأب', ['parent', 'parent id', 'parent product id', 'parent_id', 'parent sku', 'parent product', 'رقم المنتج الاب', 'المنتج الاب', 'المنتج الرئيسي']),
  F('variantSku', 'variants', 'Variant SKU', 'كود الخيار', ['variant sku', 'variation sku', 'كود الخيار', 'sku الخيار']),
  F('color', 'variants', 'Color', 'اللون', ['color', 'colour', 'colors', 'variant color', 'اللون', 'لون', 'الالوان']),
  F('size', 'variants', 'Size', 'المقاس', ['size', 'sizes', 'variant size', 'المقاس', 'مقاس', 'الحجم', 'المقاسات']),
  F('material', 'variants', 'Material', 'الخامة', ['material', 'fabric', 'الخامة', 'خامة', 'المادة']),
  F('model', 'variants', 'Model', 'الموديل', ['model', 'model number', 'الموديل', 'موديل']),
  F('optionName1', 'variants', 'Option 1 name', 'اسم الخيار 1', ['option1 name', 'option 1 name', 'attribute 1 name', 'اسم الخيار 1']),
  F('optionValue1', 'variants', 'Option 1 value', 'قيمة الخيار 1', ['option1 value', 'option 1 value', 'attribute 1 value(s)', 'attribute 1 value', 'قيمة الخيار 1']),
  F('optionName2', 'variants', 'Option 2 name', 'اسم الخيار 2', ['option2 name', 'option 2 name', 'attribute 2 name', 'اسم الخيار 2']),
  F('optionValue2', 'variants', 'Option 2 value', 'قيمة الخيار 2', ['option2 value', 'option 2 value', 'attribute 2 value(s)', 'attribute 2 value', 'قيمة الخيار 2']),
  F('optionName3', 'variants', 'Option 3 name', 'اسم الخيار 3', ['option3 name', 'option 3 name', 'attribute 3 name', 'اسم الخيار 3']),
  F('optionValue3', 'variants', 'Option 3 value', 'قيمة الخيار 3', ['option3 value', 'option 3 value', 'attribute 3 value(s)', 'attribute 3 value', 'قيمة الخيار 3']),
  F('variantPrice', 'variants', 'Variant price', 'سعر الخيار', ['variant selling price', 'سعر الخيار']),
  F('variantCost', 'variants', 'Variant cost', 'تكلفة الخيار', ['variant cost', 'variant cost price', 'تكلفة الخيار']),
  F('variantStock', 'variants', 'Variant stock', 'مخزون الخيار', ['variant stock', 'variant quantity', 'مخزون الخيار', 'كمية الخيار']),
  F('image', 'media', 'Main product image', 'صورة المنتج الرئيسية', ['image', 'image url', 'image src', 'main image', 'featured image', 'thumbnail', 'thumb', 'image link', 'صورة المنتج', 'الصورة', 'الصورة الرئيسية', 'رابط الصورة', 'صورة']),
  F('images', 'media', 'Additional images', 'صور إضافية', ['images', 'additional images', 'gallery', 'image urls', 'image 2', 'image 3', 'gallery images', 'صور اضافية', 'الصور', 'صور المنتج', 'معرض الصور'], { multi: true }),
  F('video', 'media', 'Product video URL', 'رابط فيديو المنتج', ['video', 'video url', 'product video', 'رابط الفيديو', 'فيديو المنتج']),
  F('url', 'media', 'Product page URL', 'رابط صفحة المنتج', ['url', 'product url', 'product link', 'link', 'page url', 'رابط المنتج', 'رابط صفحة المنتج', 'الرابط']),
  F('status', 'status', 'Status', 'الحالة', ['status', 'product status', 'published', 'is published', 'visible', 'active', 'هل المنتج مفعل', 'حالة المنتج', 'الحالة', 'منشور', 'مفعل', 'نشط']),
];
export const FIELD_BY_ID: Record<string, CatalogField> = Object.fromEntries(FIELDS.map((f) => [f.id, f]));
export const GROUP_LABEL: Record<FieldGroup, [string, string]> = { basic: ['Basic information', 'معلومات أساسية'], pricing: ['Pricing', 'التسعير'], inventory: ['Inventory', 'المخزون'], variants: ['Variants', 'الخيارات'], media: ['Media', 'الوسائط'], status: ['Status', 'الحالة'] };

/** Normalises a column header: lower-case, Arabic diacritics / tatweel removed, hamza and ya/ta-marbuta unified, punctuation dropped. */
export function normHeader(h: string): string {
  return h.toLowerCase().replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[_\-./:؟?!()[\]{}"'،,|]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const SYN_INDEX = new Map<string, string>();
for (const f of FIELDS) for (const s of f.syn) { const k = normHeader(s); if (!SYN_INDEX.has(k)) SYN_INDEX.set(k, f.id); }

export type Grouping = 'handle' | 'parent' | 'externalId' | 'none';
export interface Adapter {
  id: string; label: string; ar: string; /** true = verified against the platform's documented export format; false = best effort from common column names */ verified: boolean;
  /** 0..1 confidence that the headers belong to this platform */
  detect: (headers: string[]) => number;
  /** platform-specific header → field overrides (normalised headers) */
  syn?: Record<string, string>;
  grouping: Grouping[];
}
const has = (hs: Set<string>, ...k: string[]) => k.filter((x) => hs.has(normHeader(x))).length;
export const ADAPTERS: Adapter[] = [
  { id: 'shopify', label: 'Shopify', ar: 'Shopify', verified: true, grouping: ['handle'],
    detect: (h) => { const s = new Set(h.map(normHeader)); const n = has(s, 'Handle', 'Title', 'Variant SKU', 'Variant Price', 'Option1 Name', 'Image Src', 'Body (HTML)', 'Vendor'); return n >= 4 ? Math.min(1, n / 6) : 0; },
    syn: { 'type': 'productType', 'product category': 'category', 'variant inventory qty': 'stock', 'variant sku': 'sku', 'variant price': 'sellingPrice', 'variant compare at price': 'originalPrice', 'variant grams': '', 'cost per item': 'cost', 'status': 'status', 'published': '' } },
  { id: 'woocommerce', label: 'WooCommerce', ar: 'WooCommerce', verified: true, grouping: ['parent'],
    detect: (h) => { const s = new Set(h.map(normHeader)); const n = has(s, 'Type', 'Parent', 'Regular price', 'Sale price', 'Categories', 'Tax class', 'In stock?', 'Short description'); return n >= 4 && s.has('regular price') ? Math.min(1, n / 6) : 0; },
    syn: { 'id': 'productId', 'categories': 'category', 'type': 'productType', 'regular price': 'regularPrice', 'sale price': 'discountedPrice', 'stock': 'stock', 'in stock': 'stockStatus', 'published': 'status', 'images': 'images', 'parent': 'parentId', 'name': 'name' } },
  { id: 'salla', label: 'Salla', ar: 'سلة', verified: false, grouping: ['parent', 'externalId'],
    detect: (h) => { const s = new Set(h.map(normHeader)); const n = has(s, 'سعر المنتج', 'تصنيف المنتج', 'نوع المنتج', 'سعر التكلفة', 'رمز المنتج sku', 'هل المنتج مفعل؟', 'صورة المنتج', 'السعر المخفض'); return n >= 3 ? Math.min(1, n / 5) : 0; },
    syn: { 'نوع المنتج': 'productType', 'تصنيف المنتج': 'category' } },
  { id: 'zid', label: 'Zid', ar: 'زد', verified: false, grouping: ['parent', 'externalId'],
    detect: (h) => { const s = new Set(h.map(normHeader)); const n = has(s, 'name (ar)', 'name (en)', 'sale price', 'categories', 'is published', 'quantity', 'sku', 'images'); return n >= 4 && (s.has('name ar') || s.has('name en')) ? Math.min(1, n / 6) : 0; },
    syn: { 'name en': 'name', 'name ar': 'name', 'is published': 'status' } },
  { id: 'easyorders', label: 'Easy Orders', ar: 'إيزي أوردرز', verified: false, grouping: ['parent', 'externalId'],
    detect: (h) => { const s = new Set(h.map(normHeader)); const n = has(s, 'slug', 'thumb', 'sale price', 'taxonomies', 'product name', 'price', 'sku', 'category'); return n >= 4 && (s.has('thumb') || s.has('taxonomies')) ? Math.min(1, n / 6) : 0; },
    syn: { 'taxonomies': 'category', 'thumb': 'image' } },
  { id: 'custom', label: 'Custom file', ar: 'ملف مخصص', verified: true, grouping: ['handle', 'parent', 'externalId'], detect: () => 0.01 },
];
export const ADAPTER_BY_ID: Record<string, Adapter> = Object.fromEntries(ADAPTERS.map((a) => [a.id, a]));

export function detectPlatform(headers: string[]): { id: string; score: number } {
  let best = { id: 'custom', score: 0.01 };
  for (const a of ADAPTERS) { const s = a.detect(headers); if (s > best.score) best = { id: a.id, score: s }; }
  return best;
}

/** Column mapping: one entry per column — a field id, `attr:<name>` (custom variant attribute), or '' (ignored). */
export type Mapping = string[];
export interface MapResult { mapping: Mapping; confidence: ('exact' | 'platform' | 'fuzzy' | 'none')[] }
export function autoMap(headers: string[], platform = 'custom'): MapResult {
  const ad = ADAPTER_BY_ID[platform] ?? ADAPTER_BY_ID.custom; const used = new Set<string>(); const mapping: Mapping = []; const confidence: MapResult['confidence'] = [];
  const multi = new Set(FIELDS.filter((f) => f.multi).map((f) => f.id));
  const take = (i: number, id: string, c: MapResult['confidence'][number]) => { if (id && !used.has(id) || multi.has(id)) { mapping[i] = id; confidence[i] = c; if (id) used.add(id); return true; } return false; };
  const norms = headers.map(normHeader);
  // pass 1: platform-specific overrides, pass 2: exact synonyms, pass 3: whole-word containment (longest synonym wins)
  norms.forEach((n, i) => { const o = ad.syn?.[n]; if (o !== undefined && o !== '' && !(mapping[i] !== undefined)) take(i, o, 'platform'); });
  norms.forEach((n, i) => { if (mapping[i] !== undefined || !n) return; const id = SYN_INDEX.get(n); if (id) take(i, id, 'exact'); });
  norms.forEach((n, i) => {
    if (mapping[i] !== undefined || !n) return;
    let best: { id: string; len: number } | null = null;
    for (const [syn, id] of SYN_INDEX) if (syn.length >= 4 && (` ${n} `).includes(` ${syn} `) && (!best || syn.length > best.len)) best = { id, len: syn.length };
    if (best) take(i, best.id, 'fuzzy');
  });
  // image columns such as "Image 2", "Image Src 3" → additional images
  norms.forEach((n, i) => { if (mapping[i] === undefined && /^(image|صوره|image src|gallery)\s*\d+$/.test(n)) take(i, 'images', 'fuzzy'); });
  // Shopify-style: prefer the explicit price when both "Price" and "Variant Price" exist; leftovers are ignored (user can remap)
  headers.forEach((_, i) => { if (mapping[i] === undefined) { mapping[i] = ''; confidence[i] = 'none'; } });
  return { mapping, confidence };
}
