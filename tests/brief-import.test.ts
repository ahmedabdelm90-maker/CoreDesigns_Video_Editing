import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { COLLECTIONS } from '../src/types';
import type { DB } from '../src/repositories';
import { extractDocument, validateFile } from '../src/features/brief-import/extraction';
import { runAnalysis } from '../src/features/brief-import/analysis/pipeline';
import { parseMoney, parseRange, sameName } from '../src/features/brief-import/analysis/dictionary';
import { commitImport, rollbackImport, bulkAcceptable } from '../src/features/brief-import/merge';
import { analyzeRemote } from '../src/features/brief-import/analysis/remote';
import { questionnaireText } from '../src/features/brief-import/gaps';
import { fixVisualArabic } from '../src/features/brief-import/extraction/pdf';
import { mergeEntities, splitEntity, chooseAlt } from '../src/features/brief-import/edit';
import type { ExtractedDoc, Proposal } from '../src/features/brief-import/types';

const dir = new URL('./fixtures/import/', import.meta.url);
const load = async (name: string, id = 'd1'): Promise<ExtractedDoc> => { const b = readFileSync(new URL(name, dir)); return extractDocument(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), { id, name, size: b.length, category: 'brief' }); };
const emptyDb = (): DB => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB;
const run = (docs: ExtractedDoc[], db = emptyDb()) => runAnalysis(docs, db, 'c1', () => {});
const val = (ps: Proposal[], eid: string, f: string) => ps.find((p) => p.entityId === eid && p.fieldId === f);

describe('extraction', () => {
  it('reads Word headings, paragraphs and lists', async () => {
    const d = await load('brief-en.docx');
    expect(d.status).toBe('ok'); expect(d.blocks.some((b) => b.kind === 'heading' && b.text === 'Milano Sofa')).toBe(true);
    expect(d.blocks.find((b) => b.text.startsWith('Price: 18,500'))?.ref.paragraph).toBeGreaterThan(0);
  });
  it('reads multi-sheet Excel keeping sheet names and row numbers', async () => {
    const d = await load('price-list.xlsx');
    expect(d.sheets).toEqual(['Products', 'Services', 'Competitors']);
    const t = d.tables[0]; expect(t.headers.slice(0, 4)).toEqual(['Product', 'Category', 'Price', 'Cost']); expect(t.rowNums).toEqual([2, 3, 4]);
  });
  it('reads CSV and TXT', async () => { expect((await load('catalog.csv')).tables[0].rows.length).toBe(2); expect((await load('notes.txt')).blocks.length).toBeGreaterThan(3); });
  it('reports legacy/unsupported formats honestly', async () => {
    const d = await load('legacy.doc'); expect(d.status).toBe('unsupported'); expect(d.message).toBe('legacy');
    expect(validateFile('x.exe', 10, new Uint8Array([77])).ok).toBe(false);
  });
  it('rejects wrong signatures and empty/oversized files', () => {
    const fake = readFileSync(new URL('fake.pdf', dir));
    expect(validateFile('fake.pdf', fake.length, new Uint8Array(fake))).toMatchObject({ ok: false, reason: 'signature' });
    expect(validateFile('a.pdf', 0, new Uint8Array())).toMatchObject({ reason: 'empty' });
    expect(validateFile('a.xlsx', 99 * 1024 * 1024, new Uint8Array([80, 75]))).toMatchObject({ reason: 'size' });
  });
});

describe('number parsing', () => {
  it('keeps numbers and currencies, never turns missing into zero', () => {
    expect(parseMoney('18,500 EGP')).toEqual({ value: 18500, currency: 'EGP' }); expect(parseMoney('٤٢٬٠٠٠ جنيه')).toEqual({ value: 42000, currency: 'EGP' });
    expect(parseMoney('on request')).toBeNull(); expect(parseRange('5,000 - 20,000 EGP')?.max.value).toBe(20000); expect(parseMoney('5 kg')?.value).toBe(5);
  });
  it('detects duplicate names without merging different variants', () => { expect(sameName('Milano Sofa', 'sofa  milano')).toBe(true); expect(sameName('Sofa 2-seater', 'Sofa 3-seater')).toBe(false); });
});

