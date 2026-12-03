import type { Block, ExtractedDoc } from '../types';
import { emptyDoc, makeBlock } from './common';
import { getOcr } from './ocr';

interface Line { y: number; h: number; text: string; x: number }

/** PDF.js text extraction with line grouping and size-based heading detection. Detects scanned (image-only) PDFs. */
export async function extractPdf(buf: ArrayBuffer, meta: { id: string; name: string; size: number; category: ExtractedDoc['category'] }): Promise<ExtractedDoc> {
  const doc = emptyDoc(meta.id, meta.name, 'pdf', meta.size, meta.category);
  try {
    const pdfjs: any = await import('pdfjs-dist');
    if (typeof window !== 'undefined' && !pdfjs.GlobalWorkerOptions.workerSrc) {
      const url = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default as string;
      pdfjs.GlobalWorkerOptions.workerSrc = url;
    }
    const task = pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false, useSystemFonts: true });
    const pdf = await task.promise;
    doc.pages = pdf.numPages;
    let n = 0; let charCount = 0; let emptyPages = 0; let para = 0;
    const all: { page: number; lines: Line[] }[] = [];
    const sizes: number[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const lines: Line[] = [];
      for (const it of content.items as any[]) {
        if (!it.str || !it.str.trim()) continue;
        const y = Math.round(it.transform[5]); const h = Math.abs(it.transform[3]) || it.height || 10;
        const last = lines[lines.length - 1];
        if (last && Math.abs(last.y - y) < 2) last.text += (it.hasEOL ? ' ' : '') + (/^\s/.test(it.str) || /\s$/.test(last.text) ? '' : ' ') + it.str;
        else lines.push({ y, h, text: it.str, x: it.transform[4] });
        sizes.push(h);
      }
      const chars = lines.reduce((s, l) => s + l.text.length, 0);
      charCount += chars; if (chars < 15) emptyPages++;
      all.push({ page: p, lines });
    }
    // scanned: (almost) no text layer on most pages
    if (charCount < 40 * Math.max(1, pdf.numPages) * 0.25 || emptyPages / pdf.numPages > 0.8) {
      const ocr = getOcr();
      if (!ocr) { doc.status = 'scanned'; doc.message = 'scanned'; return doc; }
      for (let p = 1; p <= pdf.numPages; p++) { const t = await ocr.recognizePdfPage(buf, p); for (const l of t.split(/\n+/)) if (l.trim()) doc.blocks.push(makeBlock(doc.id, n++, 'paragraph', l, { page: p, paragraph: ++para })); }
      doc.warnings.push(`OCR: ${ocr.name}`); return doc;
    }
    const body = sizes.sort((a, b) => a - b)[Math.floor(sizes.length / 2)] || 10;
    for (const { page, lines } of all) {
      let pi = 0;
      for (const l of lines) {
        const text = l.text.replace(/\s+/g, ' ').trim(); if (!text) continue;
        pi++; para++;
        const heading = l.h >= body * 1.18 && text.length < 120;
        const kind: Block['kind'] = heading ? 'heading' : /^\s*([-*•●▪]|\d+[.)])\s+/.test(text) ? 'list' : 'paragraph';
        doc.blocks.push(makeBlock(doc.id, n++, kind, kind === 'list' ? text.replace(/^\s*([-*•●▪]|\d+[.)])\s+/, '') : text, { page, paragraph: pi }, heading ? (l.h >= body * 1.5 ? 1 : 2) : undefined));
      }
    }
    if (emptyPages > 0) { doc.status = 'partial'; doc.warnings.push(`${emptyPages}`); }
    if (!doc.blocks.length) { doc.status = 'scanned'; doc.message = 'scanned'; }
  } catch (e) {
    doc.status = 'unreadable'; doc.message = (e as Error).message?.slice(0, 160) ?? 'unreadable';
  }
  return doc;
}
