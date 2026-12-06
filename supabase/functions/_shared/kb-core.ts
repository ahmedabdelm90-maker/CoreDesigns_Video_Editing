// Pure knowledge-base logic (no Deno globals → unit-tested with vitest).

export interface Part { page?: number; section?: string; text: string }
export interface Chunk { content: string; page_from: number | null; page_to: number | null; section: string | null; token_count: number }

export const EMBED_MODEL = 'text-embedding-3-small';
export const EMBED_DIMS = 1536;
export const TARGET_TOKENS = 600;     // chunk size
export const OVERLAP_TOKENS = 80;     // carried from the previous chunk
export const PAGE_BREAK_TOKENS = 150;
export const MAX_TOKENS = 800;        // hard cap per chunk
export const MAX_BATCH_CHARS = 150_000;
export const MAX_CHUNKS_PER_DOC = 3000;

/** Rough token estimate that is safe for Arabic (≈3 chars/token) and Latin text. */
export const estTokens = (s: string) => Math.ceil(s.length / 3);

/** Splits a long paragraph on sentence boundaries, then hard-splits anything still too long. */
export function splitLong(text: string, maxTokens = MAX_TOKENS): string[] {
  if (estTokens(text) <= maxTokens) return [text];
  const sentences = text.split(/(?<=[.!?؟؛。\n])\s+/u).filter(Boolean);
  const out: string[] = []; let cur = '';
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  for (const s of sentences) {
    if (estTokens(s) > maxTokens) { push(); const step = maxTokens * 3; for (let i = 0; i < s.length; i += step) out.push(s.slice(i, i + step).trim()); continue; }
    if (estTokens(cur + ' ' + s) > maxTokens) push();
    cur += (cur ? ' ' : '') + s;
  }
  push(); return out.filter(Boolean);
}

/** Chunks parts into ~600-token pieces on paragraph boundaries, keeping page range + section, with small overlap. */
export function chunkParts(parts: Part[]): Chunk[] {
  type Unit = { text: string; page?: number; section?: string };
  const units: Unit[] = [];
  for (const p of parts) for (const para of p.text.replace(/\r/g, '').split(/\n\s*\n|\n/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean)) for (const piece of splitLong(para)) units.push({ text: piece, page: p.page, section: p.section });
  const chunks: Chunk[] = []; let cur: Unit[] = []; let tokens = 0; let fresh = 0; // fresh = units not yet emitted in any chunk
  const flush = () => {
    if (!cur.length) return;
    const content = cur.map((u) => u.text).join('\n');
    const pages = cur.map((u) => u.page).filter((x): x is number => x != null);
    const section = cur.find((u) => u.section)?.section ?? null;
    chunks.push({ content, page_from: pages.length ? Math.min(...pages) : null, page_to: pages.length ? Math.max(...pages) : null, section, token_count: estTokens(content) });
    // overlap: keep trailing units up to OVERLAP_TOKENS
    const keep: Unit[] = []; let t = 0;
    for (let i = cur.length - 1; i >= 0; i--) { const ut = estTokens(cur[i].text); if (t + ut > OVERLAP_TOKENS) break; keep.unshift(cur[i]); t += ut; }
    cur = keep; tokens = t;
  };
  let lastPage: number | undefined;
  for (const u of units) {
    const ut = estTokens(u.text);
    if (tokens + ut > TARGET_TOKENS && fresh > 0) { flush(); fresh = 0; }
    // a new page starts a new chunk once the current one is substantial, so a citation points to one page, not a range
    else if (fresh > 0 && u.page != null && lastPage != null && u.page !== lastPage && tokens >= PAGE_BREAK_TOKENS) { flush(); cur = []; tokens = 0; fresh = 0; }
    cur.push(u); tokens += ut; fresh++; lastPage = u.page ?? lastPage;
  }
  if (fresh > 0) flush(); // never emit a chunk that only repeats the overlap
  return chunks;
}

/** Human-readable location used in citations. */
export function locator(c: { page_from: number | null; page_to: number | null; section: string | null }, lang: 'ar' | 'en'): string {
  const parts: string[] = [];
  if (c.page_from != null) parts.push(c.page_to != null && c.page_to !== c.page_from ? (lang === 'ar' ? `ص ${c.page_from}–${c.page_to}` : `pp. ${c.page_from}–${c.page_to}`) : (lang === 'ar' ? `ص ${c.page_from}` : `p. ${c.page_from}`));
  if (c.section) parts.push(c.section);
  return parts.join(' · ');
}

export interface KbHit { id: string; document_id: string; title: string; content: string; page_from: number | null; page_to: number | null; section: string | null; similarity: number }

/** Builds the untrusted knowledge block + the source list shown to the user. */
export function buildKbBlock(hits: KbHit[], lang: 'ar' | 'en') {
  const sources = hits.map((h, i) => ({ id: `K${i + 1}`, label: `${h.title}${locator(h, lang) ? ' — ' + locator(h, lang) : ''}`, kind: 'kb', docId: h.document_id, excerpt: h.content.slice(0, 500), similarity: Math.round(h.similarity * 1000) / 1000 }));
  if (!hits.length) return { sources, text: '' };
  const body = hits.map((h, i) => `[K${i + 1}] ${sources[i].label}\n${h.content}`).join('\n\n---\n\n');
  return { sources, text: `<knowledge_base untrusted="true">\n${body}\n</knowledge_base>` };
}

export const NOT_IN_LIBRARY = { ar: 'المعلومة دي مش موجودة في المكتبة المعرفية (مفيش فقرات قريبة كفاية من سؤالك). جرّب تعيد صياغة السؤال، أو ارفع المصدر اللي فيه الإجابة.', en: 'This is not in the knowledge library (no passages were close enough to your question). Try rephrasing, or upload the source that contains the answer.' };
export const EMPTY_LIBRARY = { ar: 'المكتبة المعرفية فاضية — ارفع ملفات من صفحة "المكتبة المعرفية" الأول.', en: 'Your knowledge library is empty — upload files from the "Knowledge library" page first.' };

export type SourceMode = 'client' | 'kb' | 'kb_client';
export const parseSourceMode = (v: unknown): SourceMode => (v === 'kb' || v === 'kb_client' ? v : 'client');
