import type { EntityType } from '../types';

/** Normalises Arabic/English text for matching: lower-case, strips tashkeel/tatweel, unifies alef/ya/ta-marbuta, drops punctuation. */
export const norm = (s: string) => s.toLowerCase()
  .replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

export interface FieldMap { fieldId: string; list?: boolean; num?: boolean; money?: boolean; kw: string[]; section?: string; review?: boolean; note?: string }

/** Business-wide fields → existing `businessProfiles` schema. Keywords are normalised (see norm()). */
export const BUSINESS_MAP: FieldMap[] = [
  { fieldId: 'overview', section: 'Overview', kw: ['business overview', 'company overview', 'about the company', 'about us', 'company profile', 'نبذه عن الشركه', 'نظره عامه', 'عن الشركه', 'وصف النشاط', 'نبذه عن النشاط', 'نبذه'] },
  { fieldId: 'model', section: 'Overview', kw: ['business model', 'نموذج العمل', 'نموذج البيزنس', 'نموذج الاعمال'] },
  { fieldId: 'targetMarkets', section: 'Overview', kw: ['target market', 'target markets', 'markets served', 'الاسواق المستهدفه', 'السوق المستهدف', 'الاسواق'] },
  { fieldId: 'objectives', list: true, section: 'Objectives & economics', kw: ['business objectives', 'business goals', 'company goals', 'objectives', 'goals', 'اهداف البيزنس', 'اهداف الشركه', 'الاهداف'] },
  { fieldId: 'unitEconomics', section: 'Objectives & economics', kw: ['unit economics', 'اقتصاديات الوحده'] },
  { fieldId: 'margins', section: 'Objectives & economics', kw: ['profit margin', 'profit margins', 'margins', 'هامش الربح', 'هوامش الربح'] },
  { fieldId: 'usp', section: 'Brand', kw: ['usp', 'unique selling proposition', 'unique selling point', 'نقطه البيع الفريده', 'ميزتنا الفريده'] },
  { fieldId: 'uvp', section: 'Brand', kw: ['uvp', 'value proposition', 'unique value proposition', 'عرض القيمه', 'القيمه المقدمه'] },
  { fieldId: 'positioning', section: 'Brand', kw: ['brand positioning', 'positioning', 'التموضع', 'تموضع البراند'] },
  { fieldId: 'personality', list: true, section: 'Brand', kw: ['brand personality', 'personality', 'شخصيه البراند', 'شخصيه العلامه'] },
  { fieldId: 'tone', section: 'Brand', kw: ['tone of voice', 'brand voice', 'tone', 'نبره الصوت', 'نبره البراند'] },
  { fieldId: 'guidelines', section: 'Brand', kw: ['brand guidelines', 'brand identity', 'design guidelines', 'ارشادات البراند', 'هويه البراند', 'الهويه البصريه'] },
  { fieldId: 'sw_s', list: true, section: 'SWOT', kw: ['strengths', 'strength', 'نقاط القوه', 'القوه'] },
  { fieldId: 'sw_w', list: true, section: 'SWOT', kw: ['weaknesses', 'weakness', 'نقاط الضعف', 'الضعف'] },
  { fieldId: 'sw_o', list: true, section: 'SWOT', kw: ['opportunities', 'opportunity', 'الفرص', 'فرص'] },
  { fieldId: 'sw_t', list: true, section: 'SWOT', kw: ['threats', 'threat', 'التهديدات', 'مخاطر'] },
  { fieldId: 'previousPerformance', section: 'Market context', kw: ['previous marketing', 'past marketing', 'previous campaigns', 'past campaigns', 'marketing results', 'الاداء التسويقي السابق', 'حملات سابقه', 'نتائج سابقه', 'الحملات السابقه'] },
  { fieldId: 'customerJourney', list: true, section: 'Market context', kw: ['customer journey', 'buyer journey', 'رحله العميل'] },
  { fieldId: 'challenges', list: true, section: 'Market context', kw: ['business challenges', 'challenges', 'pain points of the business', 'التحديات', 'تحديات'] },
  { fieldId: 'offerOverview', section: 'Offer', kw: ['products and services overview', 'products and services', 'products services overview', 'what we offer', 'general overview of products and services', 'نبذه عامه عن المنتجات والخدمات', 'نبذه عن المنتجات والخدمات', 'المنتجات والخدمات التي نقدمها', 'ما نقدمه'] },
  { fieldId: 'offerModel', section: 'Offer', kw: ['what does the business offer', 'offering type', 'business offering', 'ماذا يقدم البيزنس', 'نوع العرض'] },
  { fieldId: 'currency', section: 'Offer', kw: ['currency', 'pricing currency', 'العمله', 'العمله المستخدمه في التسعير'] },
  { fieldId: 'minPrice', section: 'Offer', num: true, kw: ['minimum price', 'lowest price', 'min price', 'اقل سعر', 'اقل سعر منتج او خدمه', 'الحد الادني للسعر'] },
  { fieldId: 'maxPrice', section: 'Offer', num: true, kw: ['maximum price', 'highest price', 'max price', 'اعلي سعر', 'اعلي سعر منتج او خدمه', 'الحد الاقصي للسعر'] },
  { fieldId: 'avgPrice', section: 'Offer', num: true, kw: ['average price', 'avg price', 'average product price', 'متوسط الاسعار', 'متوسط السعر', 'متوسط اسعار المنتجات والخدمات'] },
  { fieldId: 'pricingNotes', section: 'Offer', kw: ['pricing notes', 'pricing details', 'payment plans', 'installments', 'ملاحظات التسعير', 'ملاحظات حول التسعير', 'التقسيط', 'خطط الدفع'] },
  { fieldId: 'pricing', section: 'Offer', review: true, note: 'bizPrice', kw: ['price range', 'pricing', 'pricing overview', 'نطاق الاسعار', 'الاسعار', 'التسعير'] },
];

