import type { ScopeOfWork } from './services';
import type { ServicePricing } from './finance';

export type ContactRole = 'owner' | 'ceo' | 'marketing' | 'account' | 'financial' | 'approval' | 'signatory';
export const CONTACT_ROLES: { value: ContactRole; en: string; ar: string }[] = [
  { value: 'owner', en: 'Business Owner', ar: 'مالك البيزنس' }, { value: 'ceo', en: 'CEO', ar: 'الرئيس التنفيذي' }, { value: 'marketing', en: 'Marketing Manager', ar: 'مدير التسويق' }, { value: 'account', en: 'Account Representative', ar: 'مسؤول الحساب' },
  { value: 'financial', en: 'Financial Contact', ar: 'المسؤول المالي' }, { value: 'approval', en: 'Content Approval Contact', ar: 'مسؤول اعتماد المحتوى' }, { value: 'signatory', en: 'Authorized Contract Signatory', ar: 'المفوض بالتوقيع على العقد' },
];
export type Channel = 'whatsapp' | 'phone' | 'email' | 'meeting';
export interface ClientContact {
  id: string; clientId: string; fullName: string; phone: string; whatsapp: string; email: string; jobTitle: string; relationship: string; channel: Channel | ''; notes: string;
  roles: ContactRole[]; isPrimary: boolean; isSignatory: boolean; createdAt: string; updatedAt: string;
}
/** Legal identity — kept apart from the public brand (clients.name). Registration numbers are optional and never invented. */
export interface BusinessLegal {
  id: string; clientId: string; legalName: string; country: string; city: string; address: string; website: string; social: { platform: string; url: string }[]; commercialReg: string; taxReg: string; logo?: string; industry?: string; businessModel?: string; description?: string; createdAt: string; updatedAt: string;
}
export interface ProviderProfile {
  id: string; remindDays?: number; legalName: string; commercialName: string; logo?: string; representative: string; representativeTitle: string; phone: string; email: string; address: string; commercialReg: string; taxReg: string; paymentInfo: string; defaultTerms: string; footer: string; updatedAt: string;
}
export const emptyProvider = (): ProviderProfile => ({ id: 'provider_default', legalName: '', commercialName: '', representative: '', representativeTitle: '', phone: '', email: '', address: '', commercialReg: '', taxReg: '', paymentInfo: '', defaultTerms: '', footer: '', updatedAt: '' });

/** A service chosen for one client: catalog id or custom, with its own scope and its own pricing. */
export interface ClientService {
  id: string; clientId: string; serviceId: string; custom: boolean; name: { en: string; ar: string }; categoryId: string; scope: ScopeOfWork; pricing: ServicePricing; order: number; createdAt: string; updatedAt: string;
}
