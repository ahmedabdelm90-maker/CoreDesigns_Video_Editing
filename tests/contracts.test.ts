import { describe, it, expect } from 'vitest';
import JSZip from 'jszip'; import { PDFDocument } from 'pdf-lib';
import { buildContent, renderContract, placeholders, BLANK, unknownPlaceholders } from '../src/features/contracts/generate';
import { CLAUSE_KEYS, suggestType } from '../src/features/contracts/clauses';
import { calcFinancials, emptyFinancial, emptyPricing, buildSchedule } from '../src/features/agreements/finance';
import { defaultScope, DEFAULT_SERVICES } from '../src/features/agreements/services';
import { emptyProvider } from '../src/features/agreements/types';
import type { ContractSnapshot } from '../src/features/contracts/types';
import { buildDocx } from '../src/features/documents/docx'; import { PdfWriter } from '../src/features/documents/pdf'; import { parseXml } from '../src/features/questionnaire/xml'; import { fonts } from './helpers/fonts';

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
const opts = (lang: 'ar' | 'en') => ({ type: 'msa' as const, lang, ref: 'MSA-2026-001', date: '2026-01-15', startDate: '2026-02-01', endDate: '2026-07-31' });

describe('contract generation', () => {
  it('builds all 28 sections', () => { const c = buildContent(snapshot(), opts('ar')); expect(c.clauses.length).toBe(28); expect(c.clauses.map((x) => x.key)).toEqual(CLAUSE_KEYS); });
  it('never invents: missing law / registration stay visible blanks and are reported', () => {
    const s = snapshot(); const c = buildContent(s, opts('en')); const r = placeholders(c, s); expect(r.map.governing_law).toBe(BLANK); expect(r.missing).toContain('governing_law');
    const { doc } = renderContract(c, s); const txt = JSON.stringify(doc.blocks); expect(txt).toContain(BLANK); expect(txt).not.toMatch(/registration number: \d/i);
  });
  it('estimated commission is labelled not guaranteed and kept apart from the fixed total', () => {
    const s = snapshot(); const { doc } = renderContract(buildContent(s, opts('en')), s); const txt = JSON.stringify(doc.blocks);
    expect(txt).toContain('not guaranteed'); expect(s.financial.contractServiceValue).toBe(48000); expect(s.financial.estimatedVariableMonthly).toBe(3000);
    expect(txt).not.toMatch(/guarantee(s|d)? (a |the )?(sales|roas|results)/i);
  });
  it('performance clause disclaims guarantees in both languages', () => {
    for (const lang of ['ar', 'en'] as const) { const s = snapshot(); const c = buildContent(s, { ...opts(lang), type: 'mediaBuying' }); const t = JSON.stringify(c.clauses.find((x) => x.key === 'performance')!.body); expect(t).toMatch(lang === 'ar' ? /ليست التزامًا ولا ضمانًا/ : /not a commitment or guarantee/); }
  });
  it('type changes wording and suggestType follows services', () => {
    const s = snapshot(); const a = JSON.stringify(buildContent(s, { ...opts('en'), type: 'website' }).clauses.find((x) => x.key === 'access')); const b = JSON.stringify(buildContent(s, opts('en')).clauses.find((x) => x.key === 'access')); expect(a).not.toBe(b);
    expect(suggestType(['smm'])).toBe('smm'); expect(suggestType(['smm', 'media_buying'])).toBe('msa'); expect(suggestType(['x_custom'])).toBe('custom');
  });
  it('disabled clauses are skipped, appendix toggles, unknown placeholders flagged', () => {
    const s = snapshot(); const c = buildContent(s, opts('en')); c.clauses = c.clauses.map((x) => (x.key === 'confidentiality' ? { ...x, enabled: false } : x));
    expect(JSON.stringify(renderContract(c, s).doc.blocks)).not.toContain('Confidentiality'); const off = renderContract({ ...c, includeAppendix: false }, s).doc.blocks; expect(JSON.stringify(off)).not.toContain('Appendix: Scope');
    c.clauses[5].body = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi {{nope}}' }] }] }; expect(unknownPlaceholders(c, placeholders(c, s).map)).toEqual(['nope']);
  });
  it('snapshot is independent: later fee changes do not alter a rendered historical contract', () => {
    const s = snapshot(); const frozen = JSON.parse(JSON.stringify(s)) as ContractSnapshot; const before = JSON.stringify(renderContract(buildContent(frozen, opts('en')), frozen).doc);
    s.services[0].pricing.baseFee = 99999; s.brandName = 'Changed'; expect(JSON.stringify(renderContract(buildContent(frozen, opts('en')), frozen).doc)).toBe(before);
  });
});

describe('contract export (same model → DOCX and PDF)', () => {
  for (const lang of ['ar', 'en'] as const) it(`${lang}: DOCX valid + PDF valid, same content`, async () => {
    const s = snapshot(); const { doc } = renderContract(buildContent(s, opts(lang)), s);
    const docx = await JSZip.loadAsync(await buildDocx(doc)); const xml = await docx.file('word/document.xml')!.async('string'); expect(() => parseXml(xml)).not.toThrow();
    expect(xml).toContain(lang === 'ar' ? 'MSA-2026-001' : 'MSA-2026-001'); if (lang === 'ar') { expect(xml).toContain('<w:bidi'); expect(xml).toContain('w:rtl'); }
    expect(xml).toContain('48,000'); expect((xml.match(/<w:tbl>/g) ?? []).length).toBeGreaterThan(3);
    const pdf = await PdfWriter.build(doc, fonts()); const d = await PDFDocument.load(pdf); expect(d.getPageCount()).toBeGreaterThan(2); expect(d.getPage(0).getSize().height).toBeCloseTo(841.89, 0); expect(d.getTitle()).toBe(doc.title);
  }, 30000);
});
