import type { ContractStatus } from '../contracts/types';
export type Stage = 'new' | 'briefPending' | 'briefDone' | 'servicesDefined' | 'agreementPending' | 'contractDrafted' | 'contractApproved' | 'contractSigned' | 'onboarding' | 'active' | 'paused' | 'completed' | 'archived';
export const STAGES: { value: Stage; en: string; ar: string }[] = [
  { value: 'new', en: 'New Client', ar: 'عميل جديد' }, { value: 'briefPending', en: 'Brief Pending', ar: 'في انتظار البريف' }, { value: 'briefDone', en: 'Brief Completed', ar: 'البريف مكتمل' }, { value: 'servicesDefined', en: 'Services Defined', ar: 'الخدمات محددة' },
  { value: 'agreementPending', en: 'Agreement Pending', ar: 'الاتفاق قيد الإعداد' }, { value: 'contractDrafted', en: 'Contract Drafted', ar: 'مسودة العقد جاهزة' }, { value: 'contractApproved', en: 'Contract Approved', ar: 'العقد معتمد' }, { value: 'contractSigned', en: 'Contract Signed', ar: 'العقد موقّع' },
  { value: 'onboarding', en: 'Onboarding', ar: 'قيد التجهيز' }, { value: 'active', en: 'Active', ar: 'نشط' }, { value: 'paused', en: 'Paused', ar: 'متوقف مؤقتًا' }, { value: 'completed', en: 'Completed', ar: 'مكتمل' }, { value: 'archived', en: 'Archived', ar: 'مؤرشف' },
];
export interface LifecycleInput { /** paused / completed / archived win over everything; `active` is the manual "mark as active" after onboarding */ manual?: Stage | null; briefStarted: boolean; briefCompleted: boolean; servicesCount: number; financialDefined: boolean; contractStatuses: ContractStatus[]; workspaceActivated: boolean }
/**
 * Lifecycle stage is derived from what actually exists (brief, services, agreement, contracts, activation).
 * Paused / Completed / Archived are manual decisions and always win. It is independent from the marketing execution status (clients.status).
 */
export function deriveStage(i: LifecycleInput): Stage {
  if (i.manual && ['paused', 'completed', 'archived'].includes(i.manual)) return i.manual;
  const has = (...s: ContractStatus[]) => i.contractStatuses.some((x) => s.includes(x));
  if (i.workspaceActivated) return i.manual === 'active' ? 'active' : 'onboarding';
  if (has('signed', 'active', 'expiring', 'renewed')) return 'contractSigned';
  if (has('approved', 'sent', 'awaiting')) return 'contractApproved';
  if (has('draft', 'review')) return 'contractDrafted';
  if (i.financialDefined) return 'agreementPending';
  if (i.servicesCount > 0) return 'servicesDefined';
  if (i.briefCompleted) return 'briefDone';
  if (i.briefStarted) return 'briefPending';
  return 'new';
}
export const stageLabel = (s: Stage, ar: boolean) => { const x = STAGES.find((y) => y.value === s)!; return ar ? x.ar : x.en; };

/** Activation requirements are configurable; a signed contract is NOT one of the defaults. */
export type ReqKey = 'clientInfo' | 'businessInfo' | 'services' | 'brief' | 'scope' | 'financial' | 'contractDrafted' | 'contractApproved' | 'contractSigned';
export const REQ_LABEL: Record<ReqKey, { en: string; ar: string }> = {
  clientInfo: { en: 'Client information', ar: 'بيانات العميل' }, businessInfo: { en: 'Business information', ar: 'بيانات البيزنس' }, services: { en: 'At least one service', ar: 'خدمة واحدة على الأقل' }, brief: { en: 'Business brief completed', ar: 'البريف مكتمل' },
  scope: { en: 'Scope of work defined', ar: 'نطاق العمل محدد' }, financial: { en: 'Financial agreement defined', ar: 'الاتفاق المالي محدد' }, contractDrafted: { en: 'Contract drafted', ar: 'مسودة العقد جاهزة' }, contractApproved: { en: 'Contract approved', ar: 'العقد معتمد' }, contractSigned: { en: 'Contract signed', ar: 'العقد موقّع' },
};
export const DEFAULT_REQS: ReqKey[] = ['clientInfo', 'businessInfo'];
export interface ReqState { clientInfo: boolean; businessInfo: boolean; services: boolean; brief: boolean; scope: boolean; financial: boolean; contractDrafted: boolean; contractApproved: boolean; contractSigned: boolean }
export const unmetReqs = (required: ReqKey[], s: ReqState): ReqKey[] => required.filter((k) => !s[k]);

/** Which workspace modules a service category suggests. Only a recommendation: admins can enable any module later. */
export const MODULES = ['business', 'offers', 'audience', 'competitors', 'plans', 'social', 'creative', 'content', 'calendar', 'production', 'assets', 'campaigns', 'testing', 'analytics', 'learning', 'reports', 'contracts'] as const;
export type ModuleKey = (typeof MODULES)[number];
const CORE: ModuleKey[] = ['business', 'reports', 'contracts'];
const BY_CAT: Record<string, ModuleKey[]> = {
  cat_strategy: ['offers', 'audience', 'competitors', 'plans'], cat_social: ['social', 'content', 'calendar', 'audience', 'creative'], cat_perf: ['campaigns', 'testing', 'analytics', 'audience', 'creative', 'offers'],
  cat_creative: ['creative', 'production', 'assets', 'content'], cat_web: ['production', 'assets', 'analytics'], cat_sales: ['audience', 'analytics', 'learning'],
};
export function recommendModules(categoryIds: string[]): ModuleKey[] { const s = new Set<ModuleKey>(CORE); for (const c of categoryIds) (BY_CAT[c] ?? ['business']).forEach((m) => s.add(m)); return MODULES.filter((m) => s.has(m)); }
