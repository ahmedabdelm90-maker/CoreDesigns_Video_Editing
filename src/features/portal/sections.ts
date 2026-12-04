/** Client-portal visibility. Deny-by-default: a section is visible only when it is explicitly enabled for that client. */
export const SECTIONS = [
  { key: 'businessStrategy', en: 'Business Strategy', ar: 'استراتيجية البيزنس', nav: 'plan' },
  { key: 'products', en: 'Products and Services', ar: 'المنتجات والخدمات', nav: 'plan' },
  { key: 'audience', en: 'Audience Analysis & Persona Development', ar: 'تحليل الجمهور وتحديد البرسونا', nav: 'plan' },
  { key: 'competitors', en: 'Competitor Analysis', ar: 'تحليل المنافسين', nav: 'plan' },
  { key: 'annual', en: 'Annual Strategy', ar: 'الاستراتيجية السنوية', nav: 'plan' },
  { key: 'quarterly', en: 'Quarterly Strategy', ar: 'الاستراتيجية الربع سنوية', nav: 'plan' },
  { key: 'monthly', en: 'Monthly Strategy', ar: 'الاستراتيجية الشهرية', nav: 'plan' },
  { key: 'social', en: 'Social Media Strategy', ar: 'استراتيجية السوشيال ميديا', nav: 'plan' },
  { key: 'creative', en: 'Creative Strategy', ar: 'الاستراتيجية الإبداعية', nav: 'plan' },
  { key: 'calendar', en: 'Content Calendar', ar: 'تقويم المحتوى', nav: 'calendar' },
  { key: 'assets', en: 'Content Assets', ar: 'أصول المحتوى', nav: 'calendar' },
  { key: 'performance', en: 'Campaign Performance', ar: 'أداء الحملات', nav: 'reports' },
  { key: 'reports', en: 'Marketing Reports', ar: 'التقارير التسويقية', nav: 'reports' },
  { key: 'deliverables', en: 'Service Deliverables', ar: 'مخرجات الخدمات', nav: 'progress' },
  { key: 'contracts', en: 'Contracts', ar: 'العقود', nav: 'documents' },
  { key: 'financial', en: 'Financial Agreements', ar: 'الاتفاقات المالية', nav: 'documents' },
  { key: 'approvals', en: 'Content Approval', ar: 'الموافقة على المحتوى', nav: 'approvals' },
  { key: 'documents', en: 'Shared Documents', ar: 'المستندات المشتركة', nav: 'documents' },
] as const;
export type SectionKey = (typeof SECTIONS)[number]['key'];
export type PortalNav = 'overview' | 'plan' | 'calendar' | 'approvals' | 'progress' | 'reports' | 'documents' | 'notifications';
export const PORTAL_NAV: { key: PortalNav; en: string; ar: string }[] = [
  { key: 'overview', en: 'Overview', ar: 'نظرة عامة' }, { key: 'plan', en: 'Marketing Plan', ar: 'الخطة التسويقية' }, { key: 'calendar', en: 'Content Calendar', ar: 'تقويم المحتوى' }, { key: 'approvals', en: 'Content Approvals', ar: 'موافقات المحتوى' },
  { key: 'progress', en: 'Service Progress', ar: 'تقدم الخدمات' }, { key: 'reports', en: 'Performance Reports', ar: 'تقارير الأداء' }, { key: 'documents', en: 'Shared Documents', ar: 'المستندات المشتركة' }, { key: 'notifications', en: 'Notifications', ar: 'الإشعارات' },
];

/** Things that are never portal-visible, whatever the permissions say. Used to strip records before they reach the portal layer. */
export const ALWAYS_PRIVATE = ['internal notes', 'internal comments', 'salaries', 'operating costs', 'profit margins', 'other clients', 'confidential creative testing notes', 'internal task assignments', 'private strategic drafts', 'credentials', 'API keys'] as const;
/** Fields on a content item that a client may see. Everything else (internal comments, checklist, assignees, activity, brief unless shared) is dropped. */
export const CONTENT_CLIENT_FIELDS = ['id', 'contentId', 'clientId', 'title', 'platform', 'format', 'publishDate', 'objective', 'funnel', 'caption', 'hashtags', 'cta', 'hook', 'script', 'attachments', 'visualRefs', 'stage'] as const;

export interface PortalSettings { id?: string; clientId: string; enabled: boolean; sections: SectionKey[]; shareBrief: boolean; accountManagerId?: string; whatsappContactId?: string; showAccountManagerPhone: boolean; updatedAt?: string }
export const defaultPortalSettings = (clientId: string): PortalSettings => ({ clientId, enabled: false, sections: [], shareBrief: false, showAccountManagerPhone: false });

/** Explicit allow-list check. Unknown clients / disabled portals see nothing. */
export const canSee = (s: PortalSettings | undefined | null, key: SectionKey): boolean => !!s && s.enabled && s.sections.includes(key);
export const visibleSections = (s: PortalSettings | undefined | null): SectionKey[] => (s && s.enabled ? SECTIONS.map((x) => x.key).filter((k) => s.sections.includes(k)) : []);
/** Which top-level portal pages have anything to show. Overview and notifications are always present once the portal is on. */
export function visibleNav(s: PortalSettings | undefined | null): PortalNav[] {
  if (!s || !s.enabled) return [];
  const on = new Set(visibleSections(s).map((k) => SECTIONS.find((x) => x.key === k)!.nav as PortalNav));
  return PORTAL_NAV.map((n) => n.key).filter((k) => k === 'overview' || k === 'notifications' || on.has(k));
}
export const pickClientContent = <T extends Record<string, unknown>>(r: T, shareBrief: boolean): Partial<T> => { const out: Record<string, unknown> = {}; for (const k of CONTENT_CLIENT_FIELDS) if (k in r) out[k] = r[k]; if (shareBrief && 'brief' in r) out.brief = r.brief; return out as Partial<T>; };
