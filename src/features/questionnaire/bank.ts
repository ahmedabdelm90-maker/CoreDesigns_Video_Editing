import { OPTIONS } from '@/lib/options';
import type { Question, SectionDef, QTemplate, Opt, Col, Target, L } from './types';
import type { QType } from '../documents/model';

const l = (en: string, ar: string): L => ({ en, ar });
const opts = (key: keyof typeof OPTIONS): Opt[] => (OPTIONS[key] as { value: string | number; label: unknown }[]).map((o) => { const lb = o.label as { en?: string; ar?: string } | string; return { value: String(o.value), en: typeof lb === 'string' ? lb : lb.en ?? String(o.value), ar: typeof lb === 'string' ? lb : lb.ar ?? String(o.value) }; });
const O = (...a: [string, string, string][]): Opt[] => a.map(([value, en, ar]) => ({ value, en, ar }));
const C = (...a: [string, string, string][]): Col[] => a.map(([key, en, ar]) => ({ key, en, ar }));

export const SECTIONS: SectionDef[] = ([
  ['client', 'Client information', 'بيانات العميل'], ['business', 'Business information', 'بيانات البيزنس'], ['model', 'Business model', 'نموذج العمل'], ['objectives', 'Business objectives', 'أهداف البيزنس'],
  ['offer', 'Products and services overview', 'نظرة عامة على المنتجات والخدمات'], ['pricing', 'General pricing information', 'معلومات التسعير العامة'], ['revenue', 'Revenue streams', 'مصادر الإيراد'],
  ['audience', 'Target audience', 'الجمهور المستهدف'], ['problems', 'Customer problems', 'مشاكل العملاء'], ['motivations', 'Buying motivations', 'دوافع الشراء'], ['objections', 'Customer objections', 'اعتراضات العملاء'],
  ['competitors', 'Competitor analysis', 'تحليل المنافسين'], ['positioning', 'Brand positioning', 'تموضع البراند'], ['identity', 'Brand identity', 'هوية البراند'], ['tone', 'Tone of voice', 'نبرة الصوت'],
  ['prevMarketing', 'Previous marketing activities', 'الأنشطة التسويقية السابقة'], ['prevAds', 'Previous advertising results', 'نتائج الإعلانات السابقة'], ['budget', 'Marketing budget', 'ميزانية التسويق'],
  ['sales', 'Sales process', 'عملية المبيعات'], ['ops', 'Operational capabilities', 'القدرات التشغيلية'], ['services', 'Required services', 'الخدمات المطلوبة'], ['svc', 'Service-specific questions', 'أسئلة خاصة بالخدمات'],
] as [string, string, string][]).map(([id, en, ar], i) => ({ id, title: l(en, ar), order: i + 1 }));

let n = 0;
const Q = (id: string, section: string, type: QType, en: string, ar: string, target: Target, o: Partial<Question> = {}): Question => ({ id: `q.${id}`, section, type, text: l(en, ar), required: false, target, order: ++n, ...o });
const B = (key: string): Target => ({ kind: 'brief', key });
const X: Target = { kind: 'extra' };
const YN = (id: string, sec: string, en: string, ar: string, o: Partial<Question> = {}) => Q(id, sec, 'yesNo', en, ar, X, o);

