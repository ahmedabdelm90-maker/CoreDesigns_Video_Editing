import type { Bi } from '@/types';

export interface ServiceCategory { id: string; name: { en: string; ar: string }; order: number; archived?: boolean; module?: string }
export interface Deliverable { id: string; name: string; qty: number | null; frequency: string; note?: string }
export interface ServiceDef { id: string; categoryId: string; name: { en: string; ar: string }; description?: { en: string; ar: string }; order: number; archived?: boolean; custom?: boolean }
export const FREQUENCIES: { value: string; en: string; ar: string }[] = [
  { value: 'oneTime', en: 'One-time', ar: 'مرة واحدة' }, { value: 'daily', en: 'Daily', ar: 'يوميًا' }, { value: 'weekly', en: 'Weekly', ar: 'أسبوعيًا' }, { value: 'biweekly', en: 'Every two weeks', ar: 'كل أسبوعين' },
  { value: 'monthly', en: 'Monthly', ar: 'شهريًا' }, { value: 'quarterly', en: 'Quarterly', ar: 'كل 3 شهور' }, { value: 'asNeeded', en: 'As needed', ar: 'حسب الحاجة' },
];
export const freqLabel = (v: string, ar: boolean) => { const f = FREQUENCIES.find((x) => x.value === v); return f ? (ar ? f.ar : f.en) : v; };

