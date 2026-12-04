import type { Answer, QTemplate } from '../questionnaire/types';
import type { ContactRole, ClientContact } from '../agreements/types';
import type { ScopeOfWork } from '../agreements/services';
import { calcFinancials, calcLine, emptyPayment, type FinancialInput, type ServicePricing, type ExpenseLine, type PaymentTerms, monthsBetween } from '../agreements/finance';
import type { ContractContent, ContractType } from '../contracts/types';
import type { ReqKey, ReqState, ModuleKey } from '../agreements/lifecycle';
import type { DetectedOffer, FieldMeta } from '../brief-import/prefill';
import type { ImportRecord } from '../brief-import/types';
import { QUESTIONS, hasValue } from '../brief-import/prefill';
import { generateQuestionnaire } from '../questionnaire/generate';

export const STEPS = ['client', 'business', 'services', 'brief', 'scope', 'financial', 'contract', 'activation'] as const;
export type StepKey = (typeof STEPS)[number];
export const STEP_LABEL: Record<StepKey, { en: string; ar: string }> = {
  client: { en: 'Client Information', ar: 'بيانات العميل' }, business: { en: 'Business Information', ar: 'بيانات البيزنس' }, services: { en: 'Required Services', ar: 'الخدمات المطلوبة' }, brief: { en: 'Business Brief', ar: 'بريف البيزنس' },
  scope: { en: 'Scope of Work', ar: 'نطاق العمل' }, financial: { en: 'Financial Agreement', ar: 'الاتفاق المالي' }, contract: { en: 'Contract Generation', ar: 'إنشاء العقد' }, activation: { en: 'Workspace Activation', ar: 'تفعيل مساحة العمل' },
};
export type ContactDraft = Omit<ClientContact, 'clientId' | 'createdAt' | 'updatedAt'>;
export interface BusinessDraft { brandName: string; legalName: string; industry: string; model: string; description: string; country: string; city: string; address: string; website: string; social: { platform: string; url: string }[]; commercialReg: string; taxReg: string; logo?: string; color: string; managerId: string; teamIds: string[] }
export interface ServiceDraft { id: string; serviceId: string; custom: boolean; name: { en: string; ar: string }; categoryId: string; scope: ScopeOfWork; pricing: ServicePricing }
export interface BriefState { method: 'manual' | 'import' | 'questionnaire' | null; answers: Record<string, Answer>; templateId: string; tpl?: QTemplate; imp?: ImportRecord | null; offers?: DetectedOffer[]; meta?: Record<string, FieldMeta>; mode: 'all' | 'unanswered'; businessType?: string; reviewed?: boolean }
export interface FinancialState { currency: string; startDate: string; endDate: string; adBudgetMonthly: number | null; expenses: ExpenseLine[]; payment: PaymentTerms; skipped?: boolean }
export interface ContractState { enabled: boolean; type: ContractType; lang: 'ar' | 'en'; content: ContractContent | null; ref: string }
export interface ActivationState { requirements: ReqKey[]; modules: ModuleKey[]; modulesTouched: boolean }
export interface OnboardingData { /** Communication & notification settings (optional: older drafts have none) */ comm?: { channel: 'email' | 'whatsapp' | 'both' | 'inApp'; language: 'ar' | 'en' }; contacts: ContactDraft[]; business: BusinessDraft; services: ServiceDraft[]; brief: BriefState; financial: FinancialState; contract: ContractState; activation: ActivationState }
export interface OnboardingRecord { id: string; name: string; step: number; status: 'draft' | 'activated'; clientId?: string; visited: Partial<Record<StepKey, boolean>>; data: OnboardingData; createdAt: string; updatedAt: string }

