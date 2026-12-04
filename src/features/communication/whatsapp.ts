/** Manual WhatsApp (Click-to-Chat). Opening the link never means a message was sent or delivered. */
export interface PhoneResult { ok: boolean; digits: string; e164: string; error?: 'empty' | 'tooShort' | 'tooLong' | 'invalid' }
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'; const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const westernDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
/** Dial prefixes we strip a leading trunk zero for. A number typed with `+` or `00` is taken as already international. */
export const COUNTRY_CODES: { code: string; en: string; ar: string }[] = [
  { code: '20', en: 'Egypt', ar: 'مصر' }, { code: '966', en: 'Saudi Arabia', ar: 'السعودية' }, { code: '971', en: 'UAE', ar: 'الإمارات' }, { code: '965', en: 'Kuwait', ar: 'الكويت' }, { code: '974', en: 'Qatar', ar: 'قطر' }, { code: '973', en: 'Bahrain', ar: 'البحرين' }, { code: '968', en: 'Oman', ar: 'عُمان' },
  { code: '962', en: 'Jordan', ar: 'الأردن' }, { code: '961', en: 'Lebanon', ar: 'لبنان' }, { code: '212', en: 'Morocco', ar: 'المغرب' }, { code: '216', en: 'Tunisia', ar: 'تونس' }, { code: '213', en: 'Algeria', ar: 'الجزائر' }, { code: '249', en: 'Sudan', ar: 'السودان' }, { code: '964', en: 'Iraq', ar: 'العراق' }, { code: '44', en: 'United Kingdom', ar: 'بريطانيا' }, { code: '1', en: 'USA / Canada', ar: 'أمريكا / كندا' },
];
/** Normalises to digits-only international format (E.164 without `+`). `defaultCode` applies only when the number is not already international. Never guesses a country. */
export function normalizePhone(input: string | undefined | null, defaultCode?: string): PhoneResult {
  const raw = westernDigits((input ?? '').trim()); if (!raw) return { ok: false, digits: '', e164: '', error: 'empty' };
  const hasPlus = raw.startsWith('+'); let d = raw.replace(/\D/g, ''); const intl = hasPlus || d.startsWith('00');
  if (d.startsWith('00')) d = d.slice(2);
  if (!intl) { if (!defaultCode) return { ok: false, digits: d, e164: '', error: 'invalid' }; d = defaultCode.replace(/\D/g, '') + d.replace(/^0+/, ''); }
  if (d.length < 8) return { ok: false, digits: d, e164: '', error: 'tooShort' }; if (d.length > 15) return { ok: false, digits: d, e164: '', error: 'tooLong' };
  if (d.startsWith('0')) return { ok: false, digits: d, e164: '', error: 'invalid' };
  return { ok: true, digits: d, e164: `+${d}` };
}
export const PHONE_ERROR: Record<NonNullable<PhoneResult['error']>, { en: string; ar: string }> = {
  empty: { en: 'No phone number', ar: 'مفيش رقم' }, tooShort: { en: 'Number is too short', ar: 'الرقم قصير' }, tooLong: { en: 'Number is too long', ar: 'الرقم طويل' }, invalid: { en: 'Add the country code (e.g. +20…)', ar: 'أضف كود الدولة (مثال: +20…)' },
};
/** https://wa.me/<digits>?text=<encoded>. Arabic text is percent-encoded as UTF-8. Returns null when the number is not usable. */
export function whatsappLink(phone: string | undefined | null, message?: string, defaultCode?: string): string | null {
  const p = normalizePhone(phone, defaultCode); if (!p.ok) return null;
  return `https://wa.me/${p.digits}${message && message.trim() ? `?text=${encodeURIComponent(message)}` : ''}`;
}
// ---- message templates ----
export const WA_VARIABLES = ['client_name', 'business_name', 'account_manager', 'content_title', 'content_version', 'publishing_date', 'approval_deadline', 'client_portal_url', 'content_review_url', 'report_url', 'contract_url', 'payment_due_date', 'contract_expiration_date'] as const;
export type WaVariable = (typeof WA_VARIABLES)[number];
export const WA_EVENTS = [
  // onboarding
  { key: 'portalInvitation', group: 'onboarding', en: 'Client Portal invitation', ar: 'دعوة مساحة العميل', req: ['client_name', 'business_name', 'client_portal_url'] },
  { key: 'briefQuestionnaire', group: 'onboarding', en: 'Business Brief questionnaire', ar: 'استبيان بريف البيزنس', req: ['client_name', 'business_name'] },
  { key: 'missingInfo', group: 'onboarding', en: 'Missing business information', ar: 'معلومات ناقصة عن البيزنس', req: ['client_name', 'business_name'] },
  { key: 'contractReady', group: 'onboarding', en: 'Contract ready for review', ar: 'العقد جاهز للمراجعة', req: ['client_name', 'contract_url'] },
  { key: 'onboardingComplete', group: 'onboarding', en: 'Onboarding completed', ar: 'اكتمال التجهيز', req: ['client_name', 'business_name'] },
  // content approval
  { key: 'approvalRequest', group: 'approval', en: 'New content awaiting approval', ar: 'محتوى جديد بانتظار الموافقة', req: ['client_name', 'business_name', 'content_title', 'content_review_url'] },
  { key: 'resubmitted', group: 'approval', en: 'Content resubmitted after revisions', ar: 'تمت إعادة إرسال المحتوى بعد التعديل', req: ['client_name', 'content_review_url'] },
  { key: 'approvalReminder', group: 'approval', en: 'Pending approval reminder', ar: 'تذكير بموافقة معلّقة', req: ['client_name', 'content_review_url'] },
  { key: 'publishDeadline', group: 'approval', en: 'Upcoming publishing deadline', ar: 'اقتراب موعد النشر', req: ['client_name', 'content_title', 'publishing_date'] },
  { key: 'weeklyPlan', group: 'approval', en: 'Weekly content plan ready', ar: 'خطة المحتوى الأسبوعية جاهزة', req: ['client_name', 'content_review_url'] },
  { key: 'monthlyPlan', group: 'approval', en: 'Monthly content plan ready', ar: 'خطة المحتوى الشهرية جاهزة', req: ['client_name', 'content_review_url'] },
  // marketing
  { key: 'newPlan', group: 'marketing', en: 'New marketing plan', ar: 'خطة تسويقية جديدة', req: ['client_name', 'client_portal_url'] },
  { key: 'monthlyReport', group: 'marketing', en: 'New monthly performance report', ar: 'تقرير الأداء الشهري', req: ['client_name', 'business_name', 'report_url'] },
  { key: 'sharedDocument', group: 'marketing', en: 'Shared document', ar: 'مستند مشترك', req: ['client_name', 'client_portal_url'] },
  { key: 'campaignUpdate', group: 'marketing', en: 'Important campaign update', ar: 'تحديث مهم عن الحملة', req: ['client_name', 'business_name'] },
  { key: 'meeting', group: 'marketing', en: 'Upcoming meeting', ar: 'اجتماع قادم', req: ['client_name'] },
  { key: 'milestone', group: 'marketing', en: 'Service delivery milestone', ar: 'مرحلة تسليم خدمة', req: ['client_name', 'business_name'] },
  // contracts & finance
  { key: 'paymentDue', group: 'finance', en: 'Upcoming payment due date', ar: 'اقتراب موعد دفعة', req: ['client_name', 'payment_due_date'] },
  { key: 'contractExpiry', group: 'finance', en: 'Contract expiration reminder', ar: 'تذكير بانتهاء العقد', req: ['client_name', 'contract_expiration_date'] },
  { key: 'contractRenewal', group: 'finance', en: 'Contract renewal reminder', ar: 'تذكير بتجديد العقد', req: ['client_name', 'contract_expiration_date'] },
  // internal
  { key: 'internalApproved', group: 'internal', en: 'Client approved content', ar: 'العميل وافق على المحتوى', req: ['content_title'] },
  { key: 'internalChanges', group: 'internal', en: 'Client requested changes', ar: 'العميل طلب تعديل', req: ['content_title'] },
  { key: 'internalFeedback', group: 'internal', en: 'Client submitted feedback', ar: 'العميل أرسل ملاحظات', req: ['content_title'] },
  { key: 'internalDeadline', group: 'internal', en: 'Approval deadline approaching', ar: 'اقتراب موعد الموافقة', req: ['content_title', 'publishing_date'] },
  { key: 'internalBlocked', group: 'internal', en: 'Publishing blocked by missing approval', ar: 'النشر متوقف لغياب الموافقة', req: ['content_title'] },
] as const;
export type WaEventKey = (typeof WA_EVENTS)[number]['key'];
export const WA_GROUPS: Record<string, { en: string; ar: string }> = { onboarding: { en: 'Client onboarding', ar: 'تجهيز العميل' }, approval: { en: 'Content approval', ar: 'موافقة المحتوى' }, marketing: { en: 'Marketing management', ar: 'إدارة التسويق' }, finance: { en: 'Contracts & finance', ar: 'العقود والمالية' }, internal: { en: 'Internal team', ar: 'الفريق الداخلي' } };
export interface WaTemplate { id: string; name: string; lang: 'ar' | 'en'; event: WaEventKey; body: string; archived?: boolean; builtin?: boolean; /** Meta-approved template name, needed for automated sends outside the 24h window */ metaTemplateName?: string; metaStatus?: 'notSubmitted' | 'pending' | 'approved' | 'rejected' }
const T = (id: string, event: WaEventKey, lang: 'ar' | 'en', name: string, body: string): WaTemplate => ({ id, event, lang, name, body, builtin: true, metaStatus: 'notSubmitted' });
export const DEFAULT_WA_TEMPLATES: WaTemplate[] = [
  T('wa_invite_ar', 'portalInvitation', 'ar', 'دعوة مساحة العميل', 'مرحبًا {{client_name}}،\nتم تجهيز مساحة العمل الخاصة بـ {{business_name}}.\nيمكنك من خلالها متابعة الخطة التسويقية والمحتوى والتقارير ونسب تنفيذ الخدمات المتفق عليها.\nرابط مساحة العمل:\n{{client_portal_url}}'),
  T('wa_approval_ar', 'approvalRequest', 'ar', 'طلب موافقة على محتوى', 'مرحبًا {{client_name}}،\nتم تجهيز محتوى جديد ضمن الخطة التسويقية الخاصة بـ {{business_name}}.\nعنوان المحتوى: {{content_title}}\nموعد النشر المقترح: {{publishing_date}}\nيمكنك مراجعة المحتوى والموافقة عليه أو إرسال التعديلات المطلوبة من خلال الرابط التالي:\n{{content_review_url}}'),
  T('wa_revised_ar', 'resubmitted', 'ar', 'محتوى بعد التعديل', 'مرحبًا {{client_name}}،\nتم تنفيذ التعديلات المطلوبة على المحتوى، والنسخة الجديدة جاهزة للمراجعة والاعتماد.\n{{content_review_url}}'),
  T('wa_reminder_ar', 'approvalReminder', 'ar', 'تذكير بالموافقة', 'مرحبًا {{client_name}}،\nنذكّرك بوجود محتوى بانتظار موافقتك، حتى نتمكن من الالتزام بمواعيد النشر المحددة ضمن الخطة.\n{{content_review_url}}'),
  T('wa_report_ar', 'monthlyReport', 'ar', 'التقرير الشهري', 'مرحبًا {{client_name}}،\nتم تجهيز تقرير الأداء التسويقي الخاص بـ {{business_name}}.\nيمكنك الاطلاع على النتائج والتحليلات والتوصيات من خلال الرابط التالي:\n{{report_url}}'),
  T('wa_contract_ar', 'contractReady', 'ar', 'العقد جاهز للمراجعة', 'مرحبًا {{client_name}}،\nالعقد الخاص بـ {{business_name}} جاهز للمراجعة. يمكنك الاطلاع عليه من هنا:\n{{contract_url}}'),
  T('wa_expiry_ar', 'contractExpiry', 'ar', 'قرب انتهاء العقد', 'مرحبًا {{client_name}}،\nنذكّرك بأن العقد ينتهي بتاريخ {{contract_expiration_date}}. يسعدنا مناقشة التجديد معك.'),
  T('wa_payment_ar', 'paymentDue', 'ar', 'موعد دفعة', 'مرحبًا {{client_name}}،\nنذكّرك بموعد الدفعة القادمة بتاريخ {{payment_due_date}}.'),
  T('wa_invite_en', 'portalInvitation', 'en', 'Client Portal invitation', 'Hello {{client_name}},\nYour workspace for {{business_name}} is ready. You can follow the marketing plan, content, reports and delivery progress there.\nWorkspace link:\n{{client_portal_url}}'),
  T('wa_approval_en', 'approvalRequest', 'en', 'Content approval request', 'Hello {{client_name}},\nNew content is ready for {{business_name}}.\nTitle: {{content_title}}\nSuggested publishing date: {{publishing_date}}\nPlease review it and approve it or request changes here:\n{{content_review_url}}'),
  T('wa_revised_en', 'resubmitted', 'en', 'Revised content', 'Hello {{client_name}},\nThe requested changes were made and the new version is ready for your review.\n{{content_review_url}}'),
  T('wa_reminder_en', 'approvalReminder', 'en', 'Approval reminder', 'Hello {{client_name}},\nA reminder that content is waiting for your approval so we can keep to the planned publishing dates.\n{{content_review_url}}'),
  T('wa_report_en', 'monthlyReport', 'en', 'Monthly report', 'Hello {{client_name}},\nThe marketing performance report for {{business_name}} is ready:\n{{report_url}}'),
];
export type Vars = Partial<Record<WaVariable, string | undefined | null>>;
const RE = /\{\{\s*([a-z_]+)\s*\}\}/g;
export const templateVariables = (body: string): string[] => [...new Set([...body.matchAll(RE)].map((m) => m[1]))];
export interface RenderResult { text: string; missing: string[]; unknown: string[] }
/** Replaces {{variables}}. Missing values are NOT invented: they stay as {{name}} and are reported so sending can be blocked. */
export function renderTemplate(body: string, vars: Vars, required: readonly string[] = []): RenderResult {
  const used = templateVariables(body); const unknown = used.filter((v) => !(WA_VARIABLES as readonly string[]).includes(v));
  const need = [...new Set([...required.filter((r) => used.includes(r)), ...used.filter((u) => !unknown.includes(u))])];
  const missing = need.filter((k) => !((vars as Record<string, string | null | undefined>)[k] ?? '').toString().trim());
  const text = body.replace(RE, (m, k) => { const v = ((vars as Record<string, string | null | undefined>)[k] ?? '').toString().trim(); return v ? v : m; });
  return { text, missing, unknown };
}
/** Required variables for a template: those the event needs (when used) + anything the body uses. */
export const eventRequired = (event: WaEventKey): readonly string[] => WA_EVENTS.find((e) => e.key === event)?.req ?? [];
export const validateTemplate = (t: Pick<WaTemplate, 'body' | 'event'>): string[] => { const used = templateVariables(t.body); const errs: string[] = []; for (const u of used) if (!(WA_VARIABLES as readonly string[]).includes(u)) errs.push(`unknown:${u}`); for (const r of eventRequired(t.event)) if (!used.includes(r) && ['client_portal_url', 'content_review_url', 'report_url', 'contract_url'].includes(r)) errs.push(`missing:${r}`); if (!t.body.trim()) errs.push('empty'); return errs; };
