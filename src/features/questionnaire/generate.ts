import type { Question, QTemplate, GenContext, GenSection, SectionDef } from './types';
import { hasValue } from '../brief-import/prefill';

/** A question applies when it is core (no `services`) or one of its triggers (service id / `biz:<type>`) is active. */
export function applies(q: Question, serviceIds: string[], businessType?: string): boolean {
  if (!q.services || q.services.length === 0) return true;
  return q.services.some((s) => (s.startsWith('biz:') ? businessType === s.slice(4) : serviceIds.includes(s)));
}
/** Is this question already answered by data we hold? Only brief-backed targets can be known. */
export function isKnown(q: Question, known: Record<string, unknown>): boolean {
  return q.target.kind === 'brief' ? hasValue(known[q.target.key]) : hasValue(known[q.id]);
}
/**
 * Pure and deterministic — no AI. Builds ordered sections from a template for the selected services.
 * - hidden questions/sections are skipped; a question id appears at most once (no duplicates even if two services share it);
 * - 'unanswered' keeps only questions without a known answer.
 */
export function generateQuestionnaire(tpl: QTemplate, ctx: GenContext): GenSection[] {
  const seen = new Set<string>(); const secs = [...tpl.sections].filter((s) => !s.hidden).sort((a, b) => a.order - b.order);
  const out: GenSection[] = [];
  for (const s of secs) {
    const qs = tpl.questions.filter((q) => q.section === s.id && !q.hidden && applies(q, ctx.serviceIds, ctx.businessType) && !(ctx.mode === 'unanswered' && isKnown(q, ctx.known))).sort((a, b) => a.order - b.order)
      .filter((q) => (seen.has(q.id) ? false : (seen.add(q.id), true)));
    if (qs.length) out.push({ id: s.id, title: s.title, intro: s.intro, questions: qs });
  }
  return out;
}
export const countQuestions = (g: GenSection[]) => g.reduce((n, s) => n + s.questions.length, 0);

/** Template editing helpers (all immutable). */
let seq = 0;
export const newId = (p = 'q.custom') => `${p}.${Date.now().toString(36)}${(++seq).toString(36)}`;
export function addQuestion(t: QTemplate, section: string, q: Partial<Question> = {}): QTemplate {
  const order = Math.max(0, ...t.questions.map((x) => x.order)) + 1;
  const nq: Question = { id: newId(), section, type: 'shortText', text: { en: 'New question', ar: 'سؤال جديد' }, required: false, target: { kind: 'extra' }, custom: true, order, ...q };
  return { ...t, questions: [...t.questions, nq] };
}
export const updateQuestion = (t: QTemplate, id: string, patch: Partial<Question>): QTemplate => ({ ...t, questions: t.questions.map((q) => (q.id === id ? { ...q, ...patch, id: q.id } : q)) });
export const deleteQuestion = (t: QTemplate, id: string): QTemplate => ({ ...t, questions: t.questions.filter((q) => q.id !== id) });
export function duplicateQuestion(t: QTemplate, id: string): QTemplate {
  const q = t.questions.find((x) => x.id === id); if (!q) return t;
  // a copy never inherits a brief target: two questions must not write the same field
  const copy: Question = { ...q, id: newId(), custom: true, target: { kind: 'extra' }, order: q.order + 0.5, text: { en: `${q.text.en} (copy)`, ar: `${q.text.ar} (نسخة)` } };
  return normalizeOrder({ ...t, questions: [...t.questions, copy] });
}
export function moveQuestion(t: QTemplate, id: string, dir: -1 | 1): QTemplate {
  const q = t.questions.find((x) => x.id === id); if (!q) return t;
  const sib = t.questions.filter((x) => x.section === q.section).sort((a, b) => a.order - b.order); const i = sib.findIndex((x) => x.id === id); const j = i + dir; if (j < 0 || j >= sib.length) return t;
  const a = sib[i], b = sib[j];
  return { ...t, questions: t.questions.map((x) => (x.id === a.id ? { ...x, order: b.order } : x.id === b.id ? { ...x, order: a.order } : x)) };
}
export const normalizeOrder = (t: QTemplate): QTemplate => ({ ...t, questions: [...t.questions].sort((a, b) => a.order - b.order).map((q, i) => ({ ...q, order: i + 1 })) });
export const addSection = (t: QTemplate, title: { en: string; ar: string }): QTemplate => ({ ...t, sections: [...t.sections, { id: newId('sec'), title, order: Math.max(0, ...t.sections.map((s) => s.order)) + 1 } as SectionDef] });
export const updateSection = (t: QTemplate, id: string, patch: Partial<SectionDef>): QTemplate => ({ ...t, sections: t.sections.map((s) => (s.id === id ? { ...s, ...patch, id: s.id } : s)) });
export function moveSection(t: QTemplate, id: string, dir: -1 | 1): QTemplate {
  const s = [...t.sections].sort((a, b) => a.order - b.order); const i = s.findIndex((x) => x.id === id); const j = i + dir; if (i < 0 || j < 0 || j >= s.length) return t;
  const a = s[i], b = s[j]; return { ...t, sections: t.sections.map((x) => (x.id === a.id ? { ...x, order: b.order } : x.id === b.id ? { ...x, order: a.order } : x)) };
}
export const deleteSection = (t: QTemplate, id: string): QTemplate => ({ ...t, sections: t.sections.filter((s) => s.id !== id), questions: t.questions.filter((q) => q.section !== id) });