/** Product / service fields → existing `offers` schema. `money` fields are parsed to numbers (original text kept as evidence). */
export interface OfferMap extends FieldMap { money?: boolean; pct?: boolean; num?: boolean }
export const OFFER_MAP: OfferMap[] = [
  { fieldId: 'description', kw: ['description', 'about the product', 'overview', 'details', 'الوصف', 'وصف المنتج', 'وصف الخدمه', 'تفاصيل'] },
  { fieldId: 'kind', kw: ['type', 'kind', 'offer type', 'النوع', 'نوع العرض'] },
  { fieldId: 'category', kw: ['category', 'collection', 'segment of products', 'الفئه', 'التصنيف', 'القسم'] },
  { fieldId: 'price', money: true, kw: ['price', 'selling price', 'unit price', 'السعر', 'سعر البيع', 'سعر'] },
  { fieldId: 'unitCost', money: true, kw: ['cost', 'unit cost', 'cogs', 'cost of goods', 'delivery cost', 'التكلفه', 'تكلفه', 'تكلفه المنتج', 'تكلفه التنفيذ'] },
  { fieldId: 'targetCac', money: true, kw: ['target cac', 'cac'] },
  { fieldId: 'idealCustomer', kw: ['target audience', 'ideal customer', 'target customer', 'who is it for', 'الجمهور المستهدف', 'العميل المثالي', 'العميل المستهدف', 'الجمهور'] },
  { fieldId: 'problemsSolved', kw: ['problems solved', 'problem it solves', 'pain points', 'customer pain points', 'pains', 'problems', 'المشاكل', 'المشكله', 'نقاط الالم', 'مشاكل العميل'] },
  { fieldId: 'motivations', list: true, kw: ['motivations', 'buying motivations', 'purchase motivations', 'دوافع الشراء', 'الدوافع'] },
  { fieldId: 'objections', list: true, kw: ['objections', 'customer objections', 'اعتراضات', 'الاعتراضات', 'اعتراضات العملاء'] },
  { fieldId: 'valueProp', kw: ['value proposition', 'main value', 'value', 'عرض القيمه', 'القيمه المقدمه', 'القيمه'] },
  { fieldId: 'differentiation', kw: ['differentiation', 'what makes it different', 'competitive advantage', 'advantages', 'advantage', 'unique features', 'المميزات', 'ميزه تنافسيه', 'المزايا التنافسيه', 'ما يميزه', 'التميز'] },
  { fieldId: 'sellingPoints', list: true, kw: ['selling points', 'key features', 'features', 'benefits', 'نقاط البيع', 'الفوائد', 'المميزات الرئيسيه', 'الخصائص'] },
  { fieldId: 'deliveryTime', kw: ['delivery time', 'lead time', 'turnaround', 'delivery', 'مده التسليم', 'مده التنفيذ', 'التسليم'] },
  { fieldId: 'geography', kw: ['geography', 'availability', 'service area', 'التوفر الجغرافي', 'نطاق الخدمه', 'المناطق'] },
  { fieldId: 'guarantees', kw: ['warranty', 'guarantee', 'guarantees', 'الضمان', 'الضمانات'] },
  { fieldId: 'refundPolicy', kw: ['refund policy', 'return policy', 'سياسه الاسترجاع', 'الاسترجاع'] },
  { fieldId: 'monthlySales', num: true, kw: ['monthly sales', 'units per month', 'المبيعات الشهريه', 'مبيعات شهريه'] },
  { fieldId: 'monthlyRevenue', money: true, kw: ['monthly revenue', 'الايراد الشهري', 'ايراد شهري'] },
  { fieldId: 'targetRevenue', money: true, kw: ['target revenue', 'monthly revenue target', 'مستهدف الايراد', 'الايراد المستهدف'] },
  { fieldId: 'targetLeads', num: true, kw: ['target leads', 'leads target', 'الليدز المستهدفه', 'مستهدف الليدز'] },
  { fieldId: 'adBudget', money: true, kw: ['ad budget', 'advertising budget', 'marketing budget', 'ميزانيه الاعلانات', 'ميزانيه التسويق'] },
  { fieldId: 'url', kw: ['url', 'link', 'website', 'الرابط', 'رابط'] },
];
export const OFFER_NAME_KW = ['product name', 'service name', 'package name', 'product', 'service', 'package', 'bundle', 'item', 'name', 'اسم المنتج', 'اسم الخدمه', 'اسم الباقه', 'المنتج', 'الخدمه', 'الباقه', 'الصنف', 'البند', 'الاسم', 'اسم'];

