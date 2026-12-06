/** Browser-side text extraction (PDF → per page, DOCX/MD → per heading section, TXT). Scanned PDFs have no text → error 'no_text'. */
export interface Part { page?: number; section?: string; text: string }
export interface Extracted { parts: Part[]; pageCount: number | null; language: 'ar' | 'en' | null }
export const ACCEPT = '.pdf,.docx,.txt,.md,.markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown';
export const MAX_BATCH_CHARS = 120_000;

export type Kind = 'pdf' | 'docx' | 'txt' | 'md';
export const kindOf = (name: string): Kind | null => { const e = name.toLowerCase().split('.').pop(); return e === 'pdf' ? 'pdf' : e === 'docx' ? 'docx' : e === 'txt' ? 'txt' : e === 'md' || e === 'markdown' ? 'md' : null; };

export function detectLanguage(text: string): 'ar' | 'en' | null {
  const sample = text.slice(0, 5000); const ar = (sample.match(/[؀-ۿ]/g) ?? []).length; const en = (sample.match(/[A-Za-z]/g) ?? []).length;
  return ar + en < 20 ? null : ar >= en ? 'ar' : 'en';
}

export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', buf); return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Markdown / plain text: split on headings so each part carries its section path. */
export function extractMarkdown(text: string, isMd: boolean): Part[] {
  if (!isMd) return [{ text }];
  const parts: Part[] = []; const stack: string[] = []; let buf: string[] = [];
  const flush = () => { const t = buf.join('\n').trim(); if (t) parts.push({ section: stack.join(' › ') || undefined, text: t }); buf = []; };
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const m = /^(#{1,6})\s+(.*)$/.exec(line);
    if (m) { flush(); const lvl = m[1].length; stack.length = Math.min(stack.length, lvl - 1); stack[lvl - 1] = m[2].trim(); for (let i = 0; i < stack.length; i++) if (stack[i] == null) stack[i] = ''; }
    else buf.push(line);
  }
  flush(); return parts;
}

import { normalizeArabicPdfText } from './arabicPdf';

async function extractPdf(buf: ArrayBuffer): Promise<{ parts: Part[]; pageCount: number }> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default; pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise; const parts: Part[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p); const tc = await page.getTextContent();
    // pdf.js already emits the spaces it finds as their own items; adding one per item would split per-glyph PDFs letter by letter.
    const raw = tc.items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : '') : '')).join('').replace(/[ \t]+\n/g, '\n').replace(/[ ]{2,}/g, ' ').trim();
    const text = normalizeArabicPdfText(raw);
    if (text) parts.push({ page: p, text });
  }
  return { parts, pageCount: doc.numPages };
}

async function extractDocx(buf: ArrayBuffer): Promise<Part[]> {
  const mammoth = await import('mammoth');
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: buf });
  const dom = new DOMParser().parseFromString(html, 'text/html'); const parts: Part[] = []; const stack: string[] = []; let buf2: string[] = [];
  const flush = () => { const t = buf2.join('\n').trim(); if (t) parts.push({ section: stack.filter(Boolean).join(' › ') || undefined, text: t }); buf2 = []; };
  for (const el of Array.from(dom.body.children)) {
    const m = /^H([1-6])$/.exec(el.tagName);
    if (m) { flush(); const lvl = Number(m[1]); stack.length = Math.min(stack.length, lvl - 1); stack[lvl - 1] = (el.textContent ?? '').trim(); }
    else if (el.tagName === 'TABLE') buf2.push(Array.from(el.querySelectorAll('tr')).map((tr) => Array.from(tr.children).map((c) => (c.textContent ?? '').trim()).join(' | ')).join('\n'));
    else buf2.push((el.textContent ?? '').trim());
  }
  flush(); return parts;
}

export async function extractFile(file: File): Promise<Extracted> {
  const kind = kindOf(file.name); if (!kind) throw new Error('unsupported_type');
  let parts: Part[] = []; let pageCount: number | null = null;
  if (kind === 'pdf') { const r = await extractPdf(await file.arrayBuffer()); parts = r.parts; pageCount = r.pageCount; }
  else if (kind === 'docx') parts = await extractDocx(await file.arrayBuffer());
  else parts = extractMarkdown(await file.text(), kind === 'md');
  const total = parts.reduce((n, p) => n + p.text.length, 0);
  if (total < 20) throw new Error('no_text');
  return { parts, pageCount, language: detectLanguage(parts.map((p) => p.text).join(' ')) };
}

/** Groups parts into upload batches (kept under the server's per-request cap); splits oversized parts. */
export function toBatches(parts: Part[], max = MAX_BATCH_CHARS): Part[][] {
  const out: Part[][] = []; let cur: Part[] = []; let size = 0;
  for (const p of parts) {
    for (let i = 0; i < p.text.length || i === 0; i += max) {
      const piece = { ...p, text: p.text.slice(i, i + max) }; if (!piece.text.trim()) continue;
      if (size + piece.text.length > max && cur.length) { out.push(cur); cur = []; size = 0; }
      cur.push(piece); size += piece.text.length;
    }
  }
  if (cur.length) out.push(cur); return out;
}
