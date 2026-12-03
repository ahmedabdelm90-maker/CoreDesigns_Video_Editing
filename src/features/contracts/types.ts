import type { PMNode } from '../documents/model';
import type { FinancialInput, FinancialResult, Installment } from '../agreements/finance';
import type { ClientContact, BusinessLegal, ProviderProfile, ClientService } from '../agreements/types';

export type ContractType = 'msa' | 'smm' | 'mediaBuying' | 'website' | 'creative' | 'consulting' | 'custom';
export const CONTRACT_TYPES: { value: ContractType; en: string; ar: string }[] = [
  { value: 'msa', en: 'Marketing Services Agreement', ar: 'عقد خدمات تسويقية' }, { value: 'smm', en: 'Social Media Management Agreement', ar: 'عقد إدارة السوشيال ميديا' }, { value: 'mediaBuying', en: 'Media Buying Agreement', ar: 'عقد ميديا بايينج' },
  { value: 'website', en: 'Website Development Agreement', ar: 'عقد تطوير موقع' }, { value: 'creative', en: 'Creative Production Agreement', ar: 'عقد إنتاج إبداعي' }, { value: 'consulting', en: 'Marketing Consultation Agreement', ar: 'عقد استشارات تسويقية' }, { value: 'custom', en: 'Custom Service Agreement', ar: 'عقد خدمات مخصص' },
];
export type ContractStatus = 'draft' | 'review' | 'approved' | 'sent' | 'awaiting' | 'signed' | 'active' | 'expiring' | 'expired' | 'renewed' | 'terminated';
export const STATUS_ORDER: ContractStatus[] = ['draft', 'review', 'approved', 'sent', 'awaiting', 'signed', 'active', 'expiring', 'expired', 'renewed', 'terminated'];
export const STATUS_LABEL: Record<ContractStatus, { en: string; ar: string }> = {
  draft: { en: 'Draft', ar: 'مسودة' }, review: { en: 'Under Review', ar: 'قيد المراجعة' }, approved: { en: 'Approved', ar: 'معتمد' }, sent: { en: 'Sent to Client', ar: 'أُرسل للعميل' }, awaiting: { en: 'Awaiting Signature', ar: 'في انتظار التوقيع' },
  signed: { en: 'Signed', ar: 'موقّع' }, active: { en: 'Active', ar: 'ساري' }, expiring: { en: 'Expiring Soon', ar: 'قارب على الانتهاء' }, expired: { en: 'Expired', ar: 'منتهي' }, renewed: { en: 'Renewed', ar: 'مجدد' }, terminated: { en: 'Terminated', ar: 'مُنهى' },
};

/** Clause kinds: `text` is rich text (ProseMirror JSON); the others add generated blocks from the contract's data. */
export type ClauseAuto = 'parties' | 'services' | 'deliverables' | 'fees' | 'adBudget' | 'payment' | 'signatures' | 'appendix';
export interface Clause {
  id: string; key: string; /** one of the 28 section keys, or `custom` */ title: string; body: PMNode; auto?: ClauseAuto; enabled: boolean; front?: boolean; order: number;
}
export interface ContractContent {
  lang: 'ar' | 'en'; type: ContractType; name: string; ref: string; date: string; startDate: string; endDate: string;
  clauses: Clause[]; /** editable values behind {{placeholders}} (notice days, governing law …) */ vars: Record<string, string>; header: { logo?: string; text: string; sub: string }; footer: { text: string; pageNumbers: boolean }; includeAppendix: boolean;
}
/** Everything the contract was built from — frozen on approval so later profile / fee changes never silently rewrite it. */
export interface ContractSnapshot {
  takenAt: string; provider: ProviderProfile; brandName: string; legal: BusinessLegal | null; contacts: ClientContact[]; services: ClientService[];
  financialInput: FinancialInput; financial: FinancialResult; schedule: Installment[]; months: number | null;
}
export interface Contract {
  id: string; clientId: string; ref: string; name: string; type: ContractType; lang: 'ar' | 'en'; serviceIds: string[]; status: ContractStatus; version: number; currentVersionId: string; approvedVersionId?: string;
  startDate: string; endDate: string; value: number | null; currency: string; renewOfId?: string; remindDays: number; createdAt: string; updatedAt: string; signedAt?: string; signedConfirmedBy?: string; terminatedAt?: string; terminationNote?: string;
}
export interface ContractVersion { id: string; clientId: string; contractId: string; version: number; content: ContractContent; snapshot?: ContractSnapshot; approved: boolean; note: string; createdAt: string; createdBy: string }
export interface ContractAttachment { id: string; clientId: string; contractId: string; kind: 'signed' | 'other'; name: string; mime: string; size: number; blobKey: string; uploadedAt: string; uploadedBy: string }
export interface ContractStatusEvent { id: string; clientId: string; contractId: string; at: string; by: string; from: ContractStatus | null; to: ContractStatus; note: string; versionId?: string }
export interface ContractTemplate { id: string; name: string; type: ContractType; lang: 'ar' | 'en'; content: Omit<ContractContent, 'ref' | 'date' | 'startDate' | 'endDate' | 'name'>; builtin?: boolean; createdAt?: string }