export const AUDIENCE_MAP: FieldMap[] = [
  { fieldId: 'demographics', kw: ['demographics', 'demographic', 'age', 'الديموغرافيا', 'العمر', 'الفئه العمريه'] },
  { fieldId: 'psychographics', kw: ['psychographics', 'interests', 'lifestyle', 'السيكوجرافيا', 'الاهتمامات', 'نمط الحياه'] },
  { fieldId: 'painPoints', list: true, kw: ['pain points', 'pains', 'problems', 'نقاط الالم', 'المشاكل', 'الالم'] },
  { fieldId: 'needs', list: true, kw: ['needs', 'الاحتياجات'] },
  { fieldId: 'desires', list: true, kw: ['desires', 'wants', 'الرغبات'] },
  { fieldId: 'motivations', list: true, kw: ['motivations', 'buying motivations', 'دوافع الشراء', 'الدوافع'] },
  { fieldId: 'objections', list: true, kw: ['objections', 'اعتراضات', 'الاعتراضات'] },
  { fieldId: 'triggers', list: true, kw: ['triggers', 'buying triggers', 'محفزات الشراء', 'المحفزات'] },
  { fieldId: 'decisionProcess', kw: ['decision process', 'decision making', 'buying process', 'عمليه اتخاذ القرار', 'قرار الشراء'] },
  { fieldId: 'currentSituation', kw: ['current situation', 'الوضع الحالي'] },
  { fieldId: 'desiredSituation', kw: ['desired situation', 'الوضع المطلوب'] },
];
/**
 * Client-level answers asked by the onboarding wizard (not fields of the business profile). Used only in onboarding mode.
 */