describe('analysis (rule-based)', () => {
  it('detects independent offers with their own price/cost — no shared price range', async () => {
    const r = await run([await load('brief-en.docx')]);
    const offers = r.entities.filter((e) => e.entityType === 'offer'); expect(offers.map((o) => o.name)).toEqual(['Milano Sofa', 'Interior Design Consultation']);
    const [sofa, svc] = offers;
    expect(val(r.proposals, sofa.id, 'fixedPrice')?.proposedValue).toBe(18500); expect(val(r.proposals, sofa.id, 'unitCost')?.proposedValue).toBe(11000);
    expect(val(r.proposals, svc.id, 'minPrice')?.proposedValue).toBe(5000); expect(val(r.proposals, svc.id, 'maxPrice')?.proposedValue).toBe(20000);
    expect(val(r.proposals, svc.id, 'unitCost')).toBeUndefined(); expect(val(r.proposals, svc.id, 'fixedPrice')).toBeUndefined();
    expect(val(r.proposals, sofa.id, 'objections')?.proposedValue).toEqual(['Price is higher than IKEA']);
  });
  it('keeps source reference + excerpt on every proposal; business fields map to the brief schema', async () => {
    const r = await run([await load('brief-en.docx')]);
    expect(r.proposals.every((p) => p.source.excerpt && p.source.docId === 'd1')).toBe(true);
    expect(val(r.proposals, 'business', 'tone')?.proposedValue).toBe('Warm, confident and practical');
    expect(val(r.proposals, 'business', 'objectives')?.proposedValue).toEqual(['Increase online orders by 40% this year', 'Launch a corporate fit-out offer']);
    expect(r.entities.some((e) => e.entityType === 'competitor' && e.name === 'Hatem Furniture')).toBe(true); expect(r.entities.some((e) => e.entityType === 'audience' && e.name === 'Young families')).toBe(true);
  });
  it('reads Arabic briefs with Arabic digits', async () => {
    const r = await run([await load('brief-ar.docx')]); const o = r.entities.find((e) => e.entityType === 'offer')!;
    expect(o.name).toBe('غرفة نوم كلاسيك'); expect(val(r.proposals, o.id, 'fixedPrice')?.proposedValue).toBe(42000); expect(val(r.proposals, o.id, 'unitCost')?.proposedValue).toBe(28000);
    expect(val(r.proposals, o.id, 'objections')?.proposedValue).toEqual(['السعر مرتفع', 'مدة التسليم طويلة']);
  });
  it('Excel rows keep product ↔ price ↔ cost with cell refs; empty price stays missing', async () => {
    const r = await run([await load('price-list.xlsx')]);
    const sofa = r.entities.find((e) => e.name === 'Milano Sofa')!; const p = val(r.proposals, sofa.id, 'fixedPrice')!;
    expect(p.proposedValue).toBe(18500); expect(p.source).toMatchObject({ sheet: 'Products', cell: 'C2' }); expect(val(r.proposals, sofa.id, 'unitCost')?.source.cell).toBe('D2');
    const atlas = r.entities.find((e) => e.name === 'Atlas Wardrobe')!; expect(val(r.proposals, atlas.id, 'fixedPrice')).toBeUndefined(); expect(val(r.proposals, atlas.id, 'unitCost')?.proposedValue).toBe(7400);
    const svc = r.entities.find((e) => e.name === 'Corporate Fit-out')!; expect(val(r.proposals, svc.id, 'pricingModel')?.proposedValue).toBe('quotation'); expect(val(r.proposals, svc.id, 'pricingModel')?.status).toBe('inferred');
    expect(val(r.proposals, sofa.id, 'kind')).toMatchObject({ proposedValue: 'product', status: 'inferred', requiresReview: true }); // kind inferred from the sheet name, flagged for review
    expect(r.entities.some((e) => e.entityType === 'competitor')).toBe(true);
  });
  it('Q&A sheet maps rows to business fields', async () => {
    const r = await run([await load('qa-sheet.xlsx')]); expect(val(r.proposals, 'business', 'overview')?.source).toMatchObject({ sheet: 'Brief', cell: 'B2' }); expect(val(r.proposals, 'business', 'objectives')?.proposedValue).toEqual(['Grow online sales', 'Open a showroom']);
  });
  it('combines documents: de-duplicates one offer and flags a price conflict instead of picking one', async () => {
    const r = await run([await load('brief-en.docx', 'd1'), await load('catalog.csv', 'd2')]);
    const sofas = r.entities.filter((e) => e.name === 'Milano Sofa'); expect(sofas).toHaveLength(1);
    const p = val(r.proposals, sofas[0].id, 'fixedPrice')!; expect(p.status).toBe('conflicting'); expect(p.requiresReview).toBe(true); expect(p.alternatives.map((a) => a.value).sort()).toEqual([18500, 19900]);
    expect(val(r.proposals, sofas[0].id, 'unitCost')?.status).toBe('directly'); // same cost in both → corroborated
    expect(r.entities.find((e) => e.name === 'Milano Sofa')?.sourceDocIds.sort()).toEqual(['d1', 'd2']);
  });
  it('treats instructions inside documents as data: flagged, never executed', async () => {
    const d = await load('notes.txt'); expect(d.blocks.some((b) => b.flagged)).toBe(true);
    const r = await run([d]); expect(r.warnings.some((w) => w.startsWith('injection:'))).toBe(true);
    expect(r.proposals.some((p) => p.proposedValue === 1)).toBe(false);
  });
  it('does not invent: an empty document yields no proposals; a scanned/unreadable one is not used', async () => {
    const r = await run([{ id: 'x', name: 'scan.pdf', ext: 'pdf', size: 1, category: 'brief', status: 'scanned', blocks: [], tables: [], warnings: [] }]); expect(r.proposals).toHaveLength(0);
  });
  it('drops proposals identical to what is already saved and marks differing values as conflicting with the saved answer', async () => {
    const db = emptyDb(); db.businessProfiles = [{ id: 'bp1', clientId: 'c1', tone: 'Warm, confident and practical', overview: 'Something else entirely', createdAt: '', updatedAt: '' }];
    const r = await run([await load('brief-en.docx')], db);
    expect(val(r.proposals, 'business', 'tone')).toBeUndefined(); expect(r.alreadyKnown).toBeGreaterThan(0);
    expect(val(r.proposals, 'business', 'overview')?.status).toBe('conflicting');
  });
  it('matches existing offers instead of duplicating them', async () => {
    const db = emptyDb(); db.offers = [{ id: 'o1', clientId: 'c1', name: 'Milano Sofa', createdAt: '', updatedAt: '' }, { id: 'o2', clientId: 'other', name: 'Interior Design Consultation', createdAt: '', updatedAt: '' }];
    const r = await run([await load('brief-en.docx')], db);
    expect(r.entities.find((e) => e.name === 'Milano Sofa')).toMatchObject({ matchId: 'o1', action: 'merge' }); expect(r.entities.find((e) => e.name === 'Interior Design Consultation')).toMatchObject({ matchId: undefined, action: 'create' }); // other client's record never matched
  });
  it('gap analysis asks only about what is missing and never repeats answered fields', async () => {
    const r = await run([await load('brief-en.docx')]);
    expect(r.gaps.some((q) => q.fieldId === 'tone')).toBe(false); expect(r.gaps.some((q) => q.entityType === 'offer' && q.fieldId === 'fixedPrice')).toBe(false);
    expect(r.gaps.some((q) => q.fieldId === 'overview' && q.entityType === 'business')).toBe(false);
    expect(r.gaps.some((q) => q.fieldId === 'model')).toBe(true);
    const txt = questionnaireText(r.gaps, 'ar'); expect(txt).toContain('1.'); expect(questionnaireText(r.gaps, 'en', '', { whatsapp: true })).toContain('*');
  });
});

