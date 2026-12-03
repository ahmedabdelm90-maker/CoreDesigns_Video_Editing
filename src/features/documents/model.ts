/** One document model shared by the live preview, the Word export and the PDF export — so all three always show the same content. */
export interface Inline { t: string; b?: boolean; i?: boolean; u?: boolean }
export type Align = 'start' | 'center' | 'end';
export type QType = 'shortText' | 'longText' | 'number' | 'currency' | 'date' | 'singleChoice' | 'multiChoice' | 'yesNo' | 'url' | 'table' | 'repeatable';
export interface QBlock {
  k: 'question'; id: string; num: string; text: string; help?: string; example?: string; type: QType; required: boolean; options?: { value: string; label: string }[]; columns?: { key: string; label: string }[]; answer?: string;
}
export type Block =
  | { k: 'h'; level: 1 | 2 | 3; runs: Inline[] }
  | { k: 'p'; runs: Inline[]; align?: Align; small?: boolean; muted?: boolean }
  | { k: 'li'; runs: Inline[]; ordered?: boolean; n?: number }
  | { k: 'table'; header?: boolean; widths?: number[]; rows: Block[][][] }
  | { k: 'sig'; parties: { title: string; name?: string; role?: string }[] }
  | { k: 'pagebreak' }
  | { k: 'spacer'; h: number }
  | { k: 'title'; runs: Inline[]; sub?: string }
  | QBlock;
export interface DocModel {
  lang: 'ar' | 'en'; title: string;
  meta?: { ref?: string; subject?: string; keywords?: string; author?: string; props?: Record<string, string> };
  header?: { logo?: string; text?: string; sub?: string }; footer?: { text?: string; pageNumbers?: boolean };
  blocks: Block[];
}
export const run = (t: string, o: Partial<Inline> = {}): Inline => ({ t, ...o });
export const para = (t: string, o: Partial<Extract<Block, { k: 'p' }>> = {}): Block => ({ k: 'p', runs: [run(t)], ...o });
export const plain = (runs: Inline[]) => runs.map((r) => r.t).join('');
export const hasArabic = (s: string) => /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s);

/** ProseMirror (TipTap) JSON → blocks. Placeholders must already be resolved by the caller. */
export interface PMNode { type: string; text?: string; attrs?: Record<string, unknown>; content?: PMNode[]; marks?: { type: string }[] }
const inl = (n: PMNode): Inline[] => {
  if (n.type === 'text') { const m = new Set((n.marks ?? []).map((x) => x.type)); return [{ t: n.text ?? '', b: m.has('bold') || undefined, i: m.has('italic') || undefined, u: m.has('underline') || undefined }]; }
  if (n.type === 'hardBreak') return [{ t: '\n' }];
  return (n.content ?? []).flatMap(inl);
};
export function pmToBlocks(doc: PMNode | undefined, depth = 0): Block[] {
  const out: Block[] = []; if (!doc) return out;
  for (const n of doc.content ?? []) {
    switch (n.type) {
      case 'paragraph': { const runs = inl(n); const al = n.attrs?.textAlign as string | undefined; out.push({ k: 'p', runs: runs.length ? runs : [{ t: '' }], align: al === 'center' ? 'center' : al === 'right' || al === 'left' ? undefined : undefined }); break; }
      case 'heading': out.push({ k: 'h', level: Math.min(3, Number(n.attrs?.level ?? 2)) as 1 | 2 | 3, runs: inl(n) }); break;
      case 'bulletList': case 'orderedList': (n.content ?? []).forEach((li, i) => { const first = (li.content ?? [])[0]; out.push({ k: 'li', runs: first ? inl(first) : [], ordered: n.type === 'orderedList', n: i + 1 }); (li.content ?? []).slice(1).forEach((x) => { if (x.type === 'bulletList' || x.type === 'orderedList') out.push(...pmToBlocks({ type: 'doc', content: [x] }, depth + 1)); }); }); break;
      case 'table': out.push({ k: 'table', header: true, rows: (n.content ?? []).map((tr) => (tr.content ?? []).map((tc) => pmToBlocks({ type: 'doc', content: tc.content ?? [] }, depth + 1))) }); break;
      case 'horizontalRule': out.push({ k: 'spacer', h: 8 }); break;
      default: break;
    }
  }
  return out;
}
/** Plain text → minimal ProseMirror doc (paragraph per line, `**bold**` honoured). */
export function textToPM(text: string): PMNode {
  const mk = (line: string): PMNode => { const parts = line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean); return { type: 'paragraph', content: parts.length ? parts.map((p) => (p.startsWith('**') ? { type: 'text', text: p.slice(2, -2), marks: [{ type: 'bold' }] } : { type: 'text', text: p })) : undefined }; };
  const out: PMNode[] = []; let list: PMNode | null = null;
  for (const line of text.split(/\n/)) {
    const m = line.match(/^\s*[-•]\s+(.*)$/);
    if (m) { if (!list) { list = { type: 'bulletList', content: [] }; out.push(list); } list.content!.push({ type: 'listItem', content: [mk(m[1])] }); } else { list = null; out.push(mk(line)); }
  }
  return { type: 'doc', content: out };
}
