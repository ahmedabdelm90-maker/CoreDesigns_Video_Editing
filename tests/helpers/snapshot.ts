import { calcFinancials, emptyFinancial, emptyPricing, buildSchedule } from '../../src/features/agreements/finance';
import { defaultScope, DEFAULT_SERVICES } from '../../src/features/agreements/services';
import { emptyProvider } from '../../src/features/agreements/types';
import type { ContractSnapshot } from '../../src/features/contracts/types';

export function snapshot(over: Partial<ContractSnapshot> = {}): ContractSnapshot {
  const now = '2026-01-01'; const mb = DEFAULT_SERVICES.find((s) => s.id === 'media_buying')!; const smm = DEFAULT_SERVICES.find((s) => s.id === 'smm')!;
  const mk = (d: typeof mb, i: number) => ({ id: `cs${i}`, clientId: 'c1', serviceId: d.id, custom: false, name: d.name, categoryId: d.categoryId, scope: defaultScope(d, true), pricing: emptyPricing(`cs${i}`), order: i, createdAt: now, updatedAt: now });
  const services = [mk(smm, 1), mk(mb, 2)]; services[0].pricing = { ...services[0].pricing, baseFee: 8000, taxPct: 14 }; services[1].pricing = { ...services[1].pricing, model: 'adPct', commissionPct: 10, estimatedBasisMonthly: 30000 };
  const fin = emptyFinancial('EGP'); fin.months = 6; fin.startDate = '2026-02-01'; fin.adBudgetMonthly = 30000; fin.services = services.map((s) => s.pricing);
  const financial = calcFinancials(fin); const schedule = buildSchedule(fin, financial, { upfront: 'Upfront', monthN: (n) => `Month ${n}`, oneTime: 'One', variable: 'Variable', expenses: 'Exp' });
  return { takenAt: now, provider: { ...emptyProvider(), legalName: 'كور ديزاينز للتسويق', commercialName: 'CORE Designs', representative: 'أحمد علي', representativeTitle: 'المدير العام', footer: 'سري' }, brandName: 'أكمي', legal: { id: 'l', clientId: 'c1', legalName: 'شركة أكمي للتجارة', country: 'مصر', city: 'القاهرة', address: '', website: '', social: [], commercialReg: '', taxReg: '', createdAt: now, updatedAt: now },
    contacts: [{ id: 'k1', clientId: 'c1', fullName: 'محمد حسن', phone: '+20 100 000 0000', whatsapp: '', email: 'm@acme.test', jobTitle: '', relationship: '', channel: '', notes: '', roles: ['owner', 'signatory'], isPrimary: true, isSignatory: true, createdAt: now, updatedAt: now }],
    services, financialInput: fin, financial, schedule, months: 6, ...over };
}
