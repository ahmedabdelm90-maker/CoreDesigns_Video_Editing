import { describe, it, expect } from 'vitest';
import { priorityScore, DEFAULT_WEIGHTS } from '@/services/scoring';
import { deriveMetrics, suggestDecision } from '@/services/metrics';
import { validateMix } from '@/services/planning';
import { can } from '@/services/permissions';

describe('priorityScore', () => {
  it('returns 100 for perfect ratings with cheapest cost', () => {
    const r = priorityScore({ s_relevance: 5, s_insight: 5, s_impact: 5, s_evidence: 5, s_feasibility: 5, s_cost: 1 } as any, DEFAULT_WEIGHTS);
    expect(r.score).toBe(100);
  });
  it('returns null when nothing is rated', () => { expect(priorityScore({} as any).score).toBeNull(); });
  it('respects weights', () => {
    const c = { s_relevance: 5, s_impact: 1 } as any;
    const a = priorityScore(c, { ...DEFAULT_WEIGHTS, relevance: 90, impact: 10 }).score!;
    const b = priorityScore(c, { ...DEFAULT_WEIGHTS, relevance: 10, impact: 90 }).score!;
    expect(a).toBeGreaterThan(b);
  });
});
describe('metrics', () => {
  it('shows null (N/A) not zero when data is missing', () => {
    const m = deriveMetrics({ v_spend: 100 } as any, 'v');
    expect(m.ctr).toBeNull(); expect(m.cpl).toBeNull(); expect(m.roas).toBeNull();
  });
  it('derives CTR / CPL / ROAS', () => {
    const m = deriveMetrics({ v_spend: 1000, v_impressions: 10000, v_clicks: 200, v_leads: 50, v_revenue: 3000 } as any, 'v');
    expect(m.ctr).toBeCloseTo(2); expect(m.cpl).toBe(20); expect(m.roas).toBe(3); expect(m.cpm).toBe(100);
  });
  it('never scales on CTR/CPL alone', () => {
    const d = suggestDecision({ c_spend: 1000, c_impressions: 20000, c_clicks: 200, c_leads: 20, v_spend: 1000, v_impressions: 20000, v_clicks: 600, v_leads: 40 } as any);
    expect(d.decision).not.toBe('scale');
  });
  it('flags insufficient data', () => { expect(suggestDecision({ v_spend: 10, v_impressions: 100 } as any).decision).toBe('insufficient'); });
});
describe('content mix', () => {
  it('validates 100%', () => { expect(validateMix({ a: 60, b: 40 }).valid).toBe(true); expect(validateMix({ a: 60, b: 30 }).valid).toBe(false); });
});
describe('permissions (demo only)', () => {
  it('admin can delete, designer cannot', () => { expect(can('admin', 'clients', 'delete')).toBe(true); expect(can('designer', 'clients', 'delete')).toBe(false); });
});
