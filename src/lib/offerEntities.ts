import type { Bi, CollectionName } from '@/types';
import type { EntityConfig, FieldDef, FieldType } from './entities';
import { b } from './utils';

/** The eight tabs of a product / service brief. `id` is matched against FieldDef.tab. */
export const OFFER_TABS = [
  { id: 'overview', en: 'Overview', ar: 'نظرة عامة' }, { id: 'pricing', en: 'Pricing & Financials', ar: 'التسعير والماليات' },
  { id: 'audience', en: 'Audience', ar: 'الجمهور' }, { id: 'value', en: 'Value Proposition', ar: 'القيمة المقدمة' },
  { id: 'competitors', en: 'Competitors', ar: 'المنافسين' }, { id: 'sales', en: 'Sales & Operations', ar: 'المبيعات والتشغيل' },
  { id: 'marketing', en: 'Marketing Objectives', ar: 'الأهداف التسويقية' }, { id: 'assets', en: 'Assets & Social Proof', ar: 'الأصول والإثبات الاجتماعي' },
] as const;
export type OfferTab = (typeof OFFER_TABS)[number]['id'];

const f = (tab: OfferTab, section: [string, string], key: string, en: string, ar: string, type: FieldType = 'text', extra: Partial<FieldDef> = {}): FieldDef =>
  ({ key, label: b(en, ar), type, tab, section: b(...section), ...extra });
const model = (...m: string[]) => (v: Record<string, any>) => m.includes(v.pricingModel);

const BASIC: [string, string] = ['Basic information', 'معلومات أساسية'];
const CAT: [string, string] = ['E-commerce catalog data', 'بيانات كتالوج المتجر'];
const PRICE: [string, string] = ['Pricing & offer structure', 'التسعير وهيكل العرض'];
const FIN: [string, string] = ['Financial information', 'المعلومات المالية'];
const RES: [string, string] = ['Customer research', 'بحث العميل'];
const VAL: [string, string] = ['Value proposition', 'القيمة المقدمة'];
const COMP: [string, string] = ['Competitive positioning', 'التموضع التنافسي'];
const OPS: [string, string] = ['Sales & operational information', 'المبيعات والتشغيل'];
const MKT: [string, string] = ['Marketing objectives', 'الأهداف التسويقية'];
const PROOF: [string, string] = ['Social proof & marketing assets', 'الإثبات الاجتماعي وأصول التسويق'];

