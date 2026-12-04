/**
 * Financial agreement maths. Pure and deterministic.
 * - Fixed (contractual) amounts and estimated / performance-dependent amounts are always kept apart; an estimated commission is never presented as guaranteed.
 * - Advertising budgets are separate from service fees and never taxed or counted as a fee.
 * - Missing inputs stay `null` (never 0); a service with missing inputs is reported as incomplete instead of silently priced at 0.
 */
export type PricingModel = 'retainer' | 'project' | 'adPct' | 'commission' | 'fixedPlusCommission' | 'hourly' | 'custom';
export type Frequency = 'oneTime' | 'monthly' | 'quarterly' | 'yearly';
export type Basis = 'adSpend' | 'sales' | 'revenue' | 'leads' | 'other';
export const PRICING_MODELS: { value: PricingModel; en: string; ar: string }[] = [
  { value: 'retainer', en: 'Fixed monthly retainer', ar: 'اشتراك شهري ثابت' }, { value: 'project', en: 'One-time project fee', ar: 'سعر مشروع لمرة واحدة' }, { value: 'adPct', en: 'Percentage of advertising spend', ar: 'نسبة من الإنفاق الإعلاني' },
  { value: 'commission', en: 'Performance-based commission', ar: 'عمولة على الأداء' }, { value: 'fixedPlusCommission', en: 'Fixed fee plus commission', ar: 'مبلغ ثابت + عمولة' }, { value: 'hourly', en: 'Hourly rate', ar: 'سعر بالساعة' }, { value: 'custom', en: 'Custom agreement', ar: 'اتفاق مخصص' },
];
export const BASES: { value: Basis; en: string; ar: string }[] = [{ value: 'adSpend', en: 'Advertising spend', ar: 'الإنفاق الإعلاني' }, { value: 'sales', en: 'Sales generated', ar: 'المبيعات المحققة' }, { value: 'revenue', en: 'Revenue', ar: 'الإيراد' }, { value: 'leads', en: 'Qualified leads', ar: 'العملاء المحتملين المؤهلين' }, { value: 'other', en: 'Other (described in notes)', ar: 'أخرى (موضحة في الملاحظات)' }];
export interface ServicePricing {
  serviceId: string; model: PricingModel; baseFee: number | null; frequency: Frequency; commissionPct: number | null; commissionBasis: Basis; estimatedBasisMonthly: number | null;
  minFee: number | null; maxFee: number | null; hourlyRate: number | null; estimatedHoursMonthly: number | null; discountPct: number | null; discountAmount: number | null; taxPct: number | null; note?: string;
}
export type ExpenseKind = 'production' | 'thirdParty' | 'software' | 'website' | 'hosting' | 'other';
export interface ExpenseLine { id: string; kind: ExpenseKind; name: string; amount: number | null; frequency: 'oneTime' | 'monthly'; paidBy: 'provider' | 'client'; taxPct: number | null }
export type PayMode = 'monthlyAdvance' | 'upfrontPercent' | 'custom';
export interface PaymentTerms { mode: PayMode; upfrontPct: number | null; dueDay: number | null; netDays: number | null; custom: { id: string; label: string; dueDate: string; amount: number | null }[]; lateNote?: string }
export interface FinancialInput { currency: string; startDate?: string; months: number | null; services: ServicePricing[]; adBudgetMonthly: number | null; expenses: ExpenseLine[]; payment: PaymentTerms }
export const EXPENSE_KINDS: { value: ExpenseKind; en: string; ar: string }[] = [{ value: 'production', en: 'Production costs', ar: 'تكاليف الإنتاج' }, { value: 'thirdParty', en: 'Third-party expenses', ar: 'مصروفات أطراف ثالثة' }, { value: 'software', en: 'Software subscriptions', ar: 'اشتراكات برمجيات' }, { value: 'website', en: 'Website development fees', ar: 'رسوم تطوير الموقع' }, { value: 'hosting', en: 'Hosting fees', ar: 'رسوم الاستضافة' }, { value: 'other', en: 'Additional expenses', ar: 'مصروفات إضافية' }];

export const emptyPricing = (serviceId: string): ServicePricing => ({ serviceId, model: 'retainer', baseFee: null, frequency: 'monthly', commissionPct: null, commissionBasis: 'adSpend', estimatedBasisMonthly: null, minFee: null, maxFee: null, hourlyRate: null, estimatedHoursMonthly: null, discountPct: null, discountAmount: null, taxPct: null });
export const emptyPayment = (): PaymentTerms => ({ mode: 'monthlyAdvance', upfrontPct: null, dueDay: null, netDays: null, custom: [] });
export const emptyFinancial = (currency = 'EGP'): FinancialInput => ({ currency, months: null, services: [], adBudgetMonthly: null, expenses: [], payment: emptyPayment() });

