import type { ExtractedDoc } from '../types';
import { emptyDoc, makeBlock } from './common';
import { tableFromRows } from './tables';

/** Minimal RFC-4180 CSV parser (quotes, escaped quotes, CRLF, auto-detects , ; tab). */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const first = clean.split(/\r?\n/, 1)[0] ?? '';
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (q) { if (ch === '"') { if (clean[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && clean[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const decode = (buf: ArrayBuffer) => {
  const u8 = new Uint8Array(buf);
  if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8);
  if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8);
  return new TextDecoder('utf-8').decode(u8);
};

export function extractText(buf: ArrayBuffer, meta: { id: string; name: string; size: number; category: ExtractedDoc['category'] }): ExtractedDoc {
  const doc = emptyDoc(meta.id, meta.name, 'txt', meta.size, meta.category);
  const text = decode(buf);
  if (text.includes('\u0000')) { doc.status = 'unreadable'; doc.message = 'binary'; return doc; }
  let n = 0; let para = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    para++;
    const md = /^(#{1,6})\s+(.*)$/.exec(line);
    if (md) doc.blocks.push(makeBlock(meta.id, n++, 'heading', md[2], { paragraph: para }, md[1].length));
    else if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) doc.blocks.push(makeBlock(meta.id, n++, 'list', line.replace(/^\s*([-*•]|\d+[.)])\s+/, ''), { paragraph: para }));
    else doc.blocks.push(makeBlock(meta.id, n++, 'paragraph', line, { paragraph: para }));
  }
  if (!doc.blocks.length) { doc.status = 'empty'; doc.message = 'empty'; }
  return doc;
}

export function extractCsv(buf: ArrayBuffer, meta: { id: string; name: string; size: number; category: ExtractedDoc['category'] }): ExtractedDoc {
  const doc = emptyDoc(meta.id, meta.name, 'csv', meta.size, meta.category);
  const rows = parseCsv(decode(buf));
  if (rows.length < 1) { doc.status = 'empty'; doc.message = 'empty'; return doc; }
  const t = tableFromRows(`${meta.id}:t0`, meta.name.replace(/\.csv$/i, ''), {}, rows);
  doc.tables.push(t); doc.sheets = [t.name ?? meta.name];
  return doc;
}