export const emptyContact = (id: string, primary = false): ContactDraft => ({ id, fullName: '', phone: '', whatsapp: '', email: '', jobTitle: '', relationship: '', channel: '', notes: '', roles: [], isPrimary: primary, isSignatory: false });
export const emptyBusiness = (): BusinessDraft => ({ brandName: '', legalName: '', industry: '', model: '', description: '', country: '', city: '', address: '', website: '', social: [], commercialReg: '', taxReg: '', color: '#6D28D9', managerId: '', teamIds: [] });
export const emptyOnboardingData = (): OnboardingData => ({
  contacts: [], business: emptyBusiness(), services: [], brief: { method: null, answers: {}, templateId: 'tpl_default', mode: 'all' },
  financial: { currency: 'EGP', startDate: '', endDate: '', adBudgetMonthly: null, expenses: [], payment: emptyPayment() }, contract: { enabled: true, type: 'msa', lang: 'ar', content: null, ref: '' },
  activation: { requirements: ['clientInfo', 'businessInfo'], modules: [], modulesTouched: false },
});

/** Exactly one primary contact and at most one authorized signatory — chosen independently of each other. */
export function setPrimary(cs: ContactDraft[], id: string): ContactDraft[] { return cs.map((c) => ({ ...c, isPrimary: c.id === id })); }
export function setSignatory(cs: ContactDraft[], id: string | null): ContactDraft[] { return cs.map((c) => ({ ...c, isSignatory: c.id === id, roles: c.id === id ? Array.from(new Set<ContactRole>([...c.roles, 'signatory'])) : c.roles.filter((r) => r !== 'signatory') })); }
export function normalizeContacts(cs: ContactDraft[]): ContactDraft[] { if (!cs.length) return cs; return cs.some((c) => c.isPrimary) ? cs : setPrimary(cs, cs[0].id); }

export const financialInput = (d: OnboardingData): FinancialInput => ({ currency: d.financial.currency, startDate: d.financial.startDate || undefined, months: monthsBetween(d.financial.startDate, d.financial.endDate), services: d.services.map((s) => s.pricing), adBudgetMonthly: d.financial.adBudgetMonthly, expenses: d.financial.expenses, payment: d.financial.payment });

/** Brief form values (the existing wizard's keys) ← questionnaire answers, via each question's schema target. */
export function answersToValues(answers: Record<string, Answer>, tpl: QTemplate): Record<string, unknown> {
  const v: Record<string, unknown> = {};
  for (const q of tpl.questions) { if (q.target.kind !== 'brief') continue; const a = answers[q.id]; if (!hasValue(a)) continue; const k = q.target.key;
    if (['objectives', 'kpis', 'channels'].includes(k)) v[k] = Array.isArray(a) ? a : String(a).split(/\r?\n|[;؛]/).map((x) => x.trim()).filter(Boolean); else v[k] = Array.isArray(a) ? a.join('\n') : a; }
  return v;
}
export function valuesToAnswers(values: Record<string, unknown>, tpl: QTemplate): Record<string, Answer> {
  const out: Record<string, Answer> = {};
  for (const q of tpl.questions) { if (q.target.kind !== 'brief') continue; const x = values[q.target.key]; if (!hasValue(x)) continue;
    out[q.id] = q.type === 'multiChoice' ? (Array.isArray(x) ? x.map(String) : [String(x)]) : q.type === 'number' || q.type === 'currency' ? Number(x) : Array.isArray(x) ? x.join('\n') : (x as Answer); }
  return out;
}
export const briefQuestionnaire = (d: OnboardingData, tpl: QTemplate, mode: 'all' | 'unanswered' = 'all') => generateQuestionnaire(tpl, { serviceIds: d.services.map((s) => s.serviceId), businessType: d.brief.businessType, known: mode === 'unanswered' ? { ...answersToValues(d.brief.answers, tpl), ...d.brief.answers } : {}, mode });