const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
const nz = (x: number | null | undefined) => (x == null || Number.isNaN(x) ? null : x);
export const periodsOf = (f: Frequency, months: number | null): number | null => (f === 'oneTime' ? 1 : months == null ? null : f === 'monthly' ? months : f === 'quarterly' ? Math.ceil(months / 3) : Math.ceil(months / 12));
const monthlyEq = (amount: number, f: Frequency): number | null => (f === 'monthly' ? amount : f === 'quarterly' ? amount / 3 : f === 'yearly' ? amount / 12 : null);

export interface LineResult {
  serviceId: string; incomplete: boolean; problems: string[];
  fixedPerPeriod: number | null; frequency: Frequency; fixedMonthlyEq: number | null; fixedOneTime: number; fixedGross: number | null; discount: number; fixedNet: number | null; taxFixed: number;
  estVariableMonthly: number | null; estVariableTotal: number | null; taxEstimated: number; guaranteedMinimumMonthly: number | null; estimated: boolean;
}
export function calcLine(p: ServicePricing, months: number | null): LineResult {
  const problems: string[] = []; const base = nz(p.baseFee); const per = periodsOf(p.frequency, months);
  let fixedPerPeriod: number | null = null; let est: number | null = null; let guaranteed: number | null = null; let estimated = false;
  const needMonths = () => { if (months == null && p.frequency !== 'oneTime') problems.push('months'); };
  switch (p.model) {
    case 'retainer': case 'custom': if (base == null) problems.push('baseFee'); fixedPerPeriod = base; needMonths(); break;
    case 'project': if (base == null) problems.push('baseFee'); fixedPerPeriod = base; break;
    case 'fixedPlusCommission': case 'adPct': case 'commission': {
      if (p.model === 'fixedPlusCommission') { if (base == null) problems.push('baseFee'); fixedPerPeriod = base; needMonths(); }
      if (nz(p.commissionPct) == null) problems.push('commissionPct');
      const basis = nz(p.estimatedBasisMonthly); estimated = true;
      if (basis != null && nz(p.commissionPct) != null) {
        let m = (basis * (p.commissionPct as number)) / 100; if (nz(p.maxFee) != null) m = Math.min(m, p.maxFee as number); if (nz(p.minFee) != null) m = Math.max(m, p.minFee as number); est = r2(m);
      } else if (nz(p.minFee) != null) est = null;
      if (nz(p.minFee) != null && p.model !== 'fixedPlusCommission') guaranteed = p.minFee as number;
      break;
    }
    case 'hourly': { estimated = true; if (nz(p.hourlyRate) == null) problems.push('hourlyRate'); if (nz(p.estimatedHoursMonthly) == null) problems.push('hours'); if (nz(p.hourlyRate) != null && nz(p.estimatedHoursMonthly) != null) { let m = (p.hourlyRate as number) * (p.estimatedHoursMonthly as number); if (nz(p.maxFee) != null) m = Math.min(m, p.maxFee as number); if (nz(p.minFee) != null) m = Math.max(m, p.minFee as number); est = r2(m); } break; }
  }
  const isOne = p.frequency === 'oneTime' || p.model === 'project';
  const fixedPerP = fixedPerPeriod; let fixedGross: number | null = null; let oneTime = 0;
  const fixedFromBase = fixedPerP != null ? (isOne ? fixedPerP : per != null ? fixedPerP * per : null) : null;
  const guaranteedTotal = guaranteed != null && months != null ? guaranteed * months : null;
  if (isOne && fixedPerP != null) { oneTime = fixedPerP; fixedGross = fixedPerP; } else fixedGross = fixedFromBase != null || guaranteedTotal != null ? (fixedFromBase ?? 0) + (guaranteedTotal ?? 0) : null;
  const voidMonthlyGuar = guaranteed;
  let discount = 0; if (fixedGross != null) { if (nz(p.discountPct) != null) discount += (fixedGross * (p.discountPct as number)) / 100; if (nz(p.discountAmount) != null) discount += p.discountAmount as number; discount = r2(Math.min(discount, fixedGross)); }
  const fixedNet = fixedGross != null ? r2(fixedGross - discount) : null;
  const tax = nz(p.taxPct) ?? 0;
  const estMonthlyVar = est != null ? r2(Math.max(0, est - (p.model === 'commission' || p.model === 'adPct' ? (guaranteed ?? 0) : 0))) : null;
  const estTotal = estMonthlyVar != null && months != null ? r2(estMonthlyVar * months) : null;
  return {
    serviceId: p.serviceId, incomplete: problems.length > 0, problems, fixedPerPeriod: fixedPerP, frequency: p.frequency, fixedMonthlyEq: fixedPerP != null && !isOne ? (() => { const x = monthlyEq(fixedPerP, p.frequency); return x == null ? null : r2(x + (voidMonthlyGuar ?? 0)); })() : voidMonthlyGuar != null ? voidMonthlyGuar : null,
    fixedOneTime: r2(oneTime), fixedGross: fixedGross != null ? r2(fixedGross) : null, discount, fixedNet, taxFixed: fixedNet != null ? r2((fixedNet * tax) / 100) : 0,
    estVariableMonthly: estMonthlyVar, estVariableTotal: estTotal, taxEstimated: estTotal != null ? r2((estTotal * tax) / 100) : 0, guaranteedMinimumMonthly: guaranteed, estimated,
  };
}