const offerFields: FieldDef[] = [
  // Overview
  f('overview', BASIC, 'name', 'Product / service name', 'اسم المنتج / الخدمة', 'text', { required: true, core: true }),
  f('overview', BASIC, 'kind', 'Offer type', 'نوع العرض', 'select', { options: 'offerKind', required: true, core: true }),
  f('overview', BASIC, 'categoryId', 'Category', 'الفئة', 'ref', { ref: 'offerCategories', core: true, help: b('Manage categories from the Categories tab of the portfolio.', 'إدارة الفئات من تبويب الفئات في المحفظة.') }),
  f('overview', BASIC, 'subcategory', 'Subcategory', 'الفئة الفرعية'),
  f('overview', BASIC, 'description', 'Description', 'الوصف', 'textarea', { wide: true, core: true }),
  f('overview', BASIC, 'status', 'Current status', 'الحالة الحالية', 'select', { options: 'offerStatus', core: true }),
  f('overview', BASIC, 'url', 'Product / service URL', 'رابط المنتج / الخدمة', 'url'),
  f('overview', CAT, 'sku', 'SKU', 'كود المنتج (SKU)'), f('overview', CAT, 'barcode', 'Barcode', 'الباركود'), f('overview', CAT, 'brand', 'Brand', 'العلامة التجارية'), f('overview', CAT, 'tags', 'Tags', 'الوسوم', 'list'),
  f('overview', CAT, 'shortDescription', 'Short description', 'وصف مختصر', 'textarea', { wide: true }), f('overview', CAT, 'stock', 'Stock quantity', 'الكمية المتاحة', 'number', { min: 0 }),
  f('overview', CAT, 'catalogStatus', 'Catalog status', 'حالة الكتالوج', 'select', { options: 'catalogStatus' }), f('overview', CAT, 'stockStatus', 'Stock status', 'حالة المخزون', 'select', { options: 'stockStatus' }),
  f('overview', BASIC, 'images', 'Product images / service references (links)', 'صور المنتج / مراجع الخدمة (روابط)', 'list'),
  // Pricing
  f('pricing', PRICE, 'pricingModel', 'Pricing model', 'نموذج التسعير', 'select', { options: 'pricingModel', core: true, help: b('Only the price fields relevant to this model are shown.', 'بتظهر بس حقول السعر المناسبة للنموذج ده.') }),
  f('pricing', PRICE, 'fixedPrice', 'Fixed price', 'السعر الثابت', 'money', { min: 0, showIf: model('fixed'), core: true }),
  f('pricing', PRICE, 'minPrice', 'Minimum price', 'أقل سعر', 'money', { min: 0, showIf: model('range'), core: true }),
  f('pricing', PRICE, 'maxPrice', 'Maximum price', 'أعلى سعر', 'money', { min: 0, showIf: model('range') }),
  f('pricing', PRICE, 'originalPrice', 'Original price', 'السعر الأصلي', 'money', { min: 0, showIf: model('discounted') }),
  f('pricing', PRICE, 'discountedPrice', 'Discounted price', 'السعر بعد الخصم', 'money', { min: 0, showIf: model('discounted'), core: true }),
  f('pricing', PRICE, 'subscriptionPrice', 'Subscription price', 'سعر الاشتراك', 'money', { min: 0, showIf: model('subscription'), core: true }),
  f('pricing', PRICE, 'billingCycle', 'Billing cycle', 'دورة الفوترة', 'select', { options: 'billingCycle', showIf: model('subscription') }),
  f('pricing', PRICE, 'quotationNote', 'How quotations are prepared', 'طريقة إعداد عرض السعر', 'textarea', { wide: true, showIf: model('quotation'), core: true }),
  f('pricing', PRICE, 'avgQuote', 'Typical quotation value (optional)', 'متوسط قيمة عرض السعر (اختياري)', 'money', { min: 0, showIf: model('quotation') }),
  f('pricing', PRICE, 'packagesNote', 'Available packages (summary)', 'الباقات المتاحة (ملخص)', 'textarea', { wide: true, showIf: model('packages'), help: b('Detailed packages are edited in the Packages table below.', 'تفاصيل الباقات في جدول الباقات تحت.') }),
  f('pricing', PRICE, 'paymentMethods', 'Payment methods', 'طرق الدفع', 'multi', { options: 'payMethod' }),
  f('pricing', PRICE, 'installments', 'Installment options', 'خيارات التقسيط', 'textarea', { wide: true }),
  f('pricing', PRICE, 'guarantees', 'Guarantees', 'الضمانات', 'textarea', { wide: true }),
  f('pricing', PRICE, 'refundPolicy', 'Refund policy', 'سياسة الاسترجاع', 'textarea', { wide: true }),
  f('pricing', PRICE, 'promotions', 'Current promotional offers', 'العروض الترويجية الحالية', 'textarea', { wide: true }),
  f('pricing', FIN, 'sellingPrice', 'Selling price (override)', 'سعر البيع (تعديل يدوي)', 'money', { min: 0, help: b('Leave blank to use the price from the pricing model.', 'اتركه فاضي لاستخدام السعر من نموذج التسعير.') }),
  f('pricing', FIN, 'unitCost', 'Product cost / service delivery cost', 'تكلفة المنتج / تنفيذ الخدمة', 'money', { min: 0, core: true }),
  f('pricing', FIN, 'variableCosts', 'Variable costs per sale', 'تكاليف متغيرة لكل بيعة', 'money', { min: 0, help: b('Shipping, commissions, payment fees…', 'شحن، عمولات، رسوم دفع…') }),
  f('pricing', FIN, 'opCosts', 'Additional operational costs per sale', 'تكاليف تشغيلية إضافية لكل بيعة', 'money', { min: 0 }),
  f('pricing', FIN, 'targetCac', 'Target customer acquisition cost (CAC)', 'تكلفة اكتساب العميل المستهدفة (CAC)', 'money', { min: 0 }),
  f('pricing', FIN, 'financialConfidential', 'Mark financial information as confidential', 'اعتبار المعلومات المالية سرية', 'select', { options: 'yesNo', help: b('Role-based visibility is prepared; in this demo it only hides figures for roles without finance access.', 'الرؤية حسب الدور متجهزة؛ في النسخة التجريبية بتخفي الأرقام عن الأدوار بدون صلاحية مالية.') }),
  // Audience
  f('audience', RES, 'audienceIds', 'Linked audience segments', 'شرائح الجمهور المرتبطة', 'refMulti', { ref: 'audiences', help: b('Link existing segments, or create a product-specific one with the button above.', 'اربط شرائح موجودة أو أنشئ شريحة خاصة بالمنتج بالزر اللي فوق.') }),
  f('audience', RES, 'idealCustomer', 'Who is the ideal customer for this offer?', 'مين العميل المثالي للعرض ده؟', 'textarea', { wide: true, core: true }),
  f('audience', RES, 'segments', 'Which customer segments are most likely to buy?', 'أكتر شرائح العملاء احتمالاً للشراء؟', 'textarea', { wide: true }),
  f('audience', RES, 'problemsSolved', 'What problems does it solve?', 'بيحل أي مشاكل؟', 'textarea', { wide: true, core: true }),
  f('audience', RES, 'needsSatisfied', 'What needs does it satisfy?', 'بيلبّي أي احتياجات؟', 'textarea', { wide: true }),
  f('audience', RES, 'desiresFulfilled', 'What desires does it fulfill?', 'بيحقق أي رغبات؟', 'textarea', { wide: true }),
  f('audience', RES, 'currentSituation', "Customer's current situation", 'وضع العميل الحالي', 'textarea', { wide: true }),
  f('audience', RES, 'desiredSituation', "Customer's desired situation", 'وضع العميل المطلوب', 'textarea', { wide: true }),
  f('audience', RES, 'motivations', 'What motivates the customer to buy?', 'إيه اللي بيحفّز العميل يشتري؟', 'list'),
  f('audience', RES, 'triggers', 'What triggers the buying decision?', 'إيه اللي بيشغّل قرار الشراء؟', 'list'),
  f('audience', RES, 'objections', 'What objections prevent purchase?', 'إيه الاعتراضات اللي بتمنع الشراء؟', 'list'),
  f('audience', RES, 'alternatives', 'Alternatives the customer uses today', 'البدائل اللي العميل بيستخدمها دلوقتي', 'list'),
  f('audience', RES, 'awareness', 'Customer awareness level', 'مستوى وعي العميل', 'select', { options: 'awareness' }),
  f('audience', RES, 'decisionTime', 'Typical buying-decision duration', 'مدة قرار الشراء المعتادة', 'text', { placeholder: b('e.g. 2–3 weeks', 'مثلاً 2–3 أسابيع') }),
  // Value
  f('value', VAL, 'valueProp', 'Main value proposition', 'عرض القيمة الرئيسي', 'textarea', { wide: true, core: true }),
  f('value', VAL, 'differentiation', 'What makes it different?', 'إيه اللي بيميّزه؟', 'textarea', { wide: true, core: true }),
  f('value', VAL, 'functionalBenefits', 'Functional benefits', 'الفوائد الوظيفية', 'list'),
  f('value', VAL, 'emotionalBenefits', 'Emotional benefits', 'الفوائد العاطفية', 'list'),
  f('value', VAL, 'sellingPoints', 'Strongest selling points', 'أقوى نقاط البيع', 'list'),
  f('value', VAL, 'whyChoose', 'Why choose it over competitors?', 'ليه يختاره العميل بدل المنافسين؟', 'textarea', { wide: true }),
  f('value', VAL, 'valueEvidence', 'Supporting evidence', 'الأدلة الداعمة', 'textarea', { wide: true }),
  // Competitors
  f('competitors', COMP, 'competitorIds', 'Direct competitors (from competitor analysis)', 'المنافسين المباشرين (من تحليل المنافسين)', 'refMulti', { ref: 'competitors' }),
  f('competitors', COMP, 'competitorNotes', 'Other competitors / comparison notes', 'منافسين آخرين / ملاحظات مقارنة', 'textarea', { wide: true }),
  f('competitors', COMP, 'advantages', 'Competitive advantages', 'المزايا التنافسية', 'list'),
  f('competitors', COMP, 'weaknesses', 'Weaknesses', 'نقاط الضعف', 'list'),
  // Sales & operations
  f('sales', OPS, 'monthlySales', 'Current monthly sales volume', 'حجم المبيعات الشهري الحالي', 'number', { min: 0 }),
  f('sales', OPS, 'monthlyRevenue', 'Current monthly revenue', 'الإيراد الشهري الحالي', 'money', { min: 0 }),
  f('sales', OPS, 'aov', 'Average order value', 'متوسط قيمة الطلب', 'money', { min: 0 }),
  f('sales', OPS, 'convRate', 'Historical conversion rate', 'معدل التحويل التاريخي', 'percent', { min: 0, max: 100 }),
  f('sales', OPS, 'salesChannels', 'Sales channels', 'قنوات البيع', 'multi', { options: 'salesChannel' }),
  f('sales', OPS, 'salesProcess', 'Sales process', 'عملية البيع', 'textarea', { wide: true }),
  f('sales', OPS, 'inventory', 'Inventory availability', 'توفر المخزون', 'text'),
  f('sales', OPS, 'productionCapacity', 'Production capacity', 'الطاقة الإنتاجية', 'text'),
  f('sales', OPS, 'deliveryCapacity', 'Service delivery capacity', 'طاقة تنفيذ الخدمة', 'text'),
  f('sales', OPS, 'deliveryTime', 'Delivery time', 'مدة التسليم', 'text'),
  f('sales', OPS, 'geography', 'Geographic availability', 'التوفر الجغرافي', 'text'),
  f('sales', OPS, 'seasonalDemand', 'Seasonal demand', 'الطلب الموسمي', 'text'),
  f('sales', OPS, 'peakPeriods', 'Peak sales periods', 'فترات ذروة المبيعات', 'text'),
  f('sales', OPS, 'opLimits', 'Operational limitations', 'قيود تشغيلية', 'textarea', { wide: true }),
  // Marketing
  f('marketing', MKT, 'priority', 'Marketing priority', 'الأولوية التسويقية', 'select', { options: 'growthPriority', core: true }),
  f('marketing', MKT, 'roles', 'Offer classification', 'تصنيف العرض', 'multi', { options: 'offerRole' }),
  f('marketing', MKT, 'targetSales', 'Monthly sales target', 'مستهدف المبيعات الشهري', 'number', { min: 0 }),
  f('marketing', MKT, 'targetRevenue', 'Monthly revenue target', 'مستهدف الإيراد الشهري', 'money', { min: 0, core: true }),
  f('marketing', MKT, 'targetLeads', 'Target number of leads', 'عدد الليدز المستهدف', 'number', { min: 0 }),
  f('marketing', MKT, 'targetQualified', 'Target qualified leads', 'الليدز المؤهلة المستهدفة', 'number', { min: 0 }),
  f('marketing', MKT, 'targetCpa', 'Target CPA / CPL', 'CPA / CPL المستهدف', 'money', { min: 0 }),
  f('marketing', MKT, 'targetRoas', 'Target ROAS', 'ROAS المستهدف', 'number', { min: 0 }),
  f('marketing', MKT, 'adBudget', 'Allocated advertising budget', 'ميزانية الإعلانات المخصصة', 'money', { min: 0 }),
  f('marketing', MKT, 'channels', 'Preferred marketing channels', 'قنوات التسويق المفضلة', 'multi', { options: 'platform' }),
  f('marketing', MKT, 'funnelStage', 'Primary funnel stage', 'مرحلة الفانل الأساسية', 'select', { options: 'funnel' }),
  f('marketing', MKT, 'formats', 'Recommended content formats', 'فورمات المحتوى المقترحة', 'multi', { options: 'format' }),
  // Assets
  f('assets', PROOF, 'reviews', 'Customer reviews', 'آراء العملاء', 'list'), f('assets', PROOF, 'testimonials', 'Testimonials', 'شهادات', 'list'),
  f('assets', PROOF, 'caseStudies', 'Case studies', 'دراسات حالة', 'list'), f('assets', PROOF, 'beforeAfter', 'Before / after examples', 'أمثلة قبل / بعد', 'list'),
  f('assets', PROOF, 'demos', 'Product demonstrations', 'عروض توضيحية للمنتج', 'list'), f('assets', PROOF, 'faq', 'Frequently asked questions', 'الأسئلة الشائعة', 'list'),
  f('assets', PROOF, 'salesObjections', 'Sales objections & answers', 'اعتراضات المبيعات والردود', 'list'), f('assets', PROOF, 'photography', 'Product photography (links)', 'تصوير المنتج (روابط)', 'list'),
  f('assets', PROOF, 'videoAssets', 'Video assets (links)', 'أصول الفيديو (روابط)', 'list'), f('assets', PROOF, 'previousAds', 'Previous advertisements (links)', 'إعلانات سابقة (روابط)', 'list'),
  f('assets', PROOF, 'winningCreatives', 'Historical winning creatives (notes / links)', 'كرييتيف فائز تاريخياً (ملاحظات / روابط)', 'list'),
];

