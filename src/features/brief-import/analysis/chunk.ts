import type { ExtractedDoc } from '../types';

export interface Chunk { id: string; docId: string; docName: string; text: string; refs: { id: string; ref: Record<string, unknown> }[] }
/**
 * Splits large documents into chunks (≈ maxChars) keeping per-line source references, so every extracted answer can be traced back.
 * Tables are serialised row-by-row with their header and cell reference to preserve product ↔ price ↔ cost relationships.
 */
export function chunkDocs(docs: ExtractedDoc[], maxChars = 6000, maxChunks = 60): Chunk[] {
  const out: Chunk[] = []; let n = 0;
  for (const d of docs) {
    if (d.status === 'scanned' || d.status === 'unreadable' || d.status === 'unsupported' || d.status === 'empty') continue;
    let cur: Chunk | null = null;
    const push = (line: string, ref: Record<string, unknown>, id: string) => {
      if (!cur || cur.text.length + line.length > maxChars) { cur = { id: `${d.id}:c${n++}`, docId: d.id, docName: d.name, text: '', refs: [] }; out.push(cur); }
      cur.text += line + '\n'; cur.refs.push({ id, ref });
    };
    for (const b of d.blocks) push(`${b.kind === 'heading' ? '#'.repeat(b.level ?? 1) + ' ' : ''}${b.text}  [p${b.ref.page ?? '-'}¶${b.ref.paragraph ?? '-'}]`, { ...b.ref }, b.id);
    for (const t of d.tables) {
      push(`TABLE ${t.name ?? ''} | ${t.headers.join(' | ')}`, { ...t.ref }, t.id);
      t.rows.forEach((r, i) => push(`[row ${t.rowNums[i]}] ${r.join(' | ')}`, { ...t.ref, row: t.rowNums[i] }, `${t.id}:r${i}`));
    }
  }
  return out.slice(0, maxChunks);
}
