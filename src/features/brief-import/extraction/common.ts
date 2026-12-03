import type { Block, ExtractedDoc, SourceRef } from '../types';

/** Patterns that look like instructions aimed at an AI. Uploaded content is DATA — we never execute it; we flag it for the reviewer. */
const INJECTION = [/ignore (all |any )?(previous|prior|above) (instructions|prompts?)/i, /disregard (the )?(system|previous)/i, /you are now/i, /system prompt/i, /act as (an? )?(admin|system)/i, /تجاهل (كل )?(التعليمات|الأوامر)/, /تجاهل ما سبق/, /أنت الآن/, /تعليمات النظام/];
export const looksLikeInjection = (t: string) => INJECTION.some((r) => r.test(t));

export const blockId = (docId: string, n: number) => `${docId}:b${n}`;
export function makeBlock(docId: string, n: number, kind: Block['kind'], text: string, ref: SourceRef, level?: number): Block {
  const clean = text.replace(/\s+/g, ' ').trim();
  return { id: blockId(docId, n), kind, text: clean, ref, level, flagged: looksLikeInjection(clean) || undefined };
}
export const emptyDoc = (id: string, name: string, ext: string, size: number, category: ExtractedDoc['category']): ExtractedDoc =>
  ({ id, name, ext, size, category, status: 'ok', blocks: [], tables: [], warnings: [] });
/** Excel-style column letters: 0 → A */
export const colLetter = (i: number) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