export const CLIENT_MAP: (FieldMap & { money?: boolean })[] = [
  { fieldId: 'clientName', kw: ['client name', 'business name', 'company name', 'brand name', 'اسم العميل', 'اسم الشركه', 'اسم البيزنس', 'اسم البراند', 'اسم النشاط', 'اسم المشروع'] },
  { fieldId: 'industry', kw: ['industry', 'sector', 'business field', 'المجال', 'القطاع', 'مجال العمل', 'نوع النشاط', 'النشاط'] },
  { fieldId: 'channels', list: true, kw: ['marketing channels', 'channels', 'platforms', 'قنوات التسويق', 'القنوات التسويقيه', 'المنصات', 'القنوات'] },
  { fieldId: 'monthlyBudget', money: true, kw: ['advertising budget', 'ad budget', 'monthly ad budget', 'marketing budget', 'ميزانيه الاعلانات', 'ميزانيه الاعلانات الشهريه', 'ميزانيه التسويق', 'الميزانيه الاعلانيه'] },
  { fieldId: 'objective', kw: ['marketing objective', 'marketing goal', 'main marketing goal', 'الهدف التسويقي', 'هدف التسويق', 'الهدف التسويقي الحالي'] },
  { fieldId: 'kpis', list: true, kw: ['kpis', 'target kpis', 'مؤشرات الاداء', 'مؤشرات الاداء المستهدفه'] },
];
export const AUDIENCE_NAME_KW = ['segment name', 'segment', 'persona', 'audience', 'اسم الشريحه', 'الشريحه', 'شريحه', 'بيرسونا', 'الجمهور'];
export const COMPETITOR_MAP: FieldMap[] = [
  { fieldId: 'positioning', kw: ['positioning', 'التموضع', 'الوصف', 'description'] },
  { fieldId: 'pricing', kw: ['pricing', 'price', 'السعر', 'الاسعار', 'التسعير'] },
  { fieldId: 'strengths', list: true, kw: ['strengths', 'نقاط القوه'] },
  { fieldId: 'weaknesses', list: true, kw: ['weaknesses', 'نقاط الضعف'] },
  { fieldId: 'website', kw: ['website', 'url', 'الموقع'] },
  { fieldId: 'notes', kw: ['notes', 'ملاحظات'] },
];
export const COMPETITOR_NAME_KW = ['competitor name', 'competitor', 'اسم المنافس', 'المنافس', 'منافس'];
export const REVENUE_NAME_KW = ['revenue stream', 'stream', 'مصدر الايراد', 'مصادر الايراد'];

/** Section headings that introduce a LIST of entities (each sub-heading / list item below is one record). */
export const LIST_HEADINGS: Record<Exclude<EntityType, 'business'>, { kw: string[]; kind?: string }[]> = {
  offer: [{ kw: ['products', 'product line', 'product portfolio', 'المنتجات'], kind: 'product' }, { kw: ['services', 'service portfolio', 'الخدمات'], kind: 'service' }, { kw: ['packages', 'الباقات'], kind: 'package' }, { kw: ['products and services', 'products services', 'offers', 'catalog', 'catalogue', 'المنتجات والخدمات', 'العروض', 'الكتالوج'] }],
  audience: [{ kw: ['audience segments', 'customer segments', 'segments', 'target audiences', 'personas', 'شرائح الجمهور', 'الشرائح', 'شرائح العملاء', 'الجمهور المستهدف'] }],
  competitor: [{ kw: ['competitors', 'competitor analysis', 'competition', 'المنافسين', 'المنافسون', 'تحليل المنافسين'] }],
  revenueStream: [{ kw: ['revenue streams', 'income streams', 'مصادر الايراد', 'مصادر الدخل'] }],
};

export const KIND_WORDS: [string, string][] = [['product', 'product'], ['منتج', 'product'], ['service', 'service'], ['خدمه', 'service'], ['package', 'package'], ['باقه', 'package'], ['bundle', 'bundle'], ['حزمه', 'bundle'], ['subscription', 'subscription'], ['اشتراك', 'subscription'], ['digital', 'digital'], ['رقمي', 'digital']];
export const kindFromWord = (v: string): string | undefined => { const n = norm(v); return KIND_WORDS.find(([w]) => n === w || n.startsWith(w + ' '))?.[1]; };