describe('commit / merge modes / rollback', () => {
  const accept = (ps: Proposal[]) => ps.map((p) => ({ ...p, decision: 'accepted' as const }));
  it('fill mode never overwrites; review mode overwrites only accepted; rollback restores', async () => {
    const db = emptyDb(); db.businessProfiles = [{ id: 'bp1', clientId: 'c1', tone: 'Formal', createdAt: '', updatedAt: '' }];
    const r = await run([await load('brief-en.docx')], db); const props = accept(r.proposals);
    const f = commitImport(db, { clientId: 'c1', mode: 'fill', entities: r.entities, proposals: props, importId: 'i1' });
    expect(f.db.businessProfiles[0].tone).toBe('Formal'); expect(f.db.businessProfiles[0].usp).toBe('Every piece is built to order in 14 days'); expect(f.db.offers).toHaveLength(2); expect(f.skipped.some((s) => s.reason === 'existing')).toBe(true);
    const sofa = f.db.offers.find((o) => o.name === 'Milano Sofa')!; expect(sofa).toMatchObject({ fixedPrice: 18500, unitCost: 11000, pricingModel: 'fixed', importId: 'i1' }); expect(f.db.offerCategories.map((c) => c.name)).toContain('Living room'); expect(sofa.categoryId).toBeTruthy();
    const rv = commitImport(db, { clientId: 'c1', mode: 'review', entities: r.entities, proposals: props, importId: 'i2' }); expect(rv.db.businessProfiles[0].tone).toBe('Warm, confident and practical');
    const rb = rollbackImport(f.db, f.log); expect(rb.db.offers).toHaveLength(0); expect(rb.db.businessProfiles[0].usp).toBe(''); expect(rb.db.businessProfiles[0].tone).toBe('Formal'); expect(rb.db.offerCategories).toHaveLength(0);
  });
  it('rollback keeps records the user edited after the import', async () => {
    const r = await run([await load('brief-en.docx')]); const f = commitImport(emptyDb(), { clientId: 'c1', mode: 'fill', entities: r.entities, proposals: accept(r.proposals), importId: 'i1' });
    const edited = { ...f.db, offers: f.db.offers.map((o) => (o.name === 'Milano Sofa' ? { ...o, fixedPrice: 17000 } : o)) } as DB;
    const rb = rollbackImport(edited, f.log); expect(rb.db.offers.map((o) => o.name)).toEqual(['Milano Sofa']); expect(rb.kept.length).toBeGreaterThan(0);
  });
  it('only accepted proposals are written; skipped entities and unselected sections are excluded', async () => {
    const r = await run([await load('brief-en.docx')]);
    const none = commitImport(emptyDb(), { clientId: 'c1', mode: 'fill', entities: r.entities, proposals: r.proposals, importId: 'i' }); expect(none.applied).toBe(0); expect(none.db.offers).toHaveLength(0);
    const sel = commitImport(emptyDb(), { clientId: 'c1', mode: 'selected', selectedSections: ['offers'], entities: r.entities, proposals: accept(r.proposals), importId: 'i' }); expect(sel.db.offers).toHaveLength(2); expect(sel.db.businessProfiles).toHaveLength(0);
    const skip = commitImport(emptyDb(), { clientId: 'c1', mode: 'fill', entities: r.entities.map((e) => (e.name === 'Milano Sofa' ? { ...e, action: 'skip' as const } : e)), proposals: accept(r.proposals), importId: 'i' }); expect(skip.db.offers.map((o) => o.name)).toEqual(['Interior Design Consultation']);
  });
  it('merging into an existing offer fills only empty fields and never creates a duplicate', async () => {
    const db = emptyDb(); db.offers = [{ id: 'o1', clientId: 'c1', name: 'Milano Sofa', fixedPrice: 17000, createdAt: '', updatedAt: '' }];
    const r = await run([await load('brief-en.docx')], db);
    const f = commitImport(db, { clientId: 'c1', mode: 'fill', entities: r.entities, proposals: accept(r.proposals), importId: 'i' });
    expect(f.db.offers.filter((o) => o.name === 'Milano Sofa')).toHaveLength(1); expect(f.db.offers.find((o) => o.id === 'o1')).toMatchObject({ fixedPrice: 17000, unitCost: 11000 });
  });
  it('bulk-accept excludes conflicts, review items and anything that would replace saved data', async () => {
    const db = emptyDb(); db.businessProfiles = [{ id: 'bp1', clientId: 'c1', overview: 'Existing', createdAt: '', updatedAt: '' }];
    const r = await run([await load('brief-en.docx')], db);
    const ov = val(r.proposals, 'business', 'overview')!; expect(bulkAcceptable(db, 'c1', r.entities, ov)).toBe(false); expect(bulkAcceptable(db, 'c1', r.entities, val(r.proposals, 'business', 'tone')!)).toBe(true);
  });
});