const C = (id: string, en: string, ar: string, order: number, module?: string): ServiceCategory => ({ id, name: { en, ar }, order, module });
export const DEFAULT_CATEGORIES: ServiceCategory[] = [
  C('cat_strategy', 'Strategy & Consulting', 'الاستراتيجية والاستشارات', 1, 'business'), C('cat_social', 'Social Media Management', 'إدارة السوشيال ميديا', 2, 'social'),
  C('cat_perf', 'Performance Marketing', 'التسويق بالأداء', 3, 'campaigns'), C('cat_creative', 'Creative Production', 'الإنتاج الإبداعي', 4, 'production'),
  C('cat_web', 'Web & E-commerce', 'المواقع والتجارة الإلكترونية', 5, 'web'), C('cat_sales', 'Sales & Business Development', 'المبيعات وتطوير الأعمال', 6, 'sales'),
];
const S = (id: string, cat: string, en: string, ar: string, order: number): ServiceDef => ({ id, categoryId: cat, name: { en, ar }, order });
export const DEFAULT_SERVICES: ServiceDef[] = [
  S('marketing_strategy', 'cat_strategy', 'Marketing Strategy', 'الاستراتيجية التسويقية', 1), S('social_strategy', 'cat_strategy', 'Social Media Strategy', 'استراتيجية السوشيال ميديا', 2), S('creative_strategy', 'cat_strategy', 'Creative Strategy', 'الاستراتيجية الإبداعية', 3),
  S('business_analysis', 'cat_strategy', 'Business Analysis', 'تحليل البيزنس', 4), S('marketing_audit', 'cat_strategy', 'Marketing Audit', 'مراجعة تسويقية (Audit)', 5), S('marketing_consultation', 'cat_strategy', 'Marketing Consultation', 'استشارات تسويقية', 6), S('brand_strategy', 'cat_strategy', 'Brand Strategy', 'استراتيجية البراند', 7),
  S('smm', 'cat_social', 'Social Media Management', 'إدارة السوشيال ميديا', 1), S('content_strategy', 'cat_social', 'Content Strategy', 'استراتيجية المحتوى', 2), S('content_creation', 'cat_social', 'Content Creation', 'إنشاء المحتوى', 3),
  S('copywriting', 'cat_social', 'Copywriting', 'كتابة المحتوى (Copywriting)', 4), S('community_management', 'cat_social', 'Community Management', 'إدارة المجتمع', 5), S('moderation', 'cat_social', 'Moderation', 'الرد والمتابعة (Moderation)', 6), S('content_publishing', 'cat_social', 'Content Publishing', 'نشر المحتوى', 7),
  S('media_buying', 'cat_perf', 'Media Buying', 'الميديا بايينج', 1), S('meta_ads', 'cat_perf', 'Meta Ads', 'إعلانات ميتا', 2), S('tiktok_ads', 'cat_perf', 'TikTok Ads', 'إعلانات تيك توك', 3), S('google_ads', 'cat_perf', 'Google Ads', 'إعلانات جوجل', 4),
  S('snapchat_ads', 'cat_perf', 'Snapchat Ads', 'إعلانات سناب شات', 5), S('tracking_analytics', 'cat_perf', 'Tracking & Analytics', 'التتبع والتحليلات', 6), S('pixel_capi', 'cat_perf', 'Pixel and Conversion API Setup', 'إعداد البيكسل وConversion API', 7), S('cro', 'cat_perf', 'Conversion Rate Optimization', 'تحسين معدل التحويل (CRO)', 8),
  S('graphic_design', 'cat_creative', 'Graphic Design', 'تصميم جرافيك', 1), S('video_editing', 'cat_creative', 'Video Editing', 'مونتاج فيديو', 2), S('motion_graphics', 'cat_creative', 'Motion Graphics', 'موشن جرافيك', 3), S('ugc', 'cat_creative', 'UGC Production', 'إنتاج UGC', 4),
  S('igc', 'cat_creative', 'IGC Production', 'إنتاج IGC', 5), S('photography', 'cat_creative', 'Photography', 'تصوير فوتوغرافي', 6), S('ai_video', 'cat_creative', 'AI Video Production', 'إنتاج فيديو بالذكاء الاصطناعي', 7),
  S('landing_page', 'cat_web', 'Landing Page Development', 'تطوير صفحات هبوط', 1), S('corporate_website', 'cat_web', 'Corporate Website Development', 'تطوير موقع شركة', 2), S('ecommerce_store', 'cat_web', 'E-commerce Store Development', 'تطوير متجر إلكتروني', 3),
  S('website_management', 'cat_web', 'Website Management', 'إدارة الموقع', 4), S('website_optimization', 'cat_web', 'Website Optimization', 'تحسين الموقع', 5),
  S('crm', 'cat_sales', 'CRM Management', 'إدارة CRM', 1), S('sales_process', 'cat_sales', 'Sales Process Development', 'تطوير عملية المبيعات', 2), S('sales_scripts', 'cat_sales', 'Sales Scripts', 'سكريبتات المبيعات', 3),
  S('sales_training', 'cat_sales', 'Sales Team Training', 'تدريب فريق المبيعات', 4), S('followup_system', 'cat_sales', 'Customer Follow-up System', 'نظام متابعة العملاء', 5), S('performance_reporting', 'cat_sales', 'Performance Reporting', 'تقارير الأداء', 6),
];

