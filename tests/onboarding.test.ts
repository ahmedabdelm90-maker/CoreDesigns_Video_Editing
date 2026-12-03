import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { extractDocument } from '../src/features/brief-import/extraction';
import { runAnalysis } from '../src/features/brief-import/analysis/pipeline';
import { buildPrefill, emptyDb, summarizeOnboarding, channelsFromText } from '../src/features/brief-import/prefill';
import type { ExtractedDoc, ImportRecord } from '../src/features/brief-import/types';

const dir = new URL('./fixtures/import/', import.meta.url);
const load = async (name: string): Promise<ExtractedDoc> => { const b = readFileSync(new URL(name, dir)); return extractDocument(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, { id: 'd1', name, size: b.byteLength, category: 'brief' }); };
const analyze = async (name: string) => {
  const d = await load(name); const out = await runAnalysis([d], emptyDb(), '__onboarding__', () => {}, undefined, { onboarding: true });
  const imp = { id: 'i1', clientId: '__onboarding__', entities: out.entities, proposals: out.proposals, files: [], warnings: out.warnings } as unknown as ImportRecord;
  return { out, prefill: buildPrefill(imp) };
};

describe('smart onboarding: Word brief', () => {
  it('pre-fills the questionnaire from the document without inventing values', async () => {
    const { prefill: p } = await analyze('onboarding-ar.docx');
    expect(p.values.name).toBe('تري للأثاث'); expect(p.values.industry).toBe('الأثاث والديكور');
    expect(p.values.objectives).toEqual(['زيادة المبيعات عبر الإنترنت', 'بناء وعي بالبراند']);
    expect(p.values.channels).toEqual(['facebook', 'instagram', 'tiktok']); expect(p.values.monthlyBudget).toBe(40000);
    expect(p.values.audienceName).toBe('المتزوجون حديثًا'); expect(p.values.pain).toContain('الوثوق');
    expect(p.competitors.length).toBeGreaterThan(0);
    for (const m of Object.values(p.meta)) expect(m.source?.docId).toBe('d1');
  });
  it('extracts the stated price range but never invents an average', async () => {
    const { prefill: p } = await analyze('onboarding-ar.docx');
    expect(p.values.minPrice).toBe(30000); expect(p.values.maxPrice).toBe(45000); expect(p.values.currency).toBe('EGP');
    expect(p.values.avgPrice).toBeUndefined(); expect(Object.values(p.values)).not.toContain(37500);
  });
  it('detects multiple products and services as separate offers', async () => {
    const { prefill: p } = await analyze('onboarding-ar.docx');
    expect(p.offers.map((o) => o.name)).toEqual(expect.arrayContaining(['ركنة ميلانو', 'انتريه كلاسيك', 'تصنيع حسب الطلب']));
    expect(p.offers.filter((o) => o.kind === 'service').length).toBe(1);
    const s = summarizeOnboarding(p.values, p.meta, p.offers); expect(s.products).toBe(2); expect(s.services).toBe(1);
  });
  it('reports missing information instead of filling it', async () => {
    const { prefill: p } = await analyze('onboarding-ar.docx'); const s = summarizeOnboarding(p.values, p.meta, p.offers);
    expect(p.values.kpis).toBeUndefined(); expect(s.unanswered).toBeGreaterThan(0); expect(s.completion).toBeLessThan(100); expect(s.answered + s.unanswered).toBe(s.total);
  });
});

describe('smart onboarding: Excel brief', () => {
  it('maps a question/answer sheet and the product sheet', async () => {
    const { prefill: p } = await analyze('onboarding-en.xlsx');
    expect(p.values.name).toBe('ELEVEN Cafe'); expect(p.values.currency).toBe('EGP'); expect(p.values.minPrice).toBe(60); expect(p.values.maxPrice).toBe(450);
    expect(p.values.channels).toEqual(['instagram', 'tiktok']); expect(p.values.monthlyBudget).toBe(25000);
    expect(p.values.avgPrice).toBeUndefined(); expect(p.offers.length).toBe(2);
  });
});

describe('smart onboarding: isolation (PDF onboarding is covered by the browser QA)', () => {
  it('analysis uses an empty workspace (no data from existing clients)', async () => { const db = emptyDb(); expect(Object.values(db).every((c) => (c as unknown[]).length === 0)).toBe(true); });
  it('maps channel words to platforms and ignores unknown ones', () => { expect(channelsFromText(['Facebook', 'تيك توك', 'Telegram'])).toEqual(['facebook', 'tiktok']); });
});