export interface Hit<T> { map: T; exact: boolean }
/** Best (longest keyword) dictionary match for a label. exact = label equals a keyword. */
export function matchLabel<T extends { kw: string[] }>(label: string, maps: T[]): Hit<T> | null {
  const n = norm(label); if (!n || n.length > 80) return null;
  let best: { map: T; len: number; exact: boolean } | null = null;
  for (const m of maps) for (const k of m.kw) {
    const exact = n === k; const hit = exact || (` ${n} `).includes(` ${k} `);
    if (hit && (!best || k.length > best.len || (exact && !best.exact))) best = { map: m, len: k.length, exact };
  }
  return best ? { map: best.map, exact: best.exact } : null;
}

const AR_DIG = '٠١٢٣٤٥٦٧٨٩';
export interface Money { value: number; currency?: string }
export const detectCurrency = (raw: string): string | undefined => CUR.find(([r]) => r.test(raw))?.[1];
const CUR: [RegExp, string][] = [[/egp|جنيه|ج\.?م|le\b|£e/i, 'EGP'], [/usd|\$|دولار/i, 'USD'], [/sar|ريال/i, 'SAR'], [/aed|درهم/i, 'AED'], [/eur|€|يورو/i, 'EUR']];
const toNum = (s: string) => parseFloat(s.replace(/[٠-٩]/g, (d) => String(AR_DIG.indexOf(d))).replace(/[,٬\s]/g, '').replace('٫', '.'));
/** Parses "5,000 EGP", "٥٠٠٠ جنيه", "5k". Returns null when no number is present (missing ≠ zero). Keeps currency text separately. */
export function parseMoney(raw: string): Money | null {
  const m = /(\d[\d,٬٠-٩\s]*(?:[.٫]\d+)?)\s*(k(?![a-z])|ألف|الف)?/i.exec(raw.replace(/[٠-٩]/g, (d) => String(AR_DIG.indexOf(d))));
  if (!m) return null;
  let v = toNum(m[1]); if (!Number.isFinite(v)) return null;
  if (m[2]) v *= 1000;
  return { value: v, currency: CUR.find(([r]) => r.test(raw))?.[1] };
}
/** "5,000 - 20,000 EGP" → {min,max}. Single value → null (use parseMoney). */
export function parseRange(raw: string): { min: Money; max: Money } | null {
  const t = raw.replace(/[٠-٩]/g, (d) => String(AR_DIG.indexOf(d)));
  const m = /(\d[\d,٬]*(?:\.\d+)?)\s*(k(?![a-z])|ألف|الف)?\s*(?:-|–|—|to|إلى|الى)\s*(\d[\d,٬]*(?:\.\d+)?)\s*(k(?![a-z])|ألف|الف)?/i.exec(t);
  if (!m) return null;
  const a = toNum(m[1]) * (m[2] ? 1000 : 1); const b = toNum(m[3]) * (m[4] ? 1000 : 1);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const currency = CUR.find(([r]) => r.test(raw))?.[1];
  return { min: { value: Math.min(a, b), currency }, max: { value: Math.max(a, b), currency } };
}
export const parseNumber = (raw: string): number | null => { const m = parseMoney(raw); return m ? m.value : null; };
export const splitList = (v: string): string[] => v.split(/\r?\n|;|؛|•|●|\s[-–]\s(?=\S)/).map((x) => x.replace(/^\s*([-*•●]|\d+[.)])\s*/, '').trim()).filter(Boolean);

/** Token-set similarity used for duplicate detection (names of offers, audiences, competitors). */
const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'for', 'ال', 'و', 'في', 'من']);
export const tokens = (s: string) => new Set(norm(s).split(' ').filter((t) => t && !STOP.has(t)));
export function sameName(a: string, b: string): boolean {
  const A = tokens(a), B = tokens(b); if (!A.size || !B.size) return false;
  const inter = [...A].filter((t) => B.has(t)).length; const uni = new Set([...A, ...B]).size;
  return norm(a) === norm(b) || (inter / uni >= 0.8 && Math.min(A.size, B.size) >= 2) || (A.size === B.size && inter === A.size);
}