describe('remote provider (server-side)', () => {
  it('validates responses with the schema and counts invalid chunks as failed', async () => {
    const d = await load('notes.txt'); let n = 0;
    const fetcher = (async () => ({ ok: true, json: async () => (n++ === 0 ? { entities: [], proposals: [{ entityType: 'business', entityId: 'business', fieldId: 'tone', proposedValue: 'Warm', source: { docId: 'd1', excerpt: 'Tone of voice: Warm' }, status: 'directly' }] } : { bogus: true }) })) as unknown as typeof fetch;
    const out = await analyzeRemote([d], { clientId: 'c1', fetcher, endpoint: 'https://example.test/analyze' }); expect(out.results.length + out.failed).toBeGreaterThan(0); expect(out.results[0].proposals[0].fieldId).toBe('tone');
  });
});

describe('PDF Arabic + headingless documents + review edits', () => {
  it('restores logical order of shaped visual-order Arabic and keeps number runs', () => {
    expect(fixVisualArabic('ﺔﻛﺮﺸﻟا ﻒﻳﺮﺑ')).toBe('بريف الشركة'); expect(fixVisualArabic('plain text 123')).toBe('plain text 123');
  });
  it('starts a record from a plain title line (no heading styles) followed by label lines', async () => {
    const doc: ExtractedDoc = { id: 'd1', name: 'x.pdf', ext: 'pdf', size: 1, category: 'brief', status: 'ok', warnings: [], tables: [], blocks: ['Products', 'Atlas Wardrobe', 'Price: 14,200 EGP', 'Cost: 7,400 EGP', 'Cedar Shelf', 'Price: 4,200 EGP'].map((text, i) => ({ id: `b${i}`, kind: i === 0 ? 'heading' as const : 'paragraph' as const, level: 1, text, ref: { page: 1, paragraph: i + 1 } })) };
    const r = await run([doc]); expect(r.entities.map((e) => e.name)).toEqual(['Atlas Wardrobe', 'Cedar Shelf']); expect(val(r.proposals, r.entities[1].id, 'fixedPrice')?.proposedValue).toBe(4200); expect(val(r.proposals, r.entities[1].id, 'unitCost')).toBeUndefined();
  });
  it('merging two proposed records unions lists and turns differing scalars into a conflict; split copies', async () => {
    const r = await run([await load('brief-en.docx'), await load('catalog.csv', 'd2')]); const s0 = { entities: r.entities, proposals: r.proposals };
    const cedar = r.entities.find((e) => e.name === 'Cedar Bookshelf')!; const sofa = r.entities.find((e) => e.name === 'Milano Sofa')!;
    const m = mergeEntities(s0, cedar.id, sofa.id); expect(m.entities.some((e) => e.id === cedar.id)).toBe(false); expect(val(m.proposals, sofa.id, 'unitCost')?.status).toBe('conflicting');
    const sp = splitEntity(s0, sofa.id); expect(sp.entities.length).toBe(s0.entities.length + 1);
    const pc = val(r.proposals, sofa.id, 'fixedPrice')!; const ch = chooseAlt(s0, pc.id, pc.alternatives[0]); expect(ch.proposals.find((p) => p.id === pc.id)).toMatchObject({ decision: 'accepted', edited: true });
  });
});