const S = (en: string, ar: string): Bi => b(en, ar);
const g = (key: string, en: string, ar: string, type: FieldType = 'text', extra: Partial<FieldDef> = {}): FieldDef => ({ key, label: b(en, ar), type, ...extra });

export const OFFER_ENTITIES: Partial<Record<CollectionName, EntityConfig>> = {
  offers: {
    name: 'offers', singular: S('Product / service', 'منتج / خدمة'), plural: S('Products & services', 'المنتجات والخدمات'), titleKey: 'name', scoped: true, fields: offerFields,
    columns: ['name', 'kind', 'categoryId', 'status', 'pricingModel', 'priority'], filters: ['kind', 'categoryId', 'status', 'priority'], searchKeys: ['name', 'description', 'subcategory'],
  },
  offerCategories: {
    name: 'offerCategories', singular: S('Category', 'فئة'), plural: S('Categories', 'الفئات'), titleKey: 'name', scoped: true,
    fields: [g('name', 'Category name', 'اسم الفئة', 'text', { required: true }), g('parentId', 'Parent category', 'الفئة الأم', 'ref', { ref: 'offerCategories' }), g('description', 'Description', 'الوصف', 'textarea', { wide: true })],
    columns: ['name', 'description'], filters: [], searchKeys: ['name', 'description'],
  },
  productGroups: {
    name: 'productGroups', singular: S('Product group', 'مجموعة منتجات'), plural: S('Marketing product groups', 'مجموعات المنتجات التسويقية'), titleKey: 'name', scoped: true,
    fields: [g('name', 'Group name', 'اسم المجموعة', 'text', { required: true }), g('type', 'Selection method', 'طريقة الاختيار', 'select', { options: 'groupType', required: true }), g('description', 'Description', 'الوصف', 'textarea', { wide: true })],
    columns: ['name', 'type', 'description'], filters: ['type'], searchKeys: ['name', 'description'],
  },
  revenueStreams: {
    name: 'revenueStreams', singular: S('Revenue stream', 'مصدر إيراد'), plural: S('Revenue streams', 'مصادر الإيراد'), titleKey: 'name', scoped: true,
    fields: [
      g('name', 'Revenue stream name', 'اسم مصدر الإيراد', 'text', { required: true }), g('model', 'Revenue model', 'نموذج الإيراد', 'select', { options: 'revenueModel', required: true }),
      g('offerIds', 'Related products / services', 'المنتجات / الخدمات المرتبطة', 'refMulti', { ref: 'offers' }), g('recurrence', 'One-time or recurring', 'مرة واحدة أو متكرر', 'select', { options: 'recurrence' }),
      g('currentRevenue', 'Current revenue (monthly)', 'الإيراد الحالي (شهري)', 'money', { min: 0 }), g('targetRevenue', 'Target revenue (monthly)', 'الإيراد المستهدف (شهري)', 'money', { min: 0 }),
      g('sharePct', 'Share of total business revenue', 'نسبة من إجمالي إيراد البيزنس', 'percent', { min: 0, max: 100, help: b('Leave blank to compute it from the streams that have a current revenue.', 'اتركه فاضي لحسابه من المصادر اللي ليها إيراد حالي.') }),
      g('growthPriority', 'Growth priority', 'أولوية النمو', 'select', { options: 'growthPriority' }), g('notes', 'Notes', 'ملاحظات', 'textarea', { wide: true }),
    ],
    columns: ['name', 'model', 'recurrence', 'currentRevenue', 'targetRevenue', 'growthPriority'], filters: ['model', 'growthPriority'], searchKeys: ['name', 'notes'],
  },
};