// service groups — a question tagged with a group is asked once even when several services of the group are selected
export const SERVICE_GROUPS: Record<string, string[]> = {
  media: ['media_buying', 'meta_ads', 'tiktok_ads', 'google_ads', 'snapchat_ads', 'tracking_analytics', 'pixel_capi', 'cro'],
  social: ['smm', 'social_strategy', 'content_strategy', 'content_creation', 'copywriting', 'community_management', 'moderation', 'content_publishing'],
  creative: ['creative_strategy', 'graphic_design', 'video_editing', 'motion_graphics', 'ugc', 'igc', 'photography', 'ai_video', 'content_creation'],
  web: ['landing_page', 'corporate_website', 'ecommerce_store', 'website_management', 'website_optimization'],
  ecom: ['ecommerce_store', 'biz:ecommerce'],
  sales: ['crm', 'sales_process', 'sales_scripts', 'sales_training', 'followup_system', 'performance_reporting'],
};
export const GROUP_TITLE: Record<string, L> = { media: l('Media buying', 'الميديا بايينج'), social: l('Social media management', 'إدارة السوشيال ميديا'), creative: l('Creative strategy & production', 'الاستراتيجية الإبداعية والإنتاج'), web: l('Website development', 'تطوير المواقع'), ecom: l('E-commerce', 'التجارة الإلكترونية'), sales: l('Sales management', 'إدارة المبيعات') };
const G = (g: keyof typeof SERVICE_GROUPS) => ({ services: SERVICE_GROUPS[g], group: g });