export type StepState = 'complete' | 'partial' | 'empty' | 'skipped';
export function briefProgress(d: OnboardingData, tpl: QTemplate) {
  const values = answersToValues(d.brief.answers, tpl); const req = QUESTIONS.filter((q) => q.required); const done = req.filter((q) => hasValue(values[q.key]));
  return { required: req.length, done: done.length, missing: req.filter((q) => !hasValue(values[q.key])).map((q) => q.key), answered: Object.keys(d.brief.answers).length };
}
export function stepStates(d: OnboardingData, tpl: QTemplate): Record<StepKey, StepState> {
  const c = d.contacts.filter((x) => x.fullName.trim()); const okC = c.some((x) => x.phone || x.email || x.whatsapp);
  const b = d.business; const bp = briefProgress(d, tpl);
  const fin = financialInput(d); const calc = calcFinancials(fin); const lines = d.services.map((s) => calcLine(s.pricing, fin.months));
  const scopeDone = d.services.filter((s) => s.scope.description.trim() || s.scope.deliverables.length);
  return {
    client: !c.length ? 'empty' : okC ? 'complete' : 'partial',
    business: !b.brandName.trim() && !b.industry.trim() ? 'empty' : b.brandName.trim() && b.industry.trim() ? 'complete' : 'partial',
    services: d.services.length ? 'complete' : 'empty',
    brief: bp.answered === 0 ? 'empty' : bp.done === bp.required ? 'complete' : 'partial',
    scope: !d.services.length || !scopeDone.length ? 'empty' : scopeDone.length === d.services.length ? 'complete' : 'partial',
    financial: d.financial.skipped ? 'skipped' : !d.services.length ? 'empty' : lines.every((l) => !l.incomplete) && fin.months != null && !calc.durationMissing ? 'complete' : lines.some((l) => l.fixedGross != null || l.estVariableMonthly != null) ? 'partial' : 'empty',
    contract: !d.contract.enabled ? 'skipped' : d.contract.content ? 'complete' : 'empty',
    activation: 'empty',
  };
}
export function reqState(d: OnboardingData, tpl: QTemplate): ReqState {
  const s = stepStates(d, tpl);
  return { clientInfo: s.client === 'complete', businessInfo: s.business === 'complete', services: s.services === 'complete', brief: s.brief === 'complete', scope: s.scope === 'complete', financial: s.financial === 'complete', contractDrafted: s.contract === 'complete', contractApproved: false, contractSigned: false };
}

import type { ContractSnapshot } from '../contracts/types';
import type { ProviderProfile } from '../agreements/types';
import { buildSchedule } from '../agreements/finance';
/** Everything the contract is built from, as it is right now. Frozen (deep-copied) when a contract version is approved. */
export function snapshotFromOnboarding(d: OnboardingData, provider: ProviderProfile, takenAt = new Date().toISOString()): ContractSnapshot {
  const fin = financialInput(d); const financial = calcFinancials(fin);
  const schedule = buildSchedule(fin, financial, { upfront: d.contract.lang === 'ar' ? 'الدفعة المقدمة' : 'Upfront payment', monthN: (n) => (d.contract.lang === 'ar' ? `الدفعة ${n}` : `Instalment ${n}`), oneTime: '', variable: d.contract.lang === 'ar' ? 'رسوم متغيرة (تقديرية)' : 'Variable fees (estimated)', expenses: '' });
  const legal = { id: 'legal', clientId: '', legalName: d.business.legalName, country: d.business.country, city: d.business.city, address: d.business.address, website: d.business.website, social: d.business.social, commercialReg: d.business.commercialReg, taxReg: d.business.taxReg, createdAt: '', updatedAt: '' };
  return { takenAt, provider, brandName: d.business.brandName, legal, contacts: normalizeContacts(d.contacts).filter((c) => c.fullName.trim()).map((c) => ({ ...c, clientId: '', createdAt: '', updatedAt: '' })), services: d.services.map((s, i) => ({ ...s, clientId: '', order: i + 1, createdAt: '', updatedAt: '' })), financialInput: fin, financial, schedule, months: fin.months };
}
