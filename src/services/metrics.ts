import type { Metrics, Rec, Decision } from '@/types';
import { safeDiv } from '@/lib/utils';

const n = (v: any): number | null => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

/** Raw → derived metrics. Anything not derivable is null (rendered as N/A, never 0). */
export function deriveMetrics(rec: Rec, p: 'c' | 'v'): Metrics & { clicks: number | null } {
  const g = (k: string) => n(rec[`${p}_${k}`]);
  const spend = g('spend'), impressions = g('impressions'), reach = g('reach'), clicks = g('clicks');
  const leads = g('leads'), ql = g('qualifiedLeads'), purchases = g('purchases'), revenue = g('revenue'), v3 = g('views3s'), tp = g('thruplays');
  const pct = (x: number | null) => (x == null ? null : x * 100);
  return {
    spend, reach, impressions, clicks, leads, qualifiedLeads: ql, purchases, revenue,
    frequency: safeDiv(impressions, reach),
    cpm: impressions ? safeDiv(spend, impressions) == null ? null : (spend! / impressions) * 1000 : null,
    ctr: pct(safeDiv(clicks, impressions)), cpc: safeDiv(spend, clicks),
    hookRate: pct(safeDiv(v3, impressions)), holdRate: pct(safeDiv(tp, v3)),
    cpl: safeDiv(spend, leads), cpql: safeDiv(spend, ql), cpa: safeDiv(spend, purchases),
    convRate: pct(safeDiv(purchases ?? leads, clicks)), roas: safeDiv(revenue, spend),
  };
}

export interface DecisionSuggestion { decision: Decision; reasons: string[]; reasonsAr: string[] }

/**
 * Decision support — deliberately NOT "highest CTR wins".
 * Needs minimum data volume, then compares business outcomes (ROAS / cost per qualified lead / lead quality).
 */
export function suggestDecision(rec: Rec): DecisionSuggestion {
  const c = deriveMetrics(rec, 'c'), v = deriveMetrics(rec, 'v');
  const reasons: string[] = [], ar: string[] = [];
  const impr = v.impressions ?? 0;
  const outcomes = (v.purchases ?? 0) + (v.qualifiedLeads ?? v.leads ?? 0);
  if (impr < 5000 || outcomes < 15 || v.spend == null) {
    reasons.push(`Not enough data (impressions ${impr.toLocaleString('en')}, outcomes ${outcomes}). Minimum: 5,000 impressions and 15 outcomes.`);
    ar.push(`البيانات غير كافية (ظهور ${impr}، نتائج ${outcomes}). الحد الأدنى: 5000 ظهور و15 نتيجة.`);
    return { decision: 'insufficient', reasons, reasonsAr: ar };
  }
  // pick the business metric available on both sides
  let better: boolean | null = null; let metricEn = '', metricAr = '';
  if (v.roas != null && c.roas != null) { better = v.roas > c.roas * 1.1; metricEn = `ROAS ${v.roas.toFixed(2)} vs ${c.roas.toFixed(2)}`; metricAr = `ROAS ${v.roas.toFixed(2)} مقابل ${c.roas.toFixed(2)}`; if (v.roas < c.roas * 0.9) better = false; }
  else if (v.cpql != null && c.cpql != null) { better = v.cpql < c.cpql * 0.9; metricEn = `Cost per qualified lead ${Math.round(v.cpql)} vs ${Math.round(c.cpql)}`; metricAr = `تكلفة الليد المؤهل ${Math.round(v.cpql)} مقابل ${Math.round(c.cpql)}`; }
  else if (v.cpl != null && c.cpl != null) {
    reasons.push('Only CPL is available — quality of leads is unknown, so this cannot justify scaling on its own.');
    ar.push('المتاح CPL فقط — جودة الليدز غير معروفة، فمينفعش نتوسع بناءً عليه لوحده.');
    return { decision: 'iterate', reasons, reasonsAr: ar };
  }
  if (better == null) { reasons.push('No comparable business metric between control and variant.'); ar.push('مفيش مؤشر تجاري مشترك بين الـ Control والـ Variant.'); return { decision: 'retest', reasons, reasonsAr: ar }; }
  reasons.push(`Business outcome: ${metricEn}.`); ar.push(`النتيجة التجارية: ${metricAr}.`);
  if (v.ctr != null && c.ctr != null && v.ctr > c.ctr && !better) { reasons.push('Higher CTR alone does not make a winner.'); ar.push('ارتفاع CTR لوحده مش معناه إن الكرييتيف فايز.'); }
  const quality = v.qualifiedLeads != null && v.leads ? v.qualifiedLeads / v.leads : null;
  if (better && quality != null && quality < 0.25) { reasons.push('Lead quality is low (<25% qualified) — iterate before scaling.'); ar.push('جودة الليدز منخفضة (<25% مؤهل) — طوّر قبل التوسع.'); return { decision: 'iterate', reasons, reasonsAr: ar }; }
  return { decision: better ? 'scale' : (v.roas != null && v.roas < 1) ? 'stop' : 'retest', reasons, reasonsAr: ar };
}
