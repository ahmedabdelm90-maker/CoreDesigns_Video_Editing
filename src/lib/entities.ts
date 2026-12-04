import type { Bi, CollectionName } from '@/types';
import { b } from './utils';
import { OFFER_ENTITIES, OFFER_LINKABLE, offerScopeFields } from './offerEntities';

export type FieldType = 'text' | 'textarea' | 'number' | 'money' | 'percent' | 'date' | 'select' | 'multi' | 'ref' | 'refMulti' | 'list' | 'url' | 'rating';
export interface FieldDef {
  key: string; label: Bi; type: FieldType; options?: string; ref?: CollectionName; required?: boolean;
  section?: Bi; tab?: string; core?: boolean; help?: Bi; wide?: boolean; min?: number; max?: number; showIf?: (v: Record<string, any>) => boolean; placeholder?: Bi;
}
export interface EntityConfig {
  name: CollectionName; singular: Bi; plural: Bi; titleKey: string; scoped: boolean; fields: FieldDef[];
  columns: string[]; filters: string[]; searchKeys: string[];
}

const f = (key: string, en: string, ar: string, type: FieldType = 'text', extra: Partial<FieldDef> = {}): FieldDef => ({ key, label: b(en, ar), type, ...extra });
const S = (en: string, ar: string) => b(en, ar);

/** Raw test metrics for control (c_) and variant (v_). Blank = unavailable (rendered N/A, never 0). */
const metricFields = (p: 'c' | 'v', sec: Bi): FieldDef[] => ([
  ['spend', 'Spend', 'الإنفاق'], ['reach', 'Reach', 'الوصول'], ['impressions', 'Impressions', 'الظهور'], ['clicks', 'Link clicks', 'نقرات الرابط'],
  ['views3s', '3-sec video views', 'مشاهدات 3 ثواني'], ['thruplays', 'ThruPlays', 'مشاهدات كاملة'], ['leads', 'Leads', 'ليدز'], ['qualifiedLeads', 'Qualified leads', 'ليدز مؤهلة'],
  ['purchases', 'Purchases', 'عمليات شراء'], ['revenue', 'Revenue', 'الإيراد'],
] as const).map(([k, en, ar]) => f(`${p}_${k}`, en, ar, 'number', { section: sec, min: 0 }));

