import type { Rec } from '@/types';

export const validateMix = (mix: Record<string, number>) => {
  const total = Object.values(mix).reduce((a, v) => a + (Number.isFinite(+v) ? +v : 0), 0);
  return { total, valid: Math.abs(total - 100) < 0.001 };
};

/** Duplicate a monthly plan into another month, preserving the original (history is never overwritten). */
export function nextMonthPlanDraft(src: Rec, year: number, month: number): Partial<Rec> {
  return { ...src, id: undefined, year, month, quarter: Math.ceil(month / 3), status: 'draft', actual: '', title: src.title.replace(/\d{4}.*$/, '').trim() + ` (copy → ${year}-${String(month).padStart(2, '0')})`, duplicatedFrom: src.id };
}

export const progressOf = (items: Rec[]) => {
  const total = items.length; const done = items.filter((i) => ['published', 'analysis'].includes(i.stage)).length;
  return total ? Math.round((done / total) * 100) : 0;
};
