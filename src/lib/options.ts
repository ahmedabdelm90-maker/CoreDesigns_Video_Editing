import type { Bi } from '@/types';
import { b } from './utils';

export interface Opt { value: string; label: Bi; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand' }
const o = (value: string, en: string, ar: string, tone?: Opt['tone']): Opt => ({ value, label: b(en, ar), tone });

export const OPTIONS: Record<string, Opt[]> = {
  clientStatus: [o('active', 'Active', 'نشط', 'success'), o('onboarding', 'Onboarding', 'قيد الإعداد', 'info'), o('paused', 'Paused', 'متوقف', 'warning'), o('archived', 'Archived', 'مؤرشف', 'neutral')],
  role: [
    o('admin', 'Admin', 'أدمن'), o('director', 'Marketing Director', 'مدير التسويق'), o('accountManager', 'Account Manager', 'مدير حساب'),
    o('socialStrategist', 'Social Media Strategist', 'استراتيجي سوشيال ميديا'), o('creativeStrategist', 'Creative Strategist', 'استراتيجي إبداعي'),
    o('contentCreator', 'Content Creator', 'صانع محتوى'), o('designer', 'Graphic Designer', 'مصمم جرافيك'), o('videoEditor', 'Video Editor', 'مونتير'),
    o('mediaBuyer', 'Media Buyer', 'ميديا باير'), o('sales', 'Sales & Moderation', 'مبيعات وموديريشن'), o('client', 'Client', 'العميل'),
  ],
  funnel: [o('awareness', 'Awareness (TOFU)', 'وعي (TOFU)', 'info'), o('consideration', 'Consideration (MOFU)', 'اعتبار (MOFU)', 'warning'), o('conversion', 'Conversion (BOFU)', 'تحويل (BOFU)', 'success'), o('retention', 'Retention', 'احتفاظ', 'brand')],
  awareness: [o('unaware', 'Unaware', 'مش واعي'), o('problem', 'Problem aware', 'واعي بالمشكلة'), o('solution', 'Solution aware', 'واعي بالحل'), o('product', 'Product aware', 'واعي بالمنتج'), o('most', 'Most aware', 'جاهز للشراء')],
  priority: [o('high', 'High', 'عالية', 'danger'), o('medium', 'Medium', 'متوسطة', 'warning'), o('low', 'Low', 'منخفضة', 'neutral')],
  confidence: [o('low', 'Low', 'منخفضة', 'danger'), o('medium', 'Medium', 'متوسطة', 'warning'), o('high', 'High', 'عالية', 'success')],
  platform: [o('facebook', 'Facebook', 'فيسبوك'), o('instagram', 'Instagram', 'إنستجرام'), o('tiktok', 'TikTok', 'تيك توك'), o('linkedin', 'LinkedIn', 'لينكدإن'), o('youtube', 'YouTube', 'يوتيوب'), o('snapchat', 'Snapchat', 'سناب شات'), o('other', 'Other', 'أخرى')],
  stage: [
    o('backlog', 'Idea Backlog', 'مخزن الأفكار'), o('selected', 'Selected for Production', 'مختار للإنتاج', 'info'), o('copywriting', 'Copywriting', 'كتابة المحتوى', 'info'),
    o('production', 'Design / Video Production', 'تصميم / مونتاج', 'brand'), o('internalReview', 'Internal Review', 'مراجعة داخلية', 'warning'), o('clientApproval', 'Client Approval', 'موافقة العميل', 'warning'),
    o('revision', 'Revision Required', 'مطلوب تعديل', 'danger'), o('approved', 'Approved', 'تمت الموافقة', 'success'), o('scheduled', 'Scheduled', 'مجدول', 'success'),
    o('published', 'Published', 'منشور', 'success'), o('analysis', 'Performance Analysis', 'تحليل الأداء', 'brand'),
  ],
  distribution: [o('organic', 'Organic', 'عضوي'), o('paid', 'Paid', 'مدفوع'), o('both', 'Organic + Paid', 'عضوي + مدفوع')],
  objective: [o('awareness', 'Awareness', 'وعي'), o('engagement', 'Engagement', 'تفاعل'), o('traffic', 'Traffic', 'زيارات'), o('leads', 'Lead generation', 'عملاء محتملين'), o('sales', 'Sales', 'مبيعات'), o('retention', 'Retention', 'احتفاظ'), o('trials', 'Trial sign-ups', 'تسجيل تجربة')],
  format: [
    o('talkingHead', 'Talking Head', 'Talking Head'), o('ugc', 'UGC', 'UGC'), o('igc', 'IGC', 'IGC'), o('motion', 'Motion Graphics', 'موشن جرافيك'), o('screen', 'Screen Recording', 'تسجيل شاشة'),
    o('demo', 'Product Demonstration', 'عرض المنتج'), o('testimonial', 'Testimonial', 'شهادة عميل'), o('carousel', 'Carousel', 'كاروسيل'), o('static', 'Static Design', 'تصميم ثابت'),
    o('educational', 'Educational Video', 'فيديو تعليمي'), o('caseStudy', 'Case Study', 'دراسة حالة'), o('comparison', 'Comparison Video', 'فيديو مقارنة'),
  ],
  angleCategory: [
    o('pain', 'Pain Point', 'نقطة ألم'), o('problemSolution', 'Problem–Solution', 'مشكلة–حل'), o('desire', 'Desire', 'رغبة'), o('benefit', 'Benefit', 'فائدة'), o('transformation', 'Transformation', 'تحول'),
    o('timeSaving', 'Time Saving', 'توفير وقت'), o('costSaving', 'Cost Saving', 'توفير تكلفة'), o('riskReduction', 'Risk Reduction', 'تقليل المخاطرة'), o('socialProof', 'Social Proof', 'إثبات اجتماعي'),
    o('authority', 'Authority', 'سلطة وخبرة'), o('objection', 'Objection Handling', 'معالجة اعتراض'), o('comparison', 'Comparison', 'مقارنة'), o('educational', 'Educational', 'تعليمي'),
    o('emotional', 'Emotional', 'عاطفي'), o('offer', 'Offer', 'عرض'), o('urgency', 'Urgency', 'استعجال'),
  ],
  conceptStatus: [o('idea', 'Idea', 'فكرة'), o('approved', 'Approved', 'معتمد', 'info'), o('inProduction', 'In production', 'قيد الإنتاج', 'warning'), o('live', 'Live / Testing', 'شغّال / قيد الاختبار', 'success'), o('retired', 'Retired', 'متوقف', 'neutral')],
  campaignStatus: [o('draft', 'Draft', 'مسودة'), o('planned', 'Planned', 'مخطط', 'info'), o('live', 'Live', 'شغّالة', 'success'), o('paused', 'Paused', 'متوقفة', 'warning'), o('completed', 'Completed', 'منتهية', 'brand')],
  decision: [o('scale', 'Scale', 'توسّع', 'success'), o('iterate', 'Iterate', 'طوّر', 'info'), o('retest', 'Retest', 'أعد الاختبار', 'warning'), o('pause', 'Pause', 'إيقاف مؤقت', 'warning'), o('stop', 'Stop', 'إيقاف نهائي', 'danger'), o('insufficient', 'Insufficient Data', 'بيانات غير كافية', 'neutral')],
  testStatus: [o('planned', 'Planned', 'مخطط'), o('running', 'Running', 'شغّال', 'info'), o('completed', 'Completed', 'مكتمل', 'success')],
  variable: [o('hook', 'Hook', 'الهوك'), o('angle', 'Angle', 'الزاوية'), o('format', 'Format', 'الفورمات'), o('audience', 'Audience', 'الجمهور'), o('offer', 'Offer', 'العرض'), o('cta', 'CTA', 'الـ CTA'), o('visual', 'Visual', 'الصورة / الفيديو')],
  planLevel: [o('annual', 'Annual', 'سنوية'), o('quarterly', 'Quarterly', 'ربع سنوية'), o('monthly', 'Monthly', 'شهرية')],
  planStatus: [o('draft', 'Draft', 'مسودة'), o('active', 'Active', 'نشطة', 'success'), o('reviewed', 'Reviewed', 'تمت المراجعة', 'brand')],
  insightType: [o('pain', 'Pain point', 'نقطة ألم'), o('objection', 'Objection', 'اعتراض'), o('desire', 'Desire', 'رغبة'), o('trigger', 'Buying trigger', 'محفز شراء'), o('behavior', 'Behavior', 'سلوك')],
  journeyStage: [o('awareness', 'Awareness', 'الوعي'), o('consideration', 'Consideration', 'الاعتبار'), o('decision', 'Decision', 'القرار'), o('purchase', 'Purchase', 'الشراء'), o('loyalty', 'Loyalty', 'الولاء')],
  learningKind: [o('winningAngle', 'Winning angle', 'زاوية رابحة', 'success'), o('winningHook', 'Winning hook', 'هوك رابح', 'success'), o('winningTopic', 'Winning topic', 'موضوع رابح', 'success'), o('failed', 'Failed hypothesis', 'فرضية فشلت', 'danger'), o('audience', 'Audience insight', 'إنسايت جمهور', 'info'), o('optimization', 'Optimization opportunity', 'فرصة تحسين', 'warning'), o('decision', 'Strategic decision', 'قرار استراتيجي', 'brand')],
  eventType: [o('seasonal', 'Seasonal', 'موسمي', 'warning'), o('custom', 'Custom event', 'مناسبة خاصة', 'info'), o('campaign', 'Campaign', 'حملة', 'brand')],
  assetType: [o('logo', 'Logo', 'لوجو'), o('image', 'Image', 'صورة'), o('video', 'Video', 'فيديو'), o('doc', 'Document', 'مستند'), o('link', 'Link', 'رابط'), o('font', 'Font / Guideline', 'خط / دليل')],
  threat: [o('high', 'High', 'عالٍ', 'danger'), o('medium', 'Medium', 'متوسط', 'warning'), o('low', 'Low', 'منخفض', 'neutral')],
  reportTemplate: [
    o('weekly', 'Weekly marketing report', 'تقرير تسويق أسبوعي'), o('monthly', 'Monthly marketing report', 'تقرير تسويق شهري'), o('quarterly', 'Quarterly strategy review', 'مراجعة استراتيجية ربع سنوية'),
    o('annual', 'Annual performance review', 'مراجعة الأداء السنوية'), o('social', 'Social media performance report', 'تقرير أداء السوشيال ميديا'), o('testing', 'Creative testing report', 'تقرير اختبار الكرييتيف'),
    o('campaign', 'Campaign performance report', 'تقرير أداء الحملات'), o('team', 'Team productivity report', 'تقرير إنتاجية الفريق'),
  ],
  journey: [o('awareness', 'Awareness', 'وعي'), o('consideration', 'Consideration', 'اعتبار'), o('decision', 'Decision', 'قرار')],
  mixKey: [o('educational', 'Educational', 'تعليمي'), o('promotional', 'Promotional', 'ترويجي'), o('socialProof', 'Social proof', 'إثبات اجتماعي'), o('behindScenes', 'Behind the scenes', 'كواليس'), o('entertainment', 'Entertainment', 'ترفيهي')],
  scoreKey: [o('relevance', 'Audience relevance', 'ارتباط بالجمهور'), o('insight', 'Strength of insight', 'قوة الإنسايت'), o('impact', 'Business impact', 'الأثر على البيزنس'), o('evidence', 'Evidence strength', 'قوة الدليل'), o('feasibility', 'Production feasibility', 'سهولة الإنتاج'), o('cost', 'Testing cost (lower is better)', 'تكلفة الاختبار (الأقل أفضل)')],
};

export const optLabel = (name: string, value: string | undefined, lang: 'en' | 'ar') => {
  const f = OPTIONS[name]?.find((x) => x.value === value);
  return f ? (typeof f.label === 'string' ? f.label : f.label[lang]) : value ?? '';
};
export const optTone = (name: string, value: string | undefined) => OPTIONS[name]?.find((x) => x.value === value)?.tone ?? 'neutral';