/** Collections that can be tied to products / services (many-to-many via `offerIds`). */
export const OFFER_LINKABLE: CollectionName[] = ['audiences', 'insights', 'competitors', 'plans', 'pillars', 'topics', 'angles', 'concepts', 'content', 'campaigns', 'tests', 'learnings'];

export const offerScopeFields = (): FieldDef[] => {
  const sec = b('Product & service scope', 'نطاق المنتج / الخدمة');
  return [
    { key: 'targetType', label: b('Applies to', 'ينطبق على'), type: 'select', options: 'targetType', section: sec, help: b('Leave as "Entire brand" for general brand-awareness content.', 'سيبها "البراند كله" لمحتوى الوعي العام.') },
    { key: 'offerCategoryId', label: b('Category', 'الفئة'), type: 'ref', ref: 'offerCategories', section: sec, showIf: (v) => v.targetType === 'category' },
    { key: 'productGroupId', label: b('Marketing product group', 'مجموعة المنتجات التسويقية'), type: 'ref', ref: 'productGroups', section: sec, showIf: (v) => v.targetType === 'group' },
    { key: 'offerIds', label: b('Products / services / packages', 'المنتجات / الخدمات / الباقات'), type: 'refMulti', ref: 'offers', section: sec, showIf: (v) => v.targetType === 'offers' },
  ];
};
