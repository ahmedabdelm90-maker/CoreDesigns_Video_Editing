import type { DB } from '@/repositories';
import type { ProviderProfile, ClientContact, BusinessLegal, ClientService } from '../agreements/types';
import { emptyProvider } from '../agreements/types';
import type { FinancialInput, FinancialResult, Installment } from '../agreements/finance';
import { calcFinancials, emptyFinancial, buildSchedule } from '../agreements/finance';
import type { ContractSnapshot } from './types';

/** A snapshot built from the client's CURRENT records. Used while a contract is a draft; frozen into the version when it is approved. */
export function snapshotFromClient(db: DB, clientId: string, lang: 'ar' | 'en', takenAt = new Date().toISOString()): ContractSnapshot {
  const client = db.clients.find((c) => c.id === clientId); const pr = (db.providerProfiles[0] as unknown as ProviderProfile | undefined) ?? emptyProvider();
  const fa = db.financialAgreements.find((f) => f.clientId === clientId) as unknown as { input: FinancialInput; result: FinancialResult; schedule: Installment[] } | undefined;
  const input = fa?.input ?? emptyFinancial(); const financial = fa?.result ?? calcFinancials(input);
  const schedule = fa?.schedule ?? buildSchedule(input, financial, { upfront: lang === 'ar' ? 'الدفعة المقدمة' : 'Upfront payment', monthN: (n) => (lang === 'ar' ? `الدفعة ${n}` : `Instalment ${n}`), oneTime: '', variable: lang === 'ar' ? 'رسوم متغيرة (تقديرية)' : 'Variable fees (estimated)', expenses: '' });
  const legal = (db.businessLegal.find((l) => l.clientId === clientId) as unknown as BusinessLegal | undefined) ?? null;
  const contacts = db.clientContacts.filter((c) => c.clientId === clientId) as unknown as ClientContact[];
  const services = (db.clientServices.filter((s) => s.clientId === clientId) as unknown as ClientService[]).sort((a, b) => a.order - b.order);
  return { takenAt, provider: pr, brandName: (client?.name as string) ?? '', legal, contacts, services, financialInput: input, financial, schedule, months: input.months };
}