export const DEFAULT_QUESTIONS: Question[] = [
  // client
  Q('client.name', 'client', 'shortText', 'Contact full name', 'الاسم الكامل لجهة الاتصال', { kind: 'contact', key: 'fullName' }, { required: true }),
  Q('client.phone', 'client', 'shortText', 'Phone number (with country code)', 'رقم الموبايل (مع كود الدولة)', { kind: 'contact', key: 'phone' }, { example: l('+20 100 000 0000', '+20 100 000 0000') }),
  Q('client.whatsapp', 'client', 'shortText', 'WhatsApp number', 'رقم الواتساب', { kind: 'contact', key: 'whatsapp' }),
  Q('client.email', 'client', 'shortText', 'Email address', 'البريد الإلكتروني', { kind: 'contact', key: 'email' }),
  Q('client.title', 'client', 'shortText', 'Job title', 'المسمى الوظيفي', { kind: 'contact', key: 'jobTitle' }),
  // business
  Q('biz.name', 'business', 'shortText', 'Brand name', 'اسم البراند', B('name'), { required: true }),
  Q('biz.legal', 'business', 'shortText', 'Legal company name (if different)', 'الاسم القانوني للشركة (لو مختلف)', { kind: 'legal', key: 'legalName' }),
  Q('biz.industry', 'business', 'shortText', 'Industry', 'المجال / الصناعة', B('industry'), { required: true }),
  Q('biz.overview', 'business', 'longText', 'Describe the business in a few sentences', 'اوصف البيزنس في كام جملة', B('overview'), { required: true }),
  Q('biz.website', 'business', 'url', 'Website', 'الموقع الإلكتروني', X),
  Q('biz.social', 'business', 'table', 'Social media accounts', 'حسابات السوشيال ميديا', X, { columns: C(['platform', 'Platform', 'المنصة'], ['url', 'Account link', 'رابط الحساب']) }),
  Q('biz.country', 'business', 'shortText', 'Country and city', 'الدولة والمدينة', X),
  // model
  Q('model.model', 'model', 'longText', 'How does the business make money?', 'البيزنس بيكسب إزاي؟', B('model'), { required: true, help: l('Business model: who pays, for what, and how.', 'نموذج العمل: مين بيدفع، مقابل إيه، وإزاي.') }),
  Q('model.type', 'model', 'singleChoice', 'Business type', 'نوع البيزنس', X, { options: O(['ecommerce', 'E-commerce', 'متجر إلكتروني'], ['retail', 'Retail / physical stores', 'تجزئة / فروع'], ['services', 'Services / agency', 'خدمات'], ['b2b', 'B2B', 'B2B'], ['realestate', 'Real estate', 'عقارات'], ['other', 'Other', 'أخرى']) }),
  // objectives
  Q('obj.list', 'objectives', 'multiChoice', 'Business objectives', 'أهداف البيزنس', B('objectives'), { required: true, options: opts('objective') }),
  Q('obj.main', 'objectives', 'longText', 'The main objective for the coming period', 'الهدف الرئيسي للفترة الجاية', B('objective'), { required: true }),
  Q('obj.kpis', 'objectives', 'longText', 'Which KPIs matter to you? (one per line)', 'إيه المؤشرات (KPIs) المهمة عندك؟ (واحد في كل سطر)', B('kpis')),
  Q('obj.challenges', 'objectives', 'longText', 'Main business challenges (one per line)', 'أهم التحديات اللي بتواجه البيزنس (واحد في كل سطر)', B('challenges')),
  // offer
  Q('offer.type', 'offer', 'singleChoice', 'What does the business offer?', 'البيزنس بيقدم إيه؟', B('offerModel'), { required: true, options: opts('offerType') }),
  Q('offer.overview', 'offer', 'longText', 'General overview of products & services', 'نبذة عامة عن المنتجات والخدمات', B('offerOverview'), { required: true, help: l('List the main categories and the nature of the offers. Detailed items are added later in the Products & Services portfolio.', 'اذكر أهم الفئات وطبيعة العروض. تفاصيل كل منتج بتتضاف بعدين في محفظة المنتجات والخدمات.') }),
  // pricing
  Q('price.currency', 'pricing', 'singleChoice', 'Pricing currency', 'العملة المستخدمة في التسعير', B('currency'), { options: opts('currency') }),
  Q('price.min', 'pricing', 'currency', 'Lowest product / service price', 'أقل سعر منتج أو خدمة', B('minPrice'), { required: true }),
  Q('price.max', 'pricing', 'currency', 'Highest product / service price', 'أعلى سعر منتج أو خدمة', B('maxPrice'), { required: true }),
  Q('price.avg', 'pricing', 'currency', 'Average price of products & services', 'متوسط أسعار المنتجات والخدمات', B('avgPrice'), { help: l('Only if you know it — do not average the lowest and highest. Leave blank otherwise.', 'اكتبه لو تعرفه — متحسبوش من الأقل والأعلى. سيبه فاضي لو مش عارف.') }),
  Q('price.notes', 'pricing', 'longText', 'Additional pricing notes (quotations, installments, packages, seasonal pricing)', 'ملاحظات التسعير (عروض أسعار، تقسيط، باقات، تسعير موسمي)', B('pricingNotes')),
  // revenue
  Q('rev.streams', 'revenue', 'longText', 'Revenue streams (one per line)', 'مصادر الإيراد (واحد في كل سطر)', X),
  Q('rev.margin', 'revenue', 'longText', 'Typical profit margins', 'هوامش الربح التقريبية', X),
  // audience
  Q('aud.name', 'audience', 'shortText', 'Main target audience (name the segment)', 'الجمهور المستهدف الرئيسي (اسم الشريحة)', B('audienceName'), { required: true }),
  Q('aud.demo', 'audience', 'longText', 'Who are they? (age, gender, location, income, interests)', 'مين هم؟ (السن، النوع، المكان، الدخل، الاهتمامات)', B('audienceDemo')),
  // problems / motivations / objections (also feed Creative Strategy — asked once)
  Q('prob.pain', 'problems', 'longText', 'Customer problems and pain points (one per line)', 'مشاكل واحتياجات العملاء (واحدة في كل سطر)', B('pain')),
  Q('mot.desires', 'motivations', 'longText', 'What do customers want? Why do they buy?', 'العملاء عايزين إيه؟ وبيشتروا ليه؟', X, { help: l('Desires and buying motivations.', 'الرغبات ودوافع الشراء.') }),
  Q('obj.objections', 'objections', 'longText', 'What objections do customers raise before buying?', 'إيه الاعتراضات اللي العملاء بيقولوها قبل الشراء؟', X),
  // competitors
  Q('comp.list', 'competitors', 'repeatable', 'Main competitors', 'أهم المنافسين', { kind: 'competitor' }, { columns: C(['name', 'Competitor', 'المنافس'], ['link', 'Website / page', 'الموقع / الصفحة'], ['note', 'What they do better / worse', 'بيعملوا أحسن / أضعف في إيه']) }),
  // positioning, identity, tone
  Q('pos.usp', 'positioning', 'longText', 'What makes you different? (USP)', 'إيه اللي بيميزك عن غيرك؟ (USP)', B('usp')),
  Q('pos.pos', 'positioning', 'longText', 'Brand positioning', 'تموضع البراند', B('positioning')),
  Q('id.colors', 'identity', 'shortText', 'Brand colors and fonts', 'ألوان وخطوط البراند', X),
  Q('id.assets', 'identity', 'longText', 'Link to brand guidelines / logo files', 'رابط دليل الهوية / ملفات اللوجو', X),
  Q('tone.tone', 'tone', 'longText', 'Tone of voice (how should the brand sound?)', 'نبرة الصوت (البراند المفروض يتكلم إزاي؟)', B('tone')),
  // previous marketing / ads
  Q('prev.activities', 'prevMarketing', 'longText', 'Marketing activities done before and what worked', 'الأنشطة التسويقية السابقة وإيه اللي نجح', B('previousPerformance')),
  Q('prev.channels', 'prevMarketing', 'multiChoice', 'Channels you currently use', 'القنوات اللي بتستخدمها دلوقتي', B('channels'), { required: true, options: opts('platform') }),
  Q('prev.adresults', 'prevAds', 'longText', 'Results of previous advertising (spend, results, best campaigns)', 'نتايج الإعلانات السابقة (الإنفاق، النتايج، أفضل الحملات)', X),
  // budget
  Q('bud.monthly', 'budget', 'currency', 'Monthly marketing budget', 'ميزانية التسويق الشهرية', B('monthlyBudget'), { help: l('Advertising budget is separate from agency fees.', 'ميزانية الإعلانات منفصلة عن أتعاب الوكالة.') }),
  // sales
  Q('sales.process', 'sales', 'longText', 'How does a lead become a customer today?', 'العميل المحتمل بيتحول لعميل إزاي دلوقتي؟', X),
  // ops
  Q('ops.capacity', 'ops', 'longText', 'Operational capacity (stock, delivery, team) that limits growth', 'القدرة التشغيلية (المخزون، التوصيل، الفريق) اللي ممكن تحد من النمو', X),
  // services
  Q('svc.expect', 'services', 'longText', 'What do you expect from the agency?', 'بتتوقع إيه من الوكالة؟', X),
  // ---------- service specific ----------
  Q('media.prevspend', 'svc', 'currency', 'Total advertising spend in the past 6 months', 'إجمالي الإنفاق الإعلاني آخر 6 شهور', X, G('media')),
  Q('media.budget', 'svc', 'currency', 'Planned monthly advertising budget', 'ميزانية الإعلانات الشهرية المخططة', X, G('media')),
  Q('media.platforms', 'svc', 'multiChoice', 'Advertising platforms', 'منصات الإعلان', X, { ...G('media'), options: opts('platform') }),
  Q('media.history', 'svc', 'table', 'Historical campaign performance', 'أداء الحملات السابقة', X, { ...G('media'), columns: C(['platform', 'Platform', 'المنصة'], ['period', 'Period', 'الفترة'], ['spend', 'Spend', 'الإنفاق'], ['result', 'Results (sales/leads)', 'النتايج (مبيعات/عملاء)']) }),
  YN('media.tracking', 'svc', 'Is conversion tracking set up?', 'هل التتبع (Tracking) متظبط؟', G('media')),
  Q('media.pixel', 'svc', 'singleChoice', 'Pixel / Conversion API status', 'حالة البيكسل / Conversion API', X, { ...G('media'), options: O(['none', 'Not installed', 'مش متركّب'], ['pixel', 'Pixel only', 'بيكسل بس'], ['both', 'Pixel + Conversion API', 'بيكسل + Conversion API'], ['unknown', 'Not sure', 'مش متأكد']) }),
  Q('media.conv', 'svc', 'shortText', 'Conversion objective (purchase, lead, message…)', 'هدف التحويل (شراء، ليد، رسالة…)', X, G('media')),
  Q('media.target', 'svc', 'shortText', 'Target CPA / CPL / ROAS (only if you have one — a target, not a guarantee)', 'المستهدف CPA / CPL / ROAS (لو عندك — مستهدف مش ضمان)', X, G('media')),
  Q('soc.current', 'svc', 'multiChoice', 'Current social platforms', 'منصات السوشيال الحالية', X, { ...G('social'), options: opts('platform') }),
  Q('soc.accounts', 'svc', 'table', 'Existing social media accounts', 'حسابات السوشيال الموجودة', X, { ...G('social'), columns: C(['platform', 'Platform', 'المنصة'], ['url', 'Account link', 'رابط الحساب'], ['followers', 'Followers', 'عدد المتابعين']) }),
  Q('soc.freq', 'svc', 'shortText', 'Publishing frequency per platform', 'معدل النشر على كل منصة', X, G('social')),
  Q('soc.content', 'svc', 'longText', 'Content preferences (types you like / dislike)', 'تفضيلات المحتوى (اللي بتحبه واللي مش بتحبه)', X, G('social')),
  Q('soc.guidelines', 'svc', 'longText', 'Brand guidelines to follow', 'إرشادات البراند اللي لازم نلتزم بها', X, G('social')),
  Q('soc.approval', 'svc', 'longText', 'Approval process (who approves, how fast)', 'عملية الموافقة (مين بيوافق وبسرعة قد إيه)', X, { ...G('social'), help: l('Also used in the scope of work.', 'بتتستخدم كمان في نطاق العمل.') }),
  Q('soc.community', 'svc', 'longText', 'Community management requirements (replies, DMs, hours)', 'متطلبات إدارة المجتمع (الردود، الرسائل، المواعيد)', X, G('social')),
  Q('cre.winning', 'svc', 'longText', 'Previous winning creatives (links or description)', 'الكريتيف الناجحة قبل كده (روابط أو وصف)', X, G('creative')),
  Q('cre.assets', 'svc', 'longText', 'Available creative assets (photos, videos, models)', 'المواد الإبداعية المتاحة (صور، فيديوهات، موديلز)', X, G('creative')),
  Q('cre.priority', 'svc', 'longText', 'Product priorities for creative focus', 'أولويات المنتجات للتركيز الإبداعي', X, G('creative')),
  Q('cre.production', 'svc', 'longText', 'Production capabilities on your side (studio, team)', 'إمكانيات الإنتاج عندك (استوديو، فريق)', X, G('creative')),
  Q('web.type', 'svc', 'singleChoice', 'Website type', 'نوع الموقع', X, { ...G('web'), options: O(['corporate', 'Corporate', 'موقع شركة'], ['landing', 'Landing page', 'صفحة هبوط'], ['ecommerce', 'Online store', 'متجر إلكتروني'], ['other', 'Other', 'أخرى']) }),
  Q('web.pages', 'svc', 'longText', 'Required pages', 'الصفحات المطلوبة', X, G('web')),
  Q('web.features', 'svc', 'longText', 'Required functionality', 'الوظائف المطلوبة', X, G('web')),
  Q('web.domain', 'svc', 'shortText', 'Domain (existing or desired)', 'الدومين (الحالي أو المطلوب)', X, G('web')),
  Q('web.hosting', 'svc', 'shortText', 'Hosting (provider / who pays)', 'الاستضافة (المزوّد / مين بيدفع)', X, G('web')),
  Q('web.payment', 'svc', 'multiChoice', 'Payment gateways', 'بوابات الدفع', X, { ...G('web'), options: O(['cod', 'Cash on delivery', 'دفع عند الاستلام'], ['card', 'Card gateway', 'بوابة كروت'], ['wallet', 'Mobile wallets', 'محافظ إلكترونية'], ['bank', 'Bank transfer', 'تحويل بنكي'], ['other', 'Other', 'أخرى']) }),
  Q('web.integrations', 'svc', 'longText', 'Required integrations (CRM, shipping, analytics…)', 'التكاملات المطلوبة (CRM، شحن، تحليلات…)', X, G('web')),
  Q('web.langs', 'svc', 'multiChoice', 'Website languages', 'لغات الموقع', X, { ...G('web'), options: O(['ar', 'Arabic', 'عربي'], ['en', 'English', 'إنجليزي'], ['other', 'Other', 'أخرى']) }),
  Q('web.refs', 'svc', 'longText', 'Reference websites you like', 'مواقع مرجعية عاجباك', X, G('web')),
  Q('ecom.platform', 'svc', 'shortText', 'Store platform (Shopify, WooCommerce, custom…)', 'منصة المتجر (Shopify، WooCommerce، مخصص…)', X, G('ecom')),
  Q('ecom.size', 'svc', 'number', 'Product catalog size (number of products)', 'حجم الكتالوج (عدد المنتجات)', X, G('ecom')),
  Q('ecom.aov', 'svc', 'currency', 'Average order value', 'متوسط قيمة الطلب (AOV)', X, G('ecom')),
  Q('ecom.cost', 'svc', 'longText', 'Product costs', 'تكلفة المنتجات', X, G('ecom')),
  Q('ecom.margin', 'svc', 'longText', 'Profit margins by product', 'هوامش الربح للمنتجات', X, G('ecom')),
  Q('ecom.shipping', 'svc', 'currency', 'Average shipping cost', 'متوسط تكلفة الشحن', X, G('ecom')),
  Q('ecom.returns', 'svc', 'number', 'Return rate (%)', 'نسبة المرتجعات (%)', X, G('ecom')),
  Q('ecom.delivery', 'svc', 'number', 'Delivery success rate (%)', 'نسبة نجاح التوصيل (%)', X, G('ecom')),
  Q('ecom.sales', 'svc', 'longText', 'Current sales performance (orders / revenue per month)', 'أداء المبيعات الحالي (طلبات / إيراد شهري)', X, G('ecom')),
  Q('sal.team', 'svc', 'number', 'Sales team size', 'حجم فريق المبيعات', X, G('sales')),
  Q('sal.channels', 'svc', 'multiChoice', 'Sales channels', 'قنوات البيع', X, { ...G('sales'), options: O(['online', 'Online', 'أونلاين'], ['whatsapp', 'WhatsApp / DM', 'واتساب / رسائل'], ['phone', 'Phone', 'تليفون'], ['store', 'Physical store', 'فرع'], ['field', 'Field sales', 'مبيعات ميدانية']) }),
  Q('sal.process', 'svc', 'longText', 'Sales process steps', 'خطوات عملية البيع', X, G('sales')),
  Q('sal.qual', 'svc', 'longText', 'How do you qualify leads?', 'بتأهّل العملاء المحتملين إزاي؟', X, G('sales')),
  Q('sal.followup', 'svc', 'longText', 'Follow-up process', 'عملية المتابعة', X, G('sales')),
  Q('sal.crm', 'svc', 'shortText', 'CRM / tools used', 'الـ CRM والأدوات المستخدمة', X, G('sales')),
  Q('sal.conv', 'svc', 'number', 'Current lead-to-sale conversion rate (%)', 'نسبة التحويل الحالية من ليد لبيع (%)', X, G('sales')),
  Q('sal.target', 'svc', 'longText', 'Sales targets', 'مستهدفات المبيعات', X, G('sales')),
];
export const DEFAULT_TEMPLATE: QTemplate = { id: 'tpl_default', name: 'Business Brief (default)', sections: SECTIONS, questions: DEFAULT_QUESTIONS, builtin: true };