describe('business-level pricing extraction', () => {
  const doc = (lines: string[]): ExtractedDoc => ({ id: 'd1', name: 'b.txt', ext: 'txt', size: 1, category: 'brief', status: 'ok', warnings: [], tables: [], blocks: lines.map((text, i) => ({ id: `b${i}`, kind: 'paragraph' as const, text, ref: { paragraph: i + 1 } })) });
  it('Arabic range "من 30 ألف إلى 45 ألف جنيه": min/max/currency set, average NOT invented', async () => {
    const r = await run([doc(['نقدم ركنات وانتريهات جاهزة وعمولة، وتتراوح الأسعار من 30 ألف إلى 45 ألف جنيه.'])]);
    expect(val(r.proposals, 'business', 'minPrice')?.proposedValue).toBe(30000); expect(val(r.proposals, 'business', 'maxPrice')?.proposedValue).toBe(45000); expect(val(r.proposals, 'business', 'currency')?.proposedValue).toBe('EGP');
    expect(val(r.proposals, 'business', 'avgPrice')).toBeUndefined(); expect(r.proposals.some((p) => p.proposedValue === 37500)).toBe(false);
    expect(val(r.proposals, 'business', 'offerOverview')).toMatchObject({ proposedValue: 'ركنات وانتريهات جاهزة وعمولة', requiresReview: true });
    expect(r.gaps.some((q) => q.fieldId === 'avgPrice')).toBe(true); // user is asked for it
  });
  it('labelled min / max / stated average / currency / offering type are mapped', async () => {
    const r = await run([doc(['Minimum price: 4,200', 'Maximum price: 19,900', 'Average price: 11,000', 'Currency: SAR', 'What does the business offer: products and services'])]);
    const g = (f: string) => val(r.proposals, 'business', f)?.proposedValue; expect([g('minPrice'), g('maxPrice'), g('avgPrice'), g('currency'), g('offerModel')]).toEqual([4200, 19900, 11000, 'SAR', 'both']);
  });
  it('"Pricing: X – Y" fills min/max but never the average', async () => {
    const r = await run([doc(['Price range: 5,000 - 20,000 EGP'])]); expect(val(r.proposals, 'business', 'minPrice')?.proposedValue).toBe(5000); expect(val(r.proposals, 'business', 'avgPrice')).toBeUndefined();
  });
});