export interface Installment { id: string; label: string; dueDate: string | null; amount: number | null; kind: 'fixed' | 'estimated' | 'expense'; note?: string }
export interface FinancialResult {
  lines: LineResult[]; incompleteServices: string[];
  monthlyFixedFees: number; oneTimeFees: number; estimatedVariableMonthly: number; estimatedVariableTotal: number | null;
  discountsTotal: number; taxFixed: number; taxEstimated: number;
  /** Contractual service value: fixed fees (after discounts), before tax. Needs the duration for recurring fees. */
  contractServiceValue: number | null; contractServiceValueWithTax: number | null;
  expensesProvider: number | null; expensesClientDirect: number | null; adBudgetTotal: number | null;
  /** Everything the client is expected to spend: fixed fees + tax + estimated variable fees + expenses + ad budget. Only fully fixed when `isEstimate` is false. */
  totalEstimatedExpenditure: number | null; isEstimate: boolean; durationMissing: boolean;
}
export function calcFinancials(inp: FinancialInput): FinancialResult {
  const months = inp.months != null && inp.months > 0 ? inp.months : null; const lines = inp.services.map((s) => calcLine(s, months));
  const durationMissing = months == null && lines.some((l) => l.problems.includes('months'));
  const sumN = (f: (l: LineResult) => number | null) => lines.reduce((n, l) => n + (f(l) ?? 0), 0);
  const monthlyFixed = r2(sumN((l) => l.fixedMonthlyEq)); const one = r2(sumN((l) => l.fixedOneTime));
  const fixedNet = lines.some((l) => l.fixedNet != null) ? r2(sumN((l) => l.fixedNet)) : lines.length ? 0 : 0; const taxF = r2(sumN((l) => l.taxFixed)); const taxE = r2(sumN((l) => l.taxEstimated));
  const varMonthly = r2(sumN((l) => l.estVariableMonthly)); const varTotal = months != null ? r2(sumN((l) => l.estVariableTotal)) : null;
  const exp = (paidBy: 'provider' | 'client') => { let t = 0; let miss = false; for (const e of inp.expenses.filter((x) => x.paidBy === paidBy)) { const a = nz(e.amount); if (a == null) continue; const per = e.frequency === 'oneTime' ? 1 : months; if (per == null) { miss = true; continue; } t += a * per * (1 + (nz(e.taxPct) ?? 0) / 100); } return miss ? null : r2(t); };
  const ad = nz(inp.adBudgetMonthly) != null && months != null ? r2((inp.adBudgetMonthly as number) * months) : null;
  const incomplete = lines.filter((l) => l.incomplete).map((l) => l.serviceId);
  const cv = durationMissing || !lines.some((l) => !l.incomplete) ? null : fixedNet; const cvt = cv != null ? r2(cv + taxF) : null;
  const eP = exp('provider'); const eC = exp('client');
  const parts = [cvt, varTotal != null ? r2(varTotal + taxE) : null, eP, eC, ad];
  const total = months == null || parts.some((p, i) => p == null && !(i === 4 && nz(inp.adBudgetMonthly) == null) && !(i === 1 && varMonthly === 0)) ? null : r2(parts.reduce((n: number, p) => n + (p ?? 0), 0));
  return { lines, incompleteServices: incomplete, monthlyFixedFees: monthlyFixed, oneTimeFees: one, estimatedVariableMonthly: varMonthly, estimatedVariableTotal: varTotal, discountsTotal: r2(sumN((l) => l.discount)), taxFixed: taxF, taxEstimated: taxE, contractServiceValue: cv, contractServiceValueWithTax: cvt, expensesProvider: eP, expensesClientDirect: eC, adBudgetTotal: ad, totalEstimatedExpenditure: total, isEstimate: varMonthly > 0 || lines.some((l) => l.estimated) || nz(inp.adBudgetMonthly) != null || inp.expenses.length > 0 || durationMissing, durationMissing };
}

