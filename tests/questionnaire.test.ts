import { describe, it, expect } from 'vitest';
import { DEFAULT_TEMPLATE, SECTIONS } from '../src/features/questionnaire/bank';
import { generateQuestionnaire, countQuestions, duplicateQuestion, addQuestion, moveQuestion } from '../src/features/questionnaire/generate';
import { QUESTIONS } from '../src/features/brief-import/prefill';

const ids = (g: ReturnType<typeof generateQuestionnaire>) => g.flatMap((s) => s.questions.map((q) => q.id));
describe('question bank', () => {
  it('has the 22 sections', () => expect(SECTIONS.length).toBe(22));
  it('every question has a target; brief targets exist in the real Business Brief schema', () => {
    const keys = new Set(QUESTIONS.map((q) => q.key));
    for (const q of DEFAULT_TEMPLATE.questions) { expect(q.target, q.id).toBeTruthy(); if (q.target.kind === 'brief') expect(keys.has(q.target.key), q.id).toBe(true); }
  });
  it('ids are unique and sections exist', () => {
    const ids = DEFAULT_TEMPLATE.questions.map((q) => q.id); expect(new Set(ids).size).toBe(ids.length);
    const sec = new Set(SECTIONS.map((s) => s.id)); for (const q of DEFAULT_TEMPLATE.questions) expect(sec.has(q.section), q.id).toBe(true);
  });
  it('every brief field is asked by exactly one question (no duplicates)', () => {
    const seen = new Map<string, number>(); for (const q of DEFAULT_TEMPLATE.questions) if (q.target.kind === 'brief') seen.set(q.target.key, (seen.get(q.target.key) ?? 0) + 1);
    for (const [k, c] of seen) expect(c, k).toBe(1);
    for (const k of ['offerOverview', 'minPrice', 'maxPrice', 'avgPrice', 'currency', 'pricingNotes']) expect(seen.has(k), k).toBe(true);
  });
});
describe('generator', () => {
  const base = { known: {}, mode: 'all' as const };
  it('core only without services has no service-specific questions', () => {
    const g = generateQuestionnaire(DEFAULT_TEMPLATE, { ...base, serviceIds: [] }); expect(ids(g).some((i) => i.startsWith('q.media.'))).toBe(false);
  });
  it('media buying adds media questions once even with several media services', () => {
    const g = generateQuestionnaire(DEFAULT_TEMPLATE, { ...base, serviceIds: ['media_buying', 'meta_ads', 'pixel_capi'] }); const all = ids(g);
    expect(all.filter((i) => i === 'q.media.pixel').length).toBe(1); expect(all.some((i) => i.startsWith('q.web.'))).toBe(false);
  });
  it('ecommerce business type triggers ecommerce questions', () => {
    expect(ids(generateQuestionnaire(DEFAULT_TEMPLATE, { ...base, serviceIds: [], businessType: 'ecommerce' }))).toContain('q.ecom.aov');
    expect(ids(generateQuestionnaire(DEFAULT_TEMPLATE, { ...base, serviceIds: [] }))).not.toContain('q.ecom.aov');
  });
  it('unanswered mode drops questions with known answers only', () => {
    const g = generateQuestionnaire(DEFAULT_TEMPLATE, { serviceIds: [], mode: 'unanswered', known: { name: 'Acme', minPrice: 0 } }); const all = ids(g);
    expect(all).not.toContain('q.biz.name'); expect(all).not.toContain('q.price.min'); expect(all).toContain('q.price.max');
  });
  it('hidden questions are skipped and editing is immutable', () => {
    const t = { ...DEFAULT_TEMPLATE, questions: DEFAULT_TEMPLATE.questions.map((q) => (q.id === 'q.biz.name' ? { ...q, hidden: true } : q)) };
    expect(ids(generateQuestionnaire(t, { ...base, serviceIds: [] }))).not.toContain('q.biz.name');
    const t2 = addQuestion(DEFAULT_TEMPLATE, 'budget'); expect(t2.questions.length).toBe(DEFAULT_TEMPLATE.questions.length + 1); expect(DEFAULT_TEMPLATE.questions.find((q) => q.custom)).toBeUndefined();
  });
  it('duplicate never copies a brief target; move swaps order', () => {
    const t = duplicateQuestion(DEFAULT_TEMPLATE, 'q.price.min'); const c = t.questions.find((q) => q.id !== 'q.price.min' && q.text.en.startsWith('Lowest'))!; expect(c.target.kind).toBe('extra');
    const m = moveQuestion(DEFAULT_TEMPLATE, 'q.price.max', -1); expect(m.questions.find((q) => q.id === 'q.price.max')!.order).toBeLessThan(m.questions.find((q) => q.id === 'q.price.min')!.order);
  });
  it('full questionnaire with all services is sizeable', () => expect(countQuestions(generateQuestionnaire(DEFAULT_TEMPLATE, { ...base, serviceIds: ['media_buying', 'smm', 'creative_strategy', 'corporate_website', 'crm'], businessType: 'ecommerce' }))).toBeGreaterThan(70));
});
