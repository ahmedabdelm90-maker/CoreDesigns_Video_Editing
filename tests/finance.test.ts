import { describe, it, expect } from 'vitest';
import { calcFinancials, calcLine, emptyFinancial, emptyPricing, buildSchedule, validateFinancial } from '../src/features/agreements/finance';

const labels = { upfront: 'Upfront', monthN: (n: number) => `M${n}`, oneTime: 'One', variable: 'Var', expenses: 'Exp' };
describe('finance', () => {
  it('retainer: monthly × months, tax and discount', () => {
    const l = calcLine({ ...emptyPricing('a'), baseFee: 1000, taxPct: 10, discountPct: 10 }, 6);
    expect(l.fixedGross).toBe(6000); expect(l.discount).toBe(600); expect(l.fixedNet).toBe(5400); expect(l.taxFixed).toBe(540);
  });
  it('missing fee is incomplete and never 0-priced', () => {
    const l = calcLine(emptyPricing('a'), 6);
    expect(l.incomplete).toBe(true); expect(l.fixedGross).toBeNull();
  });
  it('commission is estimated, capped, and not part of fixed value', () => {
    const inp = emptyFinancial(); inp.months = 3;
    inp.services = [{ ...emptyPricing('m'), model: 'adPct', commissionPct: 10, estimatedBasisMonthly: 50000, maxFee: 4000 }];
    const r = calcFinancials(inp);
    expect(r.estimatedVariableMonthly).toBe(4000); expect(r.estimatedVariableTotal).toBe(12000); expect(r.contractServiceValue).toBe(0); expect(r.isEstimate).toBe(true);
  });
  it('fixed + commission keeps both parts separate', () => {
    const inp = emptyFinancial(); inp.months = 2;
    inp.services = [{ ...emptyPricing('m'), model: 'fixedPlusCommission', baseFee: 2000, commissionPct: 5, estimatedBasisMonthly: 10000 }];
    const r = calcFinancials(inp);
    expect(r.contractServiceValue).toBe(4000); expect(r.estimatedVariableMonthly).toBe(500);
  });
  it('ad budget is separate and not taxed; total is null without duration', () => {
    const inp = emptyFinancial(); inp.months = 4; inp.adBudgetMonthly = 10000;
    inp.services = [{ ...emptyPricing('s'), baseFee: 1000, taxPct: 14 }];
    const r = calcFinancials(inp);
    expect(r.adBudgetTotal).toBe(40000); expect(r.contractServiceValueWithTax).toBe(4560); expect(r.totalEstimatedExpenditure).toBe(44560);
    inp.months = null; expect(calcFinancials(inp).totalEstimatedExpenditure).toBeNull();
  });
  it('project fee is one-time; schedule sums to fixed total', () => {
    const inp = emptyFinancial(); inp.months = 3; inp.startDate = '2026-01-31';
    inp.services = [{ ...emptyPricing('w'), model: 'project', frequency: 'oneTime', baseFee: 9000 }, { ...emptyPricing('s'), baseFee: 1000 }];
    const r = calcFinancials(inp); expect(r.contractServiceValue).toBe(12000);
    const sch = buildSchedule(inp, r, labels);
    expect(sch.reduce((n, i) => n + (i.amount ?? 0), 0)).toBe(12000); expect(sch[0].dueDate).toBe('2026-01-31'); expect(sch[1].dueDate).toBe('2026-02-28');
  });
  it('validation flags negatives and min>max', () => {
    const inp = emptyFinancial(); inp.months = 1; inp.services = [{ ...emptyPricing('a'), baseFee: -1, minFee: 5, maxFee: 2 }];
    const e = validateFinancial(inp); expect(e).toContain('a.baseFee'); expect(e).toContain('a.minMax');
  });
});
