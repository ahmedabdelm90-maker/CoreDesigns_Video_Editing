import type { Rec } from '@/types';

export const SCORE_KEYS = ['relevance', 'insight', 'impact', 'evidence', 'feasibility', 'cost'] as const;
export type ScoreKey = (typeof SCORE_KEYS)[number];
export type Weights = Record<ScoreKey, number>;
export const DEFAULT_WEIGHTS: Weights = { relevance: 20, insight: 20, impact: 25, evidence: 15, feasibility: 10, cost: 10 };

/** Ratings are 1–5. `cost` is inverted (5 = most expensive → lowest contribution). Returns 0–100 or null if nothing is rated. */
export function priorityScore(concept: Rec, weights: Weights = DEFAULT_WEIGHTS) {
  let num = 0, den = 0;
  const parts = SCORE_KEYS.map((k) => {
    const raw = Number(concept[`s_${k}`]);
    const has = Number.isFinite(raw) && raw >= 1;
    const norm = has ? (k === 'cost' ? (6 - raw) : raw) / 5 : null;
    const w = weights[k] ?? 0;
    if (norm != null) { num += norm * w; den += w; }
    return { key: k, raw: has ? raw : null, weight: w, contribution: norm == null ? null : norm * w };
  });
  return { score: den === 0 ? null : Math.round((num / den) * 100), parts, totalWeight: den };
}