export const ENTITIES: Partial<Record<CollectionName, EntityConfig>> = {
  clients: {
    name: 'clients', singular: S('Client', 'عميل'), plural: S('Clients', 'العملاء'), titleKey: 'name', scoped: false,
    fields: [
      f('name', 'Brand name', 'اسم البراند', 'text', { required: true }), f('industry', 'Industry', 'المجال', 'text', { required: true }),
      f('status', 'Status', 'الحالة', 'select', { options: 'clientStatus', required: true }), f('managerId', 'Account manager', 'مدير الحساب', 'ref', { ref: 'team' }),
      f('contractStart', 'Contract start', 'بداية العقد', 'date'), f('contractEnd', 'Contract end', 'نهاية العقد', 'date'),
      f('monthlyBudget', 'Monthly ad budget', 'ميزانية الإعلانات الشهرية', 'money'), f('objective', 'Current marketing objective', 'الهدف التسويقي الحالي', 'text'),
      f('progress', 'Monthly progress', 'التقدم الشهري', 'percent', { min: 0, max: 100 }), f('teamIds', 'Assigned team', 'الفريق المعيّن', 'refMulti', { ref: 'team' }),
      f('brandAssets', 'Brand asset links', 'روابط أصول البراند', 'list', { wide: true }),
    ],
    columns: ['name', 'industry', 'status', 'managerId', 'monthlyBudget', 'progress'], filters: ['status'], searchKeys: ['name', 'industry'],
  },
  team: {
    name: 'team', singular: S('Team member', 'عضو فريق'), plural: S('Team', 'الفريق'), titleKey: 'name', scoped: false,
    fields: [
      f('name', 'Name', 'الاسم', 'text', { required: true }), f('role', 'Role', 'الدور', 'select', { options: 'role', required: true }), f('email', 'Email', 'الإيميل', 'text'),
      f('clientIds', 'Assigned clients', 'العملاء المعيّنين', 'refMulti', { ref: 'clients' }), f('capacity', 'Weekly capacity (tasks)', 'الطاقة الأسبوعية (مهام)', 'number', { min: 1 }),
    ],
    columns: ['name', 'role', 'email', 'capacity'], filters: ['role'], searchKeys: ['name', 'email'],
  },
  audiences: {
    name: 'audiences', singular: S('Audience segment', 'شريحة جمهور'), plural: S('Audience segments', 'شرائح الجمهور'), titleKey: 'name', scoped: true,
    fields: [
      f('name', 'Segment name', 'اسم الشريحة', 'text', { required: true, section: S('Profile', 'البروفايل') }),
      f('demographics', 'Demographics', 'الديموغرافيا', 'textarea', { section: S('Profile', 'البروفايل') }), f('psychographics', 'Psychographics', 'السيكوجرافيا', 'textarea', { section: S('Profile', 'البروفايل') }),
      f('personaName', 'Buyer persona name', 'اسم البيرسونا', 'text', { section: S('Profile', 'البروفايل') }), f('personaBio', 'Persona story', 'قصة البيرسونا', 'textarea', { section: S('Profile', 'البروفايل') }),
      f('currentSituation', 'Current situation', 'الوضع الحالي', 'textarea', { section: S('Situation', 'الوضع') }), f('desiredSituation', 'Desired situation', 'الوضع المطلوب', 'textarea', { section: S('Situation', 'الوضع') }),
      f('painPoints', 'Pain points', 'نقاط الألم', 'list', { section: S('Needs & pains', 'الاحتياجات والآلام') }), f('problems', 'Problems', 'المشاكل', 'list', { section: S('Needs & pains', 'الاحتياجات والآلام') }),
      f('needs', 'Needs', 'الاحتياجات', 'list', { section: S('Needs & pains', 'الاحتياجات والآلام') }), f('desires', 'Desires', 'الرغبات', 'list', { section: S('Needs & pains', 'الاحتياجات والآلام') }),
      f('motivations', 'Buying motivations', 'دوافع الشراء', 'list', { section: S('Buying', 'الشراء') }), f('objections', 'Objections', 'الاعتراضات', 'list', { section: S('Buying', 'الشراء') }),
      f('triggers', 'Buying triggers', 'محفزات الشراء', 'list', { section: S('Buying', 'الشراء') }), f('awareness', 'Awareness level', 'مستوى الوعي', 'select', { options: 'awareness', section: S('Buying', 'الشراء') }),
      f('decisionProcess', 'Decision-making process', 'عملية اتخاذ القرار', 'textarea', { section: S('Buying', 'الشراء') }),
      f('platforms', 'Preferred platforms', 'المنصات المفضلة', 'multi', { options: 'platform', section: S('Media', 'الميديا') }), f('formats', 'Preferred formats', 'الفورمات المفضلة', 'multi', { options: 'format', section: S('Media', 'الميديا') }),
      f('customerLanguage', 'Customer language (phrases)', 'لغة العميل (عبارات)', 'list', { section: S('Voice', 'الصوت') }), f('voc', 'Voice of Customer', 'صوت العميل', 'textarea', { section: S('Voice', 'الصوت') }),
      f('salesFeedback', 'Sales feedback', 'ملاحظات المبيعات', 'textarea', { section: S('Voice', 'الصوت') }), f('sources', 'Research sources', 'مصادر البحث', 'list', { section: S('Evidence', 'الأدلة') }),
      f('evidence', 'Evidence', 'الدليل', 'textarea', { section: S('Evidence', 'الأدلة') }), f('confidence', 'Confidence level', 'مستوى الثقة', 'select', { options: 'confidence', section: S('Evidence', 'الأدلة') }),
    ],
    columns: ['name', 'awareness', 'platforms', 'confidence'], filters: ['awareness', 'confidence'], searchKeys: ['name', 'demographics', 'voc'],
  },
  insights: {
    name: 'insights', singular: S('Customer insight', 'إنسايت'), plural: S('Customer insights', 'إنسايتس العملاء'), titleKey: 'text', scoped: true,
    fields: [
      f('text', 'Insight', 'الإنسايت', 'textarea', { required: true, wide: true }), f('audienceId', 'Audience segment', 'الشريحة', 'ref', { ref: 'audiences', required: true }),
      f('type', 'Type', 'النوع', 'select', { options: 'insightType', required: true }), f('journeyStage', 'Journey stage', 'مرحلة الرحلة', 'select', { options: 'journeyStage' }),
      f('source', 'Source', 'المصدر', 'text'), f('confidence', 'Confidence', 'الثقة', 'select', { options: 'confidence' }),
    ],
    columns: ['text', 'audienceId', 'type', 'journeyStage', 'confidence'], filters: ['type', 'journeyStage', 'confidence'], searchKeys: ['text', 'source'],
  },
  competitors: {
    name: 'competitors', singular: S('Competitor', 'منافس'), plural: S('Competitors', 'المنافسين'), titleKey: 'name', scoped: true,
    fields: [
      f('name', 'Name', 'الاسم', 'text', { required: true }), f('website', 'Website', 'الموقع', 'url'), f('positioning', 'Positioning', 'التموضع', 'textarea', { wide: true }),
      f('pricing', 'Pricing', 'التسعير', 'text'), f('threat', 'Threat level', 'مستوى التهديد', 'select', { options: 'threat' }),
      f('strengths', 'Strengths', 'نقاط القوة', 'list'), f('weaknesses', 'Weaknesses', 'نقاط الضعف', 'list'), f('channels', 'Main channels', 'القنوات الرئيسية', 'multi', { options: 'platform' }),
      f('notes', 'Notes', 'ملاحظات', 'textarea', { wide: true }),
    ],
    columns: ['name', 'pricing', 'threat', 'channels'], filters: ['threat'], searchKeys: ['name', 'positioning'],
  },
  plans: {
    name: 'plans', singular: S('Strategy plan', 'خطة'), plural: S('Strategy plans', 'الخطط'), titleKey: 'title', scoped: true,
    fields: [
      f('level', 'Level', 'المستوى', 'select', { options: 'planLevel', required: true }), f('title', 'Title', 'العنوان', 'text', { required: true }),
      f('year', 'Year', 'السنة', 'number', { required: true }), f('quarter', 'Quarter (1-4)', 'الربع (1-4)', 'number', { min: 1, max: 4, showIf: (v) => v.level !== 'annual' }),
      f('month', 'Month (1-12)', 'الشهر (1-12)', 'number', { min: 1, max: 12, showIf: (v) => v.level === 'monthly' }), f('status', 'Status', 'الحالة', 'select', { options: 'planStatus' }),
      f('objectives', 'Objectives', 'الأهداف', 'list', { wide: true, section: S('Objectives', 'الأهداف') }),
      f('revenueTarget', 'Revenue / sales target', 'مستهدف الإيراد / المبيعات', 'money', { section: S('Targets', 'المستهدفات') }), f('budget', 'Marketing budget', 'ميزانية التسويق', 'money', { section: S('Targets', 'المستهدفات') }),
      f('kpis', 'Target KPIs', 'مؤشرات الأداء المستهدفة', 'list', { section: S('Targets', 'المستهدفات') }),
      f('priorities', 'Strategic priorities', 'الأولويات الاستراتيجية', 'list', { section: S('Strategy', 'الاستراتيجية'), showIf: (v) => v.level === 'annual' }),
      f('opportunities', 'Growth opportunities', 'فرص النمو', 'list', { section: S('Strategy', 'الاستراتيجية'), showIf: (v) => v.level === 'annual' }),
      f('seasonal', 'Seasonal opportunities', 'الفرص الموسمية', 'list', { section: S('Strategy', 'الاستراتيجية'), showIf: (v) => v.level === 'annual' }),
      f('campaignsPlan', 'Major / priority campaigns', 'الحملات الرئيسية', 'list', { section: S('Strategy', 'الاستراتيجية') }),
      f('initiatives', 'Strategic initiatives', 'المبادرات الاستراتيجية', 'list', { section: S('Strategy', 'الاستراتيجية'), showIf: (v) => v.level === 'quarterly' }),
      f('review', 'Performance review', 'مراجعة الأداء', 'textarea', { section: S('Strategy', 'الاستراتيجية'), showIf: (v) => v.level === 'quarterly', wide: true }),
      f('audience', 'Target audience', 'الجمهور المستهدف', 'text', { section: S('Monthly focus', 'تركيز الشهر'), showIf: (v) => v.level === 'monthly' }),
      f('funnelPriority', 'Funnel priority', 'أولوية الفانل', 'select', { options: 'funnel', section: S('Monthly focus', 'تركيز الشهر'), showIf: (v) => v.level === 'monthly' }),
      f('platformPriority', 'Platform priorities', 'أولويات المنصات', 'multi', { options: 'platform', section: S('Monthly focus', 'تركيز الشهر'), showIf: (v) => v.level === 'monthly' }),
      f('contentPriorities', 'Content priorities', 'أولويات المحتوى', 'list', { section: S('Monthly focus', 'تركيز الشهر'), showIf: (v) => v.level === 'monthly' }),
      f('testingPlan', 'Testing plan', 'خطة الاختبار', 'textarea', { section: S('Monthly focus', 'تركيز الشهر'), showIf: (v) => v.level === 'monthly', wide: true }),
      f('expected', 'Expected results', 'النتائج المتوقعة', 'textarea', { section: S('Results', 'النتائج'), showIf: (v) => v.level === 'monthly' }),
      f('actual', 'Actual results', 'النتائج الفعلية', 'textarea', { section: S('Results', 'النتائج'), showIf: (v) => v.level === 'monthly' }),
      f('recommendations', 'Strategic recommendations', 'التوصيات الاستراتيجية', 'textarea', { section: S('Results', 'النتائج'), showIf: (v) => v.level === 'monthly', wide: true }),
    ],
    columns: ['level', 'title', 'year', 'status', 'budget'], filters: ['level', 'status'], searchKeys: ['title'],
  },
  pillars: {
    name: 'pillars', singular: S('Content pillar', 'محور محتوى'), plural: S('Content pillars', 'محاور المحتوى'), titleKey: 'name', scoped: true,
    fields: [
      f('name', 'Pillar name', 'اسم المحور', 'text', { required: true }), f('objective', 'Strategic objective', 'الهدف الاستراتيجي', 'text'),
      f('audienceIds', 'Target audiences', 'الجمهور المستهدف', 'refMulti', { ref: 'audiences' }), f('funnel', 'Funnel stage', 'مرحلة الفانل', 'select', { options: 'funnel' }),
      f('priority', 'Priority', 'الأولوية', 'select', { options: 'priority' }), f('description', 'Description', 'الوصف', 'textarea', { wide: true }),
    ],
    columns: ['name', 'objective', 'funnel', 'priority'], filters: ['funnel', 'priority'], searchKeys: ['name', 'description'],
  },
  topics: {
    name: 'topics', singular: S('Topic', 'موضوع'), plural: S('Topics', 'المواضيع'), titleKey: 'name', scoped: true,
    fields: [
      f('name', 'Topic name', 'اسم الموضوع', 'text', { required: true }), f('pillarId', 'Content pillar', 'محور المحتوى', 'ref', { ref: 'pillars', required: true }),
      f('insightId', 'Audience insight', 'الإنسايت', 'ref', { ref: 'insights' }), f('problem', 'Customer problem', 'مشكلة العميل', 'textarea'), f('outcome', 'Desired outcome', 'النتيجة المطلوبة', 'textarea'),
      f('relevance', 'Business relevance', 'الصلة بالبيزنس', 'textarea'), f('funnel', 'Funnel stage', 'مرحلة الفانل', 'select', { options: 'funnel' }), f('awareness', 'Awareness level', 'مستوى الوعي', 'select', { options: 'awareness' }),
      f('objective', 'Strategic objective', 'الهدف الاستراتيجي', 'select', { options: 'objective' }), f('priority', 'Priority', 'الأولوية', 'select', { options: 'priority' }),
      f('hypothesis', 'Marketing hypothesis', 'الفرضية التسويقية', 'textarea', { wide: true }),
    ],
    columns: ['name', 'pillarId', 'funnel', 'awareness', 'priority'], filters: ['pillarId', 'funnel', 'priority'], searchKeys: ['name', 'hypothesis'],
  },
  angles: {
    name: 'angles', singular: S('Marketing angle', 'زاوية تسويقية'), plural: S('Marketing angles', 'الزوايا التسويقية'), titleKey: 'name', scoped: true,
    fields: [
      f('name', 'Angle name', 'اسم الزاوية', 'text', { required: true }), f('category', 'Category', 'التصنيف', 'select', { options: 'angleCategory', required: true }),
      f('topicId', 'Topic', 'الموضوع', 'ref', { ref: 'topics', required: true }), f('audienceId', 'Target audience', 'الجمهور', 'ref', { ref: 'audiences' }),
      f('coreMessage', 'Core message', 'الرسالة الأساسية', 'textarea', { wide: true }), f('insightText', 'Customer insight', 'إنسايت العميل', 'textarea'),
      f('emotional', 'Emotional trigger', 'المحفز العاطفي', 'text'), f('rational', 'Rational benefit', 'الفائدة المنطقية', 'text'), f('evidence', 'Supporting evidence', 'دليل داعم', 'textarea'),
      f('hypothesis', 'Hypothesis', 'الفرضية', 'textarea', { wide: true }), f('priority', 'Priority', 'الأولوية', 'select', { options: 'priority' }),
    ],
    columns: ['name', 'category', 'topicId', 'priority'], filters: ['category', 'topicId', 'priority'], searchKeys: ['name', 'coreMessage'],
  },
  concepts: {
    name: 'concepts', singular: S('Creative concept', 'فكرة إبداعية'), plural: S('Creative concepts', 'الأفكار الإبداعية'), titleKey: 'title', scoped: true,
    fields: [
      f('title', 'Concept title', 'عنوان الفكرة', 'text', { required: true, section: S('Concept', 'الفكرة') }), f('creativeId', 'Creative ID', 'كود الكرييتيف', 'text', { section: S('Concept', 'الفكرة'), placeholder: b('Auto-generated', 'يتولد تلقائيًا') }),
      f('topicId', 'Topic', 'الموضوع', 'ref', { ref: 'topics', section: S('Concept', 'الفكرة') }), f('angleId', 'Marketing angle', 'الزاوية', 'ref', { ref: 'angles', required: true, section: S('Concept', 'الفكرة') }),
      f('format', 'Creative format', 'الفورمات', 'select', { options: 'format', required: true, section: S('Concept', 'الفكرة') }), f('status', 'Status', 'الحالة', 'select', { options: 'conceptStatus', section: S('Concept', 'الفكرة') }),
      f('hook', 'Hook', 'الهوك', 'textarea', { wide: true, section: S('Message', 'الرسالة') }), f('mainMessage', 'Main message', 'الرسالة الرئيسية', 'textarea', { wide: true, section: S('Message', 'الرسالة') }),
      f('framework', 'Storytelling framework', 'إطار الحكي', 'text', { section: S('Message', 'الرسالة') }), f('cta', 'CTA', 'الـ CTA', 'text', { section: S('Message', 'الرسالة') }),
      f('script', 'Script', 'السكريبت', 'textarea', { wide: true, section: S('Production', 'الإنتاج') }), f('visual', 'Visual direction', 'التوجيه البصري', 'textarea', { section: S('Production', 'الإنتاج') }),
      f('shotList', 'Shot list', 'قائمة اللقطات', 'list', { section: S('Production', 'الإنتاج') }), f('platform', 'Target platform', 'المنصة', 'select', { options: 'platform', section: S('Production', 'الإنتاج') }),
      f('funnel', 'Funnel stage', 'مرحلة الفانل', 'select', { options: 'funnel', section: S('Production', 'الإنتاج') }), f('requirements', 'Production requirements', 'متطلبات الإنتاج', 'textarea', { section: S('Production', 'الإنتاج') }),
      f('cost', 'Estimated cost', 'التكلفة التقديرية', 'money', { section: S('Production', 'الإنتاج') }), f('assigneeId', 'Assigned member', 'المسؤول', 'ref', { ref: 'team', section: S('Production', 'الإنتاج') }),
      f('assets', 'Related assets (links)', 'أصول مرتبطة (روابط)', 'list', { section: S('Production', 'الإنتاج') }),
      f('s_relevance', 'Audience relevance (1-5)', 'ارتباط بالجمهور (1-5)', 'rating', { section: S('Prioritization scores', 'تقييم الأولوية') }), f('s_insight', 'Strength of insight (1-5)', 'قوة الإنسايت (1-5)', 'rating', { section: S('Prioritization scores', 'تقييم الأولوية') }),
      f('s_impact', 'Business impact (1-5)', 'الأثر على البيزنس (1-5)', 'rating', { section: S('Prioritization scores', 'تقييم الأولوية') }), f('s_evidence', 'Evidence strength (1-5)', 'قوة الدليل (1-5)', 'rating', { section: S('Prioritization scores', 'تقييم الأولوية') }),
      f('s_feasibility', 'Production feasibility (1-5)', 'سهولة الإنتاج (1-5)', 'rating', { section: S('Prioritization scores', 'تقييم الأولوية') }), f('s_cost', 'Testing cost (1-5, 5 = most expensive)', 'تكلفة الاختبار (1-5، 5 = الأغلى)', 'rating', { section: S('Prioritization scores', 'تقييم الأولوية') }),
    ],
    columns: ['creativeId', 'title', 'format', 'angleId', 'status'], filters: ['format', 'status', 'platform'], searchKeys: ['title', 'hook', 'creativeId'],
  },
  content: {
    name: 'content', singular: S('Content item', 'عنصر محتوى'), plural: S('Content', 'المحتوى'), titleKey: 'title', scoped: true,
    fields: [
      f('title', 'Title', 'العنوان', 'text', { required: true, section: S('Basics', 'الأساسيات') }), f('contentId', 'Content ID', 'كود المحتوى', 'text', { section: S('Basics', 'الأساسيات'), placeholder: b('Auto-generated', 'يتولد تلقائيًا') }),
      f('stage', 'Workflow stage', 'مرحلة الإنتاج', 'select', { options: 'stage', required: true, section: S('Basics', 'الأساسيات') }), f('priority', 'Priority', 'الأولوية', 'select', { options: 'priority', section: S('Basics', 'الأساسيات') }),
      f('platform', 'Platform', 'المنصة', 'select', { options: 'platform', required: true, section: S('Basics', 'الأساسيات') }), f('format', 'Content format', 'الفورمات', 'select', { options: 'format', section: S('Basics', 'الأساسيات') }),
      f('distribution', 'Distribution', 'التوزيع', 'select', { options: 'distribution', section: S('Basics', 'الأساسيات') }), f('objective', 'Marketing objective', 'الهدف التسويقي', 'select', { options: 'objective', section: S('Strategy links', 'الربط الاستراتيجي') }),
      f('funnel', 'Funnel stage', 'مرحلة الفانل', 'select', { options: 'funnel', section: S('Strategy links', 'الربط الاستراتيجي') }), f('awareness', 'Awareness level', 'مستوى الوعي', 'select', { options: 'awareness', section: S('Strategy links', 'الربط الاستراتيجي') }),
      f('pillarId', 'Content pillar', 'المحور', 'ref', { ref: 'pillars', section: S('Strategy links', 'الربط الاستراتيجي') }), f('topicId', 'Topic', 'الموضوع', 'ref', { ref: 'topics', section: S('Strategy links', 'الربط الاستراتيجي') }),
      f('angleId', 'Marketing angle', 'الزاوية', 'ref', { ref: 'angles', section: S('Strategy links', 'الربط الاستراتيجي') }), f('conceptId', 'Creative concept', 'الفكرة الإبداعية', 'ref', { ref: 'concepts', section: S('Strategy links', 'الربط الاستراتيجي') }),
      f('campaignId', 'Campaign', 'الحملة', 'ref', { ref: 'campaigns', section: S('Strategy links', 'الربط الاستراتيجي') }),
      f('hook', 'Hook', 'الهوك', 'textarea', { wide: true, section: S('Copy', 'الكتابة') }), f('caption', 'Caption', 'الكابشن', 'textarea', { wide: true, section: S('Copy', 'الكتابة') }),
      f('script', 'Script', 'السكريبت', 'textarea', { wide: true, section: S('Copy', 'الكتابة') }), f('cta', 'CTA', 'الـ CTA', 'text', { section: S('Copy', 'الكتابة') }), f('hashtags', 'Hashtags', 'الهاشتاجات', 'text', { section: S('Copy', 'الكتابة') }),
      f('brief', 'Creative brief', 'البريف الإبداعي', 'textarea', { wide: true, section: S('Brief & assets', 'البريف والأصول') }), f('visualRefs', 'Visual references (links)', 'مراجع بصرية (روابط)', 'list', { section: S('Brief & assets', 'البريف والأصول') }),
      f('attachments', 'Asset attachments (links)', 'مرفقات (روابط)', 'list', { section: S('Brief & assets', 'البريف والأصول') }),
      f('copywriterId', 'Copywriter', 'الكاتب', 'ref', { ref: 'team', section: S('Team & dates', 'الفريق والمواعيد') }), f('designerId', 'Designer', 'المصمم', 'ref', { ref: 'team', section: S('Team & dates', 'الفريق والمواعيد') }),
      f('editorId', 'Video editor', 'المونتير', 'ref', { ref: 'team', section: S('Team & dates', 'الفريق والمواعيد') }), f('reviewerId', 'Reviewer', 'المراجع', 'ref', { ref: 'team', section: S('Team & dates', 'الفريق والمواعيد') }),
      f('dueDate', 'Due date', 'موعد التسليم', 'date', { section: S('Team & dates', 'الفريق والمواعيد') }), f('publishDate', 'Publishing date', 'موعد النشر', 'date', { section: S('Team & dates', 'الفريق والمواعيد') }),
      f('p_reach', 'Reach', 'الوصول', 'number', { section: S('Performance (optional)', 'الأداء (اختياري)'), min: 0 }), f('p_impressions', 'Impressions', 'الظهور', 'number', { section: S('Performance (optional)', 'الأداء (اختياري)'), min: 0 }),
      f('p_engagement', 'Engagements', 'التفاعلات', 'number', { section: S('Performance (optional)', 'الأداء (اختياري)'), min: 0 }), f('p_clicks', 'Clicks', 'النقرات', 'number', { section: S('Performance (optional)', 'الأداء (اختياري)'), min: 0 }),
      f('p_leads', 'Leads', 'الليدز', 'number', { section: S('Performance (optional)', 'الأداء (اختياري)'), min: 0 }),
    ],
    columns: ['contentId', 'title', 'platform', 'format', 'stage', 'publishDate'], filters: ['platform', 'format', 'stage', 'funnel', 'distribution'], searchKeys: ['title', 'hook', 'caption', 'contentId'],
  },
  campaigns: {
    name: 'campaigns', singular: S('Campaign', 'حملة'), plural: S('Campaigns', 'الحملات'), titleKey: 'name', scoped: true,
    fields: [
      f('name', 'Campaign name', 'اسم الحملة', 'text', { required: true, section: S('Plan', 'الخطة') }), f('status', 'Status', 'الحالة', 'select', { options: 'campaignStatus', required: true, section: S('Plan', 'الخطة') }),
      f('marketingObjective', 'Marketing objective', 'الهدف التسويقي', 'select', { options: 'objective', section: S('Plan', 'الخطة') }), f('objective', 'Campaign objective', 'هدف الحملة', 'text', { section: S('Plan', 'الخطة') }),
      f('platform', 'Advertising platform', 'منصة الإعلان', 'select', { options: 'platform', section: S('Plan', 'الخطة') }), f('audienceId', 'Target audience', 'الجمهور', 'ref', { ref: 'audiences', section: S('Plan', 'الخطة') }),
      f('funnel', 'Funnel stage', 'مرحلة الفانل', 'select', { options: 'funnel', section: S('Plan', 'الخطة') }), f('budget', 'Budget', 'الميزانية', 'money', { section: S('Plan', 'الخطة') }),
      f('startDate', 'Start date', 'تاريخ البداية', 'date', { section: S('Plan', 'الخطة') }), f('endDate', 'End date', 'تاريخ النهاية', 'date', { section: S('Plan', 'الخطة') }),
      f('offer', 'Offer', 'العرض', 'text', { section: S('Plan', 'الخطة') }), f('landingPage', 'Landing page', 'اللاندنج بيدج', 'url', { section: S('Plan', 'الخطة') }),
      f('conceptIds', 'Related creatives', 'الكرييتيف المرتبط', 'refMulti', { ref: 'concepts', section: S('Plan', 'الخطة'), wide: true }),
      f('t_leads', 'Target leads', 'ليدز مستهدفة', 'number', { section: S('Target KPIs', 'المؤشرات المستهدفة'), min: 0 }), f('t_cpl', 'Target CPL', 'CPL مستهدف', 'money', { section: S('Target KPIs', 'المؤشرات المستهدفة') }),
      f('t_revenue', 'Target revenue', 'إيراد مستهدف', 'money', { section: S('Target KPIs', 'المؤشرات المستهدفة') }), f('t_roas', 'Target ROAS', 'ROAS مستهدف', 'number', { section: S('Target KPIs', 'المؤشرات المستهدفة'), min: 0 }),
      f('a_spend', 'Actual spend', 'الإنفاق الفعلي', 'money', { section: S('Actual KPIs', 'المؤشرات الفعلية') }), f('a_leads', 'Actual leads', 'ليدز فعلية', 'number', { section: S('Actual KPIs', 'المؤشرات الفعلية'), min: 0 }),
      f('a_revenue', 'Actual revenue', 'إيراد فعلي', 'money', { section: S('Actual KPIs', 'المؤشرات الفعلية') }),
      f('notes', 'Strategic notes', 'ملاحظات استراتيجية', 'textarea', { wide: true, section: S('Notes', 'ملاحظات') }),
    ],
    columns: ['name', 'platform', 'status', 'budget', 'startDate', 'endDate'], filters: ['status', 'platform', 'funnel'], searchKeys: ['name', 'offer'],
  },
  tests: {
    name: 'tests', singular: S('Creative test', 'اختبار'), plural: S('Creative tests', 'اختبارات الكرييتيف'), titleKey: 'name', scoped: true,
    fields: [
      f('name', 'Test name', 'اسم الاختبار', 'text', { required: true, section: S('Design', 'التصميم') }), f('testId', 'Test ID', 'كود الاختبار', 'text', { section: S('Design', 'التصميم'), placeholder: b('Auto-generated', 'يتولد تلقائيًا') }),
      f('hypothesis', 'Marketing hypothesis', 'الفرضية التسويقية', 'textarea', { wide: true, required: true, section: S('Design', 'التصميم') }), f('variable', 'Tested variable', 'المتغير المختبر', 'select', { options: 'variable', section: S('Design', 'التصميم') }),
      f('controlId', 'Control creative', 'الكرييتيف الأساسي (Control)', 'ref', { ref: 'concepts', section: S('Design', 'التصميم') }), f('variantId', 'Variant creative', 'الكرييتيف البديل (Variant)', 'ref', { ref: 'concepts', section: S('Design', 'التصميم') }),
      f('audienceId', 'Audience', 'الجمهور', 'ref', { ref: 'audiences', section: S('Design', 'التصميم') }), f('campaignId', 'Campaign', 'الحملة', 'ref', { ref: 'campaigns', section: S('Design', 'التصميم') }),
      f('startDate', 'Start', 'البداية', 'date', { section: S('Design', 'التصميم') }), f('endDate', 'End', 'النهاية', 'date', { section: S('Design', 'التصميم') }),
      f('budget', 'Test budget', 'ميزانية الاختبار', 'money', { section: S('Design', 'التصميم') }), f('status', 'Status', 'الحالة', 'select', { options: 'testStatus', section: S('Design', 'التصميم') }),
      ...metricFields('c', S('Control metrics (leave blank if unavailable)', 'أرقام الـ Control (اتركها فاضية لو غير متاحة)')),
      ...metricFields('v', S('Variant metrics (leave blank if unavailable)', 'أرقام الـ Variant (اتركها فاضية لو غير متاحة)')),
      f('confidence', 'Confidence level', 'مستوى الثقة', 'select', { options: 'confidence', section: S('Decision', 'القرار') }), f('decision', 'Decision', 'القرار', 'select', { options: 'decision', section: S('Decision', 'القرار') }),
      f('nextAction', 'Next action', 'الخطوة التالية', 'textarea', { wide: true, section: S('Decision', 'القرار') }),
    ],
    columns: ['testId', 'name', 'variable', 'status', 'confidence', 'decision'], filters: ['status', 'decision', 'variable', 'confidence'], searchKeys: ['name', 'hypothesis', 'testId'],
  },
  learnings: {
    name: 'learnings', singular: S('Learning', 'درس'), plural: S('Learnings', 'الدروس'), titleKey: 'learning', scoped: true,
    fields: [
      f('date', 'Date', 'التاريخ', 'date', { required: true }), f('kind', 'Type', 'النوع', 'select', { options: 'learningKind', required: true }),
      f('hypothesis', 'Original hypothesis', 'الفرضية الأصلية', 'textarea', { wide: true }), f('testId', 'Related test', 'الاختبار المرتبط', 'ref', { ref: 'tests' }),
      f('observed', 'Observed result', 'النتيجة الملاحظة', 'textarea', { wide: true }), f('evidence', 'Evidence', 'الدليل', 'textarea'), f('interpretation', 'Interpretation', 'التفسير', 'textarea'),
      f('confidence', 'Confidence', 'الثقة', 'select', { options: 'confidence' }), f('learning', 'Strategic learning', 'الدرس الاستراتيجي', 'textarea', { wide: true, required: true }),
      f('decision', 'Decision', 'القرار', 'select', { options: 'decision' }), f('nextAction', 'Recommended next action', 'الخطوة المقترحة', 'textarea', { wide: true }),
      f('ownerId', 'Responsible', 'المسؤول', 'ref', { ref: 'team' }), f('reviewDate', 'Review date', 'موعد المراجعة', 'date'),
    ],
    columns: ['date', 'kind', 'learning', 'confidence', 'decision'], filters: ['kind', 'confidence', 'decision'], searchKeys: ['learning', 'hypothesis', 'observed'],
  },
  events: {
    name: 'events', singular: S('Marketing event', 'مناسبة تسويقية'), plural: S('Marketing events', 'المناسبات التسويقية'), titleKey: 'title', scoped: true,
    fields: [
      f('title', 'Title', 'العنوان', 'text', { required: true }), f('type', 'Type', 'النوع', 'select', { options: 'eventType', required: true }),
      f('date', 'Start date', 'تاريخ البداية', 'date', { required: true }), f('endDate', 'End date', 'تاريخ النهاية', 'date'), f('notes', 'Notes', 'ملاحظات', 'textarea', { wide: true }),
    ],
    columns: ['title', 'type', 'date', 'endDate'], filters: ['type'], searchKeys: ['title'],
  },
  assets: {
    name: 'assets', singular: S('Asset', 'أصل'), plural: S('Assets', 'الأصول'), titleKey: 'name', scoped: true,
    fields: [
      f('name', 'Name', 'الاسم', 'text', { required: true }), f('type', 'Type', 'النوع', 'select', { options: 'assetType', required: true }), f('url', 'URL / reference', 'الرابط / المرجع', 'url'),
      f('tags', 'Tags', 'وسوم', 'list'), f('linkedConceptId', 'Linked concept', 'فكرة مرتبطة', 'ref', { ref: 'concepts' }), f('notes', 'Notes', 'ملاحظات', 'textarea', { wide: true }),
    ],
    columns: ['name', 'type', 'url', 'tags'], filters: ['type'], searchKeys: ['name', 'notes'],
  },
  businessProfiles: {
    name: 'businessProfiles', singular: S('Business profile', 'بروفايل البيزنس'), plural: S('Business profiles', 'بروفايلات البيزنس'), titleKey: 'overview', scoped: true,
    fields: [
      f('overview', 'Business overview', 'نظرة عامة على البيزنس', 'textarea', { section: S('Overview', 'نظرة عامة'), wide: true }), f('model', 'Business model', 'نموذج العمل', 'textarea', { section: S('Overview', 'نظرة عامة') }), f('targetMarkets', 'Target markets', 'الأسواق المستهدفة', 'textarea', { section: S('Overview', 'نظرة عامة') }),
      f('offerModel', 'What does the business offer?', 'ماذا يقدم البيزنس؟', 'select', { options: 'offerType', section: S('Offer', 'العرض') }),
      f('offerOverview', 'General overview of products & services', 'نبذة عامة عن المنتجات والخدمات', 'textarea', { section: S('Offer', 'العرض'), wide: true, placeholder: b('List the main product and service categories the business offers and the nature of the offers available to customers.', 'اذكر أهم فئات المنتجات والخدمات التي يقدمها البيزنس وطبيعة العروض المتاحة للعملاء.'), help: b('Example: Ready-made corners, living rooms and bedrooms, plus made-to-order furniture.', 'مثال: تصنيع وبيع الركنات والانتريهات وغرف النوم الجاهزة، بالإضافة إلى خدمة تصنيع الأثاث حسب الطلب.') }),
      f('currency', 'Pricing currency', 'العملة المستخدمة في التسعير', 'select', { options: 'currency', section: S('Offer', 'العرض') }),
      f('minPrice', 'Lowest product / service price', 'أقل سعر منتج أو خدمة', 'number', { min: 0, section: S('Offer', 'العرض') }),
      f('maxPrice', 'Highest product / service price', 'أعلى سعر منتج أو خدمة', 'number', { min: 0, section: S('Offer', 'العرض') }),
      f('avgPrice', 'Average price of products & services', 'متوسط أسعار المنتجات والخدمات', 'number', { min: 0, section: S('Offer', 'العرض'), help: b('Enter it yourself or calculate it from comparable portfolio prices. It is not the average of min and max, and it is not the average order value (AOV).', 'اكتبه بنفسك أو احسبه من أسعار قابلة للمقارنة في المحفظة. مش متوسط الأقل والأعلى، ومش متوسط قيمة الطلب (AOV).') }),
      f('pricingNotes', 'Additional pricing notes', 'ملاحظات إضافية حول التسعير', 'textarea', { section: S('Offer', 'العرض'), wide: true, help: b('Custom quotations, subscriptions, price variations, installments, packages, seasonal pricing.', 'عروض أسعار مخصصة، اشتراكات، اختلاف الأسعار، تقسيط، باقات، تسعير موسمي.') }),
      f('products', 'Products & services (legacy text)', 'المنتجات والخدمات (نص قديم)', 'list', { section: S('Legacy', 'نص قديم') }), f('pricing', 'Pricing (legacy text)', 'التسعير (نص قديم)', 'textarea', { section: S('Legacy', 'نص قديم') }), f('revenueStreams', 'Revenue streams', 'مصادر الإيراد', 'list', { section: S('Offer', 'العرض') }),
      f('objectives', 'Business objectives', 'أهداف البيزنس', 'list', { section: S('Objectives & economics', 'الأهداف والاقتصاديات') }), f('unitEconomics', 'Unit economics', 'اقتصاديات الوحدة', 'textarea', { section: S('Objectives & economics', 'الأهداف والاقتصاديات') }), f('margins', 'Profit margins', 'هوامش الربح', 'textarea', { section: S('Objectives & economics', 'الأهداف والاقتصاديات') }),
      f('usp', 'USP', 'USP', 'textarea', { section: S('Brand', 'البراند') }), f('uvp', 'UVP', 'UVP', 'textarea', { section: S('Brand', 'البراند') }), f('positioning', 'Brand positioning', 'تموضع البراند', 'textarea', { section: S('Brand', 'البراند') }),
      f('personality', 'Brand personality', 'شخصية البراند', 'list', { section: S('Brand', 'البراند') }), f('tone', 'Tone of voice', 'نبرة الصوت', 'textarea', { section: S('Brand', 'البراند') }), f('guidelines', 'Brand guidelines', 'إرشادات البراند', 'textarea', { section: S('Brand', 'البراند'), wide: true }),
      f('sw_s', 'Strengths', 'نقاط القوة', 'list', { section: S('SWOT', 'SWOT') }), f('sw_w', 'Weaknesses', 'نقاط الضعف', 'list', { section: S('SWOT', 'SWOT') }), f('sw_o', 'Opportunities', 'الفرص', 'list', { section: S('SWOT', 'SWOT') }), f('sw_t', 'Threats', 'التهديدات', 'list', { section: S('SWOT', 'SWOT') }),
      f('previousPerformance', 'Previous marketing performance', 'الأداء التسويقي السابق', 'textarea', { section: S('Market context', 'سياق السوق'), wide: true }), f('customerJourney', 'Customer journey', 'رحلة العميل', 'list', { section: S('Market context', 'سياق السوق') }),
      f('challenges', 'Business challenges', 'تحديات البيزنس', 'list', { section: S('Market context', 'سياق السوق') }), f('opportunities', 'Marketing opportunities', 'الفرص التسويقية', 'list', { section: S('Market context', 'سياق السوق') }),
      f('notes', 'Notes (supports **bold** and - bullets)', 'ملاحظات (تدعم **غامق** و - نقاط)', 'textarea', { section: S('Notes & documents', 'ملاحظات ومستندات'), wide: true }), f('links', 'Links & documents (Title|URL per line)', 'روابط ومستندات (العنوان|الرابط في كل سطر)', 'list', { section: S('Notes & documents', 'ملاحظات ومستندات') }),
    ],
    columns: ['overview'], filters: [], searchKeys: ['overview'],
  },
  socialPlans: {
    name: 'socialPlans', singular: S('Platform strategy', 'استراتيجية منصة'), plural: S('Platform strategies', 'استراتيجيات المنصات'), titleKey: 'platform', scoped: true,
    fields: [
      f('platform', 'Platform', 'المنصة', 'select', { options: 'platform', required: true }), f('role', 'Strategic role of the platform', 'الدور الاستراتيجي للمنصة', 'textarea', { wide: true }),
      f('objective', 'Platform objective', 'هدف المنصة', 'textarea'), f('frequency', 'Posts per week', 'بوستات في الأسبوع', 'number', { min: 0, max: 50 }),
      f('journey', 'Customer-journey stages', 'مراحل رحلة العميل', 'multi', { options: 'journey' }), f('awarenessLevels', 'Awareness levels', 'مستويات الوعي', 'multi', { options: 'awareness' }),
      f('pillarIds', 'Content pillars', 'محاور المحتوى', 'refMulti', { ref: 'pillars' }), f('kpis', 'Social KPIs', 'مؤشرات السوشيال', 'list'),
      f('community', 'Community management strategy', 'استراتيجية إدارة المجتمع', 'textarea', { wide: true }), f('organic', 'Organic growth strategy', 'استراتيجية النمو العضوي', 'textarea', { wide: true }), f('distribution', 'Distribution strategy', 'استراتيجية التوزيع', 'textarea', { wide: true }),
    ],
    columns: ['platform', 'frequency', 'objective'], filters: [], searchKeys: ['role'],
  },
};

Object.assign(ENTITIES, OFFER_ENTITIES);
for (const c of OFFER_LINKABLE) {
  const e = ENTITIES[c]!; e.fields.push(...offerScopeFields());
  if (['content', 'campaigns', 'tests', 'learnings', 'concepts'].includes(c)) e.columns = [...e.columns, 'offerIds'];
}

export const getEntity = (n: CollectionName) => ENTITIES[n]!;