/** Typical deliverables per service: [en, ar, qty, frequency]. Everything is a *starting point* that the user edits — nothing is fixed or priced. */
type D = [string, string, number | null, string];
const DELIV: Record<string, D[]> = {
  marketing_strategy: [['Marketing strategy document', 'وثيقة الاستراتيجية التسويقية', 1, 'oneTime'], ['Quarterly strategy review', 'مراجعة ربع سنوية للاستراتيجية', 1, 'quarterly']],
  social_strategy: [['Social media strategy', 'استراتيجية السوشيال ميديا', 1, 'oneTime'], ['Monthly content plan', 'خطة محتوى شهرية', 1, 'monthly']], creative_strategy: [['Creative strategy (pillars, angles, concepts)', 'استراتيجية إبداعية (محاور وزوايا وأفكار)', 1, 'monthly'], ['Creative testing plan', 'خطة اختبار الكرييتيف', 1, 'monthly']],
  business_analysis: [['Business analysis report', 'تقرير تحليل البيزنس', 1, 'oneTime']], marketing_audit: [['Marketing audit report with recommendations', 'تقرير المراجعة التسويقية مع التوصيات', 1, 'oneTime']], marketing_consultation: [['Consultation sessions', 'جلسات استشارية', null, 'monthly']], brand_strategy: [['Brand strategy & positioning document', 'وثيقة استراتيجية البراند والتموضع', 1, 'oneTime']],
  smm: [['Posts published', 'منشورات منشورة', null, 'monthly'], ['Stories', 'ستوري', null, 'monthly'], ['Monthly performance report', 'تقرير أداء شهري', 1, 'monthly']], content_strategy: [['Content calendar', 'تقويم المحتوى', 1, 'monthly']], content_creation: [['Content pieces', 'قطع محتوى', null, 'monthly']],
  copywriting: [['Captions & ad copy', 'كابشنز ونصوص إعلانية', null, 'monthly']], community_management: [['Comment & message replies within agreed hours', 'الرد على التعليقات والرسائل خلال ساعات متفق عليها', null, 'daily']], moderation: [['Moderation of comments and messages', 'مراجعة التعليقات والرسائل', null, 'daily']], content_publishing: [['Scheduled and published posts', 'منشورات مجدولة ومنشورة', null, 'weekly']],
  media_buying: [['Campaign setup & management', 'إعداد وإدارة الحملات', null, 'monthly'], ['Optimization actions', 'تحسينات على الحملات', null, 'weekly'], ['Performance report', 'تقرير الأداء', 1, 'monthly']], meta_ads: [['Meta campaigns managed', 'حملات ميتا', null, 'monthly'], ['Performance report', 'تقرير الأداء', 1, 'monthly']], tiktok_ads: [['TikTok campaigns managed', 'حملات تيك توك', null, 'monthly']],
  google_ads: [['Google Ads campaigns managed', 'حملات جوجل', null, 'monthly']], snapchat_ads: [['Snapchat campaigns managed', 'حملات سناب شات', null, 'monthly']], tracking_analytics: [['Tracking plan & dashboard', 'خطة تتبع ولوحة متابعة', 1, 'oneTime']], pixel_capi: [['Pixel and Conversion API setup & verification', 'إعداد البيكسل وConversion API والتحقق منهما', 1, 'oneTime']], cro: [['CRO recommendations & tests', 'توصيات واختبارات CRO', null, 'monthly']],
  graphic_design: [['Graphic designs', 'تصميمات جرافيك', null, 'monthly']], video_editing: [['Edited videos', 'فيديوهات ممنتجة', null, 'monthly']], motion_graphics: [['Motion graphic pieces', 'قطع موشن جرافيك', null, 'monthly']], ugc: [['UGC videos', 'فيديوهات UGC', null, 'monthly']], igc: [['IGC videos', 'فيديوهات IGC', null, 'monthly']],
  photography: [['Photo shoot sessions', 'جلسات تصوير', null, 'monthly'], ['Edited photos', 'صور معدّلة', null, 'monthly']], ai_video: [['AI-generated videos', 'فيديوهات بالذكاء الاصطناعي', null, 'monthly']],
  landing_page: [['Landing pages', 'صفحات هبوط', null, 'oneTime']], corporate_website: [['Corporate website (agreed pages)', 'موقع شركة (الصفحات المتفق عليها)', 1, 'oneTime']], ecommerce_store: [['E-commerce store launch', 'إطلاق متجر إلكتروني', 1, 'oneTime']], website_management: [['Website updates & maintenance', 'تحديثات وصيانة الموقع', null, 'monthly']], website_optimization: [['Optimization actions (speed, SEO, UX)', 'تحسينات (سرعة، SEO، تجربة مستخدم)', null, 'monthly']],
  crm: [['CRM setup & management', 'إعداد وإدارة CRM', 1, 'monthly']], sales_process: [['Documented sales process', 'عملية مبيعات موثقة', 1, 'oneTime']], sales_scripts: [['Sales scripts', 'سكريبتات مبيعات', null, 'oneTime']], sales_training: [['Training sessions', 'جلسات تدريب', null, 'oneTime']], followup_system: [['Follow-up system & templates', 'نظام ونماذج متابعة', 1, 'oneTime']], performance_reporting: [['Performance report', 'تقرير الأداء', 1, 'monthly']],
};
const PLATFORM_CATS = new Set(['cat_social', 'cat_perf', 'cat_creative']);
const RESP: Record<string, { client: Bi[]; provider: Bi[]; reporting: string; approval: Bi }> = {
  cat_strategy: { client: [{ en: 'Provide accurate business information and access to relevant data', ar: 'توفير معلومات دقيقة عن البيزنس وإتاحة البيانات اللازمة' }, { en: 'Attend scheduled meetings and give feedback on time', ar: 'حضور الاجتماعات المتفق عليها وإبداء الملاحظات في المواعيد' }], provider: [{ en: 'Deliver the agreed documents on the agreed dates', ar: 'تسليم الوثائق المتفق عليها في المواعيد المحددة' }, { en: 'Present and explain the recommendations', ar: 'عرض التوصيات وشرحها' }], reporting: 'monthly', approval: { en: 'The client reviews and approves strategic documents in writing (message or email).', ar: 'يراجع العميل الوثائق الاستراتيجية ويعتمدها كتابيًا (رسالة أو إيميل).' } },
  cat_social: { client: [{ en: 'Provide brand assets, product information and timely approvals', ar: 'توفير أصول البراند ومعلومات المنتجات والموافقات في الوقت المناسب' }, { en: 'Give the provider access to the social accounts', ar: 'إتاحة الوصول للحسابات للمزوّد' }], provider: [{ en: 'Plan, create and publish content according to the approved plan', ar: 'تخطيط المحتوى وإنشاؤه ونشره حسب الخطة المعتمدة' }, { en: 'Share a periodic performance report', ar: 'مشاركة تقرير أداء دوري' }], reporting: 'monthly', approval: { en: 'Content is shared for client approval before publishing; unanswered items follow the agreed approval window.', ar: 'المحتوى بيتشارك مع العميل للموافقة قبل النشر، وغير المردود عليه بيتبع مدة الموافقة المتفق عليها.' } },
  cat_perf: { client: [{ en: 'Provide the advertising budget and payment method on the platforms', ar: 'توفير ميزانية الإعلانات وطريقة الدفع على المنصات' }, { en: 'Give access to ad accounts, pages, pixel and tracking tools', ar: 'إتاحة الوصول لحسابات الإعلانات والصفحات والبيكسل وأدوات التتبع' }], provider: [{ en: 'Set up, run and optimise campaigns within the approved budget', ar: 'إعداد وتشغيل وتحسين الحملات ضمن الميزانية المعتمدة' }, { en: 'Report results transparently', ar: 'الإبلاغ عن النتائج بشفافية' }], reporting: 'weekly', approval: { en: 'Budget changes and new campaign directions need the client’s approval.', ar: 'تغييرات الميزانية والاتجاهات الجديدة للحملات تحتاج موافقة العميل.' } },
  cat_creative: { client: [{ en: 'Provide product access, references and timely feedback', ar: 'توفير المنتجات والمراجع وإبداء الملاحظات في الوقت المناسب' }], provider: [{ en: 'Produce the agreed deliverables to the agreed quality and format', ar: 'إنتاج المخرجات المتفق عليها بالجودة والصيغة المتفق عليها' }], reporting: 'monthly', approval: { en: 'Each deliverable is approved by the client before final delivery.', ar: 'كل مخرج بيتعتمد من العميل قبل التسليم النهائي.' } },
  cat_web: { client: [{ en: 'Provide content, images, domain and hosting access', ar: 'توفير المحتوى والصور والدومين والاستضافة' }, { en: 'Approve designs and functionality at each milestone', ar: 'اعتماد التصميمات والوظائف في كل مرحلة' }], provider: [{ en: 'Design, build and launch according to the approved scope', ar: 'التصميم والتطوير والإطلاق حسب النطاق المعتمد' }], reporting: 'monthly', approval: { en: 'Approval at each milestone: design, development, launch.', ar: 'موافقة في كل مرحلة: التصميم، التطوير، الإطلاق.' } },
  cat_sales: { client: [{ en: 'Provide access to the sales team, CRM and customer data', ar: 'إتاحة فريق المبيعات والـ CRM وبيانات العملاء' }], provider: [{ en: 'Design and implement the agreed sales processes and materials', ar: 'تصميم وتنفيذ عمليات ومواد المبيعات المتفق عليها' }], reporting: 'monthly', approval: { en: 'Processes and materials are approved by the client before rollout.', ar: 'العمليات والمواد بتتعتمد من العميل قبل التطبيق.' } },
};
const catOf = (id: string, cats: ServiceCategory[] = DEFAULT_CATEGORIES) => cats.find((c) => c.id === id);

