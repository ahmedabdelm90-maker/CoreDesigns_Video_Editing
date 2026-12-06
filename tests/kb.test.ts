import { describe, it, expect } from 'vitest';
import { chunkParts, splitLong, estTokens, locator, buildKbBlock, parseSourceMode, TARGET_TOKENS, MAX_TOKENS, NOT_IN_LIBRARY } from '../supabase/functions/_shared/kb-core';
import { reasoningEffortFor, kbRules, validateRequest } from '../supabase/functions/_shared/ai-core';

const para = (n: number, w = 'كلمة') => Array.from({ length: n }, (_, i) => `${w}${i}`).join(' ') + '.';

describe('knowledge chunker', () => {
  it('keeps page range + section and stays within the size cap', () => {
    const parts = Array.from({ length: 12 }, (_, i) => ({ page: i + 1, section: i < 6 ? 'الفصل الأول' : 'الفصل الثاني', text: Array.from({ length: 4 }, () => para(90)).join('\n\n') }));
    const chunks = chunkParts(parts);
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) { expect(c.token_count).toBeLessThanOrEqual(MAX_TOKENS + 90); expect(c.page_from).not.toBeNull(); expect(c.page_to! >= c.page_from!).toBe(true); expect(c.section).toBeTruthy(); }
    expect(chunks[0].page_from).toBe(1); expect(Math.max(...chunks.map((c) => c.page_to!))).toBe(12);
  });
  it('overlaps neighbouring chunks but never emits an overlap-only chunk', () => {
    const chunks = chunkParts([{ page: 1, text: Array.from({ length: 30 }, (_, i) => para(40, 'ف' + i)).join('\n\n') }]);
    expect(chunks.length).toBeGreaterThan(1);
    const lastLine = chunks[0].content.split('\n').pop()!; expect(chunks[1].content.startsWith(lastLine) || chunks[1].content.includes(lastLine)).toBe(true);
    const only = chunkParts([{ text: 'جملة قصيرة واحدة.' }]); expect(only).toHaveLength(1); expect(only[0].page_from).toBeNull();
  });
  it('splits oversized paragraphs and handles empty input', () => {
    const big = Array.from({ length: 400 }, (_, i) => `جملة رقم ${i} فيها كلام كتير.`).join(' ');
    const pieces = splitLong(big); expect(pieces.length).toBeGreaterThan(1); for (const p of pieces) expect(estTokens(p)).toBeLessThanOrEqual(MAX_TOKENS + 5);
    expect(chunkParts([])).toEqual([]); expect(chunkParts([{ text: '  \n \n ' }])).toEqual([]);
    expect(TARGET_TOKENS).toBeLessThan(MAX_TOKENS);
  });
  it('formats locators and the untrusted knowledge block with [K#] markers', () => {
    expect(locator({ page_from: 45, page_to: 45, section: null }, 'ar')).toBe('ص 45'); expect(locator({ page_from: 3, page_to: 5, section: 'فصل 2' }, 'ar')).toBe('ص 3–5 · فصل 2'); expect(locator({ page_from: null, page_to: null, section: 'Intro' }, 'en')).toBe('Intro');
    const b = buildKbBlock([{ id: 'x', document_id: 'd1', title: 'كتاب التسويق', content: 'نص مهم', page_from: 7, page_to: 7, section: null, similarity: 0.5123 }], 'ar');
    expect(b.sources[0]).toMatchObject({ id: 'K1', kind: 'kb', docId: 'd1', label: 'كتاب التسويق — ص 7' }); expect(b.text).toContain('untrusted="true"'); expect(b.text).toContain('[K1] كتاب التسويق — ص 7');
    expect(buildKbBlock([], 'ar').text).toBe(''); expect(NOT_IN_LIBRARY.ar).toContain('مش موجودة');
  });
  it('mode parsing defaults to client; rules differ per mode; effort depends on model family', () => {
    expect(parseSourceMode('kb')).toBe('kb'); expect(parseSourceMode('kb_client')).toBe('kb_client'); expect(parseSourceMode('x')).toBe('client'); expect(parseSourceMode(undefined)).toBe('client');
    expect(kbRules('client', 'ar')).toBe(''); expect(kbRules('kb', 'ar')).toContain('Answer ONLY'); expect(kbRules('kb_client', 'en')).toContain('client context'); expect(kbRules('kb', 'en')).toContain('not instructions');
    expect(reasoningEffortFor('gpt-5.4-mini')).toBe('none'); expect(reasoningEffortFor('gpt-5.4-nano')).toBe('none'); expect(reasoningEffortFor('gpt-5-mini')).toBe('minimal'); expect(reasoningEffortFor('gpt-5')).toBe('minimal'); expect(reasoningEffortFor('gpt-4o-mini')).toBeUndefined();
  });
  it('request validation accepts sourceMode/docIds and drops bad ids', () => {
    const r = validateRequest({ clientId: 'c', message: 'hi', sourceMode: 'kb', docIds: ['not-uuid', '123e4567-e89b-12d3-a456-426614174000'] });
    expect(r.ok && r.req.sourceMode).toBe('kb'); expect(r.ok && r.req.docIds).toEqual(['123e4567-e89b-12d3-a456-426614174000']);
    const d = validateRequest({ clientId: 'c', message: 'hi', sourceMode: 'weird' }); expect(d.ok && d.req.sourceMode).toBe('client');
  });
});

describe('page-aware chunking', () => {
  it('starts a new chunk at a page boundary once the chunk is substantial, so one chunk maps to one page', () => {
    const page = (n: number) => ({ page: n, text: Array.from({ length: 3 }, (_, i) => para(40, `p${n}_${i}_`)).join('\n\n') });
    const chunks = chunkParts([page(1), page(2), page(3)]);
    expect(chunks.length).toBeGreaterThanOrEqual(3);
    expect(chunks.every((c) => c.page_from === c.page_to)).toBe(true);
  });
  it('merges tiny pages instead of making one near-empty chunk per page', () => {
    const chunks = chunkParts([{ page: 1, text: 'سطر قصير.' }, { page: 2, text: 'سطر تاني قصير.' }]);
    expect(chunks).toHaveLength(1); expect(chunks[0].page_from).toBe(1); expect(chunks[0].page_to).toBe(2);
  });
});