export function addMonths(iso: string, n: number, day?: number | null): string {
  const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); const dd = Math.min(day ?? d, last);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}
export const addDays = (iso: string, n: number) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export function monthsBetween(start?: string, end?: string): number | null { if (!start || !end) return null; const a = new Date(start), b = new Date(end); if (Number.isNaN(+a) || Number.isNaN(+b) || b < a) return null; return Math.max(1, Math.round((b.getTime() - a.getTime()) / (30.4375 * 86400000))); }

/** Payment schedule for the fixed fees (+ tax) and fixed expenses; variable fees are listed as one estimated, billed-in-arrears line. */
export function buildSchedule(inp: FinancialInput, res: FinancialResult, labels: { upfront: string; monthN: (n: number) => string; oneTime: string; variable: string; expenses: string }): Installment[] {
  const t = inp.payment; const start = inp.startDate; const months = inp.months; const out: Installment[] = []; let id = 0; const nid = () => `in_${++id}`;
  const due = (i: number) => (start ? addMonths(start, i, t.dueDay) : null); const net = (d: string | null) => (d && t.netDays ? addDays(d, t.netDays) : d);
  if (t.mode === 'custom') return t.custom.map((c) => ({ id: c.id, label: c.label, dueDate: c.dueDate || null, amount: c.amount, kind: 'fixed' as const }));
  if (!months || res.contractServiceValueWithTax == null) return out;
  const totalFixed = res.contractServiceValueWithTax;
  if (t.mode === 'upfrontPercent' && t.upfrontPct != null) {
    const up = r2((totalFixed * t.upfrontPct) / 100); out.push({ id: nid(), label: labels.upfront, dueDate: net(start ?? null), amount: up, kind: 'fixed' }); const rest = r2(totalFixed - up); const each = r2(rest / months); let acc = 0;
    for (let i = 0; i < months; i++) { const amt = i === months - 1 ? r2(rest - acc) : each; acc = r2(acc + amt); out.push({ id: nid(), label: labels.monthN(i + 1), dueDate: net(due(i)), amount: amt, kind: 'fixed' }); }
  } else {
    // each recurring line billed per its frequency in advance; one-time fees at start
    const slots: { due: number; amt: number }[] = [];
    for (const l of res.lines) {
      const gross = l.fixedNet; if (gross == null || gross === 0) continue; const tax = inp.services.find((s) => s.serviceId === l.serviceId)?.taxPct ?? 0; const total = r2(gross * (1 + tax / 100));
      if (l.fixedOneTime > 0 && l.fixedPerPeriod != null && (inp.services.find((s) => s.serviceId === l.serviceId)?.model === 'project' || l.frequency === 'oneTime')) { slots.push({ due: 0, amt: total }); continue; }
      const step = l.frequency === 'quarterly' ? 3 : l.frequency === 'yearly' ? 12 : 1; const n = Math.ceil(months / step); const each = r2(total / n); let acc = 0;
      for (let i = 0; i < n; i++) { const amt = i === n - 1 ? r2(total - acc) : each; acc = r2(acc + amt); slots.push({ due: i * step, amt }); }
    }
    const byDue = new Map<number, number>(); for (const s of slots) byDue.set(s.due, r2((byDue.get(s.due) ?? 0) + s.amt));
    for (const [d, amt] of [...byDue.entries()].sort((a, b) => a[0] - b[0])) out.push({ id: nid(), label: d === 0 && months > 0 ? labels.monthN(1) : labels.monthN(d + 1), dueDate: net(due(d)), amount: amt, kind: 'fixed' });
  }
  if (res.estimatedVariableMonthly > 0) out.push({ id: nid(), label: labels.variable, dueDate: null, amount: null, kind: 'estimated', note: 'estimated' });
  return out;
}
export function validateFinancial(inp: FinancialInput): string[] {
  const e: string[] = []; if (inp.months == null || inp.months <= 0) e.push('duration'); for (const s of inp.services) { for (const k of ['baseFee', 'commissionPct', 'minFee', 'maxFee', 'hourlyRate', 'discountPct', 'discountAmount', 'taxPct'] as const) { const v = s[k] as number | null; if (v != null && (Number.isNaN(v) || v < 0)) e.push(`${s.serviceId}.${k}`); } if (s.minFee != null && s.maxFee != null && s.minFee > s.maxFee) e.push(`${s.serviceId}.minMax`); if ((s.discountPct ?? 0) > 100) e.push(`${s.serviceId}.discountPct`); }
  if (inp.adBudgetMonthly != null && inp.adBudgetMonthly < 0) e.push('adBudget'); return e;
}
