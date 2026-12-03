import type { ExtractedDoc } from '../types';
import { emptyDoc, makeBlock } from './common';
import { tableFromRows } from './tables';

const ent = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** Parses mammoth's regular HTML output (h1-6, p, ul/ol>li, table>tr>td/th) into blocks/tables with paragraph numbers. */
export function htmlToDoc(html: string, doc: ExtractedDoc) {
  let n = 0; let para = 0; let t = 0;
  const re = /<(table)[\s\S]*?<\/table>|<(h[1-6])[^>]*>([\s\S]*?)<\/\2>|<li[^>]*>([\s\S]*?)<\/li>|<p[^>]*>([\s\S]*?)<\/p>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[1]) {
      const grid = [...m[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => ent(c[1]).replace(/\s+/g, ' ').trim()));
      if (grid.length) { para++; doc.tables.push(tableFromRows(`${doc.id}:t${t++}`, undefined, { paragraph: para }, grid)); }
    } else if (m[2]) { const x = ent(m[3]); if (x.trim()) { para++; doc.blocks.push(makeBlock(doc.id, n++, 'heading', x, { paragraph: para }, +m[2][1])); } }
    else if (m[4] !== undefined) { const x = ent(m[4]); if (x.trim()) { para++; doc.blocks.push(makeBlock(doc.id, n++, 'list', x, { paragraph: para })); } }
    else if (m[5] !== undefined) { const x = ent(m[5]); if (x.trim()) { para++; doc.blocks.push(makeBlock(doc.id, n++, 'paragraph', x, { paragraph: para })); } }
  }
}

export async function extractDocx(buf: ArrayBuffer, meta: { id: string; name: string; size: number; category: ExtractedDoc['category'] }): Promise<ExtractedDoc> {
  const doc = emptyDoc(meta.id, meta.name, 'docx', meta.size, meta.category);
  try {
    const mod: any = await import('mammoth');
    const mammoth = mod.default ?? mod;
    const input = typeof Buffer !== 'undefined' && !(globalThis as any).window ? { buffer: Buffer.from(buf) } : { arrayBuffer: buf };
    const res = await mammoth.convertToHtml(input);
    htmlToDoc(res.value as string, doc);
    for (const w of res.messages ?? []) if (w.type === 'warning') doc.warnings.push(String(w.message).slice(0, 160));
    if (!doc.blocks.length && !doc.tables.length) { doc.status = 'empty'; doc.message = 'empty'; }
  } catch (e) {
    doc.status = 'unreadable'; doc.message = (e as Error).message?.slice(0, 160) ?? 'unreadable';
  }
  return doc;
}