export interface ScopeOfWork {
  description: string; deliverables: Deliverable[]; platforms: string[]; startDate?: string; endDate?: string; assignedIds: string[]; revisions: number | null;
  clientResponsibilities: string[]; providerResponsibilities: string[]; included: string[]; excluded: string[]; reporting: string; approval: string; terms: string; dependencies: string[]; additionalRequests: string;
}
let n = 0; const did = () => `dl_${Date.now().toString(36)}${(n++).toString(36)}`;
/** A proposed scope built from the service template. Always editable; never contains prices or promises about results. */
export function defaultScope(svc: { id: string; categoryId: string; name: { en: string; ar: string }; custom?: boolean }, ar: boolean): ScopeOfWork {
  const r = RESP[svc.categoryId] ?? RESP.cat_strategy; const dl = (DELIV[svc.id] ?? []).map(([en, a, qty, freq]) => ({ id: did(), name: ar ? a : en, qty, frequency: freq }));
  const name = ar ? svc.name.ar : svc.name.en; const L = (x: Bi) => (ar ? (x as { ar: string }).ar : (x as { en: string }).en);
  return {
    description: ar ? `تقديم خدمة «${name}» وفقًا لنطاق العمل المتفق عليه أدناه.` : `Delivery of “${name}” according to the scope agreed below.`,
    deliverables: dl, platforms: [], assignedIds: [], revisions: svc.categoryId === 'cat_creative' || svc.categoryId === 'cat_social' || svc.categoryId === 'cat_web' ? 2 : null,
    clientResponsibilities: r.client.map(L), providerResponsibilities: r.provider.map(L),
    included: dl.map((d) => d.name), excluded: [ar ? 'أي أعمال غير مذكورة صراحةً في نطاق العمل' : 'Any work not explicitly listed in this scope', ...(svc.categoryId === 'cat_perf' ? [ar ? 'ميزانية الإعلانات (بتُدفع مباشرة للمنصات)' : 'The advertising budget (paid directly to the platforms)'] : [])],
    reporting: r.reporting, approval: L(r.approval), terms: '', dependencies: [ar ? 'تسليم العميل للمعلومات والأصول المطلوبة في المواعيد المتفق عليها' : 'Client delivers required information and assets on time'],
    additionalRequests: ar ? 'أي طلبات إضافية خارج النطاق تُقيَّم وتُسعَّر بشكل منفصل وبموافقة كتابية من الطرفين.' : 'Requests outside this scope are assessed and priced separately, with written approval from both parties.',
  };
}
export const supportsPlatforms = (categoryId: string) => PLATFORM_CATS.has(categoryId);
export const categoryName = (id: string, ar: boolean, cats?: ServiceCategory[]) => { const c = catOf(id, cats); return c ? (ar ? c.name.ar : c.name.en) : id; };
export { catOf };

/** Which workspace modules a service category makes relevant (used for recommendations, never to hide existing data). */
export const MODULES_BY_CATEGORY: Record<string, string[]> = {
  cat_strategy: ['business', 'audience', 'competitors', 'annual'], cat_social: ['social', 'content', 'calendar', 'production', 'creative'], cat_perf: ['campaigns', 'testing', 'analytics', 'creative'],
  cat_creative: ['production', 'assets', 'creative'], cat_web: ['offers', 'analytics'], cat_sales: ['audience', 'analytics', 'learning'],
};
