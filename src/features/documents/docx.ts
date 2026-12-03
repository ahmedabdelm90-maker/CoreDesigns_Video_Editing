import { AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType, type IRunOptions, type ParagraphChild } from 'docx';
import type { Block, DocModel, Inline, QBlock } from './model';

const FONT = 'Arial'; const BRAND = '451851'; const MUTED = '6B6B73';
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+/;
const split = (s: string): { t: string; ar: boolean }[] => { const out: { t: string; ar: boolean }[] = []; let cur = ''; let curAr: boolean | null = null; for (const ch of s) { const a = ARABIC.test(ch); if (curAr === null || a === curAr || /\s|[.,،:;()\-0-9٠-٩]/.test(ch)) { cur += ch; if (curAr === null) curAr = a; } else { out.push({ t: cur, ar: curAr }); cur = ch; curAr = a; } } if (cur) out.push({ t: cur, ar: curAr ?? false }); return out; };

export interface DocxOptions { sizeBody?: number }
const dataBytes = (url?: string): { data: Uint8Array; type: 'png' | 'jpg' } | null => { if (!url?.startsWith('data:image/')) return null; try { const bin = atob(url.split(',')[1]); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return { data: a, type: url.includes('png') ? 'png' : 'jpg' }; } catch { return null; } };

export async function buildDocx(m: DocModel, _o: DocxOptions = {}): Promise<Uint8Array> {
  const ar = m.lang === 'ar'; void _o;
  const runs = (rs: Inline[], base: Partial<IRunOptions> = {}): ParagraphChild[] => rs.flatMap((r) => r.t.split('\n').flatMap((line, li) => [
    ...(li > 0 ? [new TextRun({ break: 1 })] : []),
    ...split(line).map((p) => new TextRun({ text: p.t, bold: r.b || base.bold, italics: r.i, underline: r.u ? {} : undefined, font: { ascii: FONT, hAnsi: FONT, cs: FONT }, rightToLeft: ar && p.ar ? true : undefined, ...base, size: base.size, sizeComplexScript: base.size })),
  ]));
  const para = (rs: Inline[], o: { align?: 'start' | 'center' | 'end'; size?: number; color?: string; bold?: boolean; heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel]; before?: number; after?: number; bullet?: boolean; num?: string; keepNext?: boolean; border?: boolean } = {}) =>
    new Paragraph({
      bidirectional: ar, heading: o.heading, keepNext: o.keepNext,
      alignment: o.align === 'center' ? AlignmentType.CENTER : o.align === 'end' ? AlignmentType.END : AlignmentType.START,
      spacing: { before: o.before ?? 0, after: o.after ?? 100, line: 300 },
      indent: o.bullet ? { start: 360, hanging: 260 } : undefined,
      border: o.border ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'C9C2CC', space: 2 } } : undefined,
      children: [...(o.bullet ? [new TextRun({ text: `${o.num ?? '•'}  `, font: FONT, size: o.size })] : []), ...runs(rs, { size: o.size, color: o.color, bold: o.bold })],
    });
  const cellParas = (blocks: Block[], head?: boolean): Paragraph[] => { const out = blocks.flatMap((b) => blockToDocx(b, true, head)).filter((x): x is Paragraph => x instanceof Paragraph); return out.length ? out : [new Paragraph({ children: [] })]; };
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFC6' } as const; const borders = { top: border, bottom: border, left: border, right: border };

  function qTable(q: QBlock): Table {
    const small = 17; const left: Paragraph[] = [para([{ t: `${q.num}  ${q.text}${q.required ? ' *' : ''}`, b: true }], { size: 21, after: 40 })];
    if (q.help) left.push(para([{ t: q.help }], { size: small, color: MUTED, after: 20 }));
    if (q.example) left.push(para([{ t: `${ar ? 'مثال: ' : 'Example: '}${q.example}` }], { size: small, color: MUTED, after: 20 }));
    left.push(para([{ t: `[Q:${q.id}]` }], { size: 13, color: 'A09AA6', after: 0 }));
    const choices = q.type === 'yesNo' ? [{ value: 'yes', label: ar ? 'نعم' : 'Yes' }, { value: 'no', label: ar ? 'لا' : 'No' }] : q.type === 'singleChoice' || q.type === 'multiChoice' ? q.options ?? [] : null;
    let right: (Paragraph | Table)[];
    if (choices) right = choices.map((c) => para([{ t: `☐ ${c.label}` }], { size: 20, after: 40 }));
    else if (q.type === 'table' || q.type === 'repeatable') {
      const cols = q.columns?.length ? q.columns : [{ key: 'a', label: ar ? 'البند' : 'Item' }, { key: 'b', label: ar ? 'التفاصيل' : 'Details' }];
      const head = new TableRow({ tableHeader: true, children: cols.map((c) => new TableCell({ borders, shading: { type: ShadingType.CLEAR, fill: 'F1ECF3', color: 'auto' }, children: [para([{ t: c.label, b: true }], { size: 17, after: 0 })] })) });
      const empty = [0, 1, 2].map(() => new TableRow({ height: { value: 420, rule: 'atLeast' }, children: cols.map(() => new TableCell({ borders, children: [new Paragraph({ children: [] })] })) }));
      right = [new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: ar, rows: [head, ...empty] })];
    } else right = [new Paragraph({ children: [] }), ...(q.type === 'longText' ? [new Paragraph({ children: [] }), new Paragraph({ children: [] })] : [])];
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: ar, columnWidths: [4300, 5300],
      rows: [new TableRow({ cantSplit: true, children: [new TableCell({ borders, width: { size: 45, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, fill: 'FAF8FB', color: 'auto' }, margins: { top: 80, bottom: 80, left: 100, right: 100 }, children: left }), new TableCell({ borders, width: { size: 55, type: WidthType.PERCENTAGE }, margins: { top: 80, bottom: 80, left: 100, right: 100 }, children: right as Paragraph[] })] })],
    });
  }

  function blockToDocx(b: Block, inCell = false, head = false): (Paragraph | Table)[] {
    const sz = inCell ? 19 : 21;
    switch (b.k) {
      case 'title': return [para(b.runs, { align: 'center', size: 40, bold: true, color: BRAND, after: 60 }), ...(b.sub ? [para([{ t: b.sub }], { align: 'center', size: 20, color: MUTED, after: 200 })] : [])];
      case 'h': return [para(b.runs, { heading: b.level === 1 ? HeadingLevel.HEADING_1 : b.level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3, size: b.level === 1 ? 30 : b.level === 2 ? 25 : 22, bold: true, color: b.level === 3 ? undefined : BRAND, before: inCell ? 0 : 220, after: 80, keepNext: true, border: b.level === 1 && !inCell })];
      case 'p': return [para(b.runs, { align: b.align, size: b.small ? 17 : sz, color: b.muted ? MUTED : undefined, bold: head })];
      case 'li': return [para(b.runs, { bullet: true, num: b.ordered ? `${b.n ?? 1}.` : '•', size: sz, after: 60 })];
      case 'spacer': return [new Paragraph({ spacing: { after: b.h * 12 }, children: [] })];
      case 'pagebreak': return [new Paragraph({ pageBreakBefore: true, children: [] })];
      case 'table': {
        const cols = Math.max(1, ...b.rows.map((r) => r.length)); const w = b.widths?.length === cols ? b.widths : Array(cols).fill(1); const tot = w.reduce((a, c) => a + c, 0);
        return [new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: ar, rows: b.rows.map((r, ri) => new TableRow({ tableHeader: !!b.header && ri === 0, cantSplit: true, children: Array.from({ length: cols }, (_, ci) => new TableCell({ borders, width: { size: Math.round((w[ci] / tot) * 100), type: WidthType.PERCENTAGE }, margins: { top: 60, bottom: 60, left: 100, right: 100 }, shading: b.header && ri === 0 ? { type: ShadingType.CLEAR, fill: 'F1ECF3', color: 'auto' } : undefined, children: cellParas(r[ci] ?? [], !!b.header && ri === 0) })) })) }), new Paragraph({ spacing: { after: 120 }, children: [] })];
      }
      case 'sig': {
        const none = { style: BorderStyle.NONE, size: 0, color: 'auto' } as const; const nb = { top: none, bottom: none, left: none, right: none };
        const line = { style: BorderStyle.SINGLE, size: 6, color: '000000' } as const; const lab = ar ? ['التوقيع', 'التاريخ'] : ['Signature', 'Date'];
        return [new Paragraph({ spacing: { before: 300 }, children: [] }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, visuallyRightToLeft: ar, rows: [new TableRow({ cantSplit: true, children: b.parties.map((p) => new TableCell({ borders: nb, margins: { left: 120, right: 120 }, children: [para([{ t: p.title }], { bold: true, color: BRAND, size: 22 }), ...(p.name ? [para([{ t: p.name }], { size: 20 })] : []), ...(p.role ? [para([{ t: p.role }], { size: 18, color: MUTED })] : []), new Paragraph({ spacing: { before: 700 }, border: { top: line }, children: runs([{ t: lab[0] }], { size: 17, color: MUTED }) }), new Paragraph({ spacing: { before: 500 }, border: { top: line }, children: runs([{ t: lab[1] }], { size: 17, color: MUTED }) })] })) })] })];
      }
      case 'question': return [qTable(b), new Paragraph({ spacing: { after: 100 }, children: [] })];
    }
  }

  const logo = dataBytes(m.header?.logo);
  const headerChildren: Paragraph[] = [];
  if (m.header) {
    const kids: ParagraphChild[] = [];
    if (logo) kids.push(new ImageRun({ type: logo.type, data: logo.data, transformation: { width: 70, height: 28 } }), new TextRun({ text: '  ' }));
    kids.push(...runs([{ t: m.header.text ?? '', b: true }], { size: 20, color: BRAND }));
    headerChildren.push(new Paragraph({ bidirectional: ar, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'C9C2CC', space: 4 } }, children: kids }));
    if (m.header.sub) headerChildren.push(para([{ t: m.header.sub }], { size: 16, color: MUTED, after: 0 }));
  }
  const pn = (m.footer?.pageNumbers !== false) ? new Paragraph({ alignment: AlignmentType.CENTER, bidirectional: ar, children: [new TextRun({ children: [ar ? 'صفحة ' : 'Page ', PageNumber.CURRENT, ar ? ' من ' : ' of ', PageNumber.TOTAL_PAGES], size: 16, color: MUTED, font: { ascii: FONT, hAnsi: FONT, cs: FONT }, rightToLeft: ar })] }) : null;
  const footChildren: Paragraph[] = [...(m.footer?.text ? [para([{ t: m.footer.text }], { align: 'center', size: 16, color: MUTED, after: 0 })] : []), ...(pn ? [pn] : [])];

  const doc = new Document({
    creator: m.meta?.author ?? 'STRATEGY OS', title: m.title, subject: m.meta?.subject, keywords: m.meta?.keywords, description: m.meta?.ref ? `Ref ${m.meta.ref}` : undefined, lastModifiedBy: 'STRATEGY OS',
    customProperties: Object.entries(m.meta?.props ?? {}).map(([name, value]) => ({ name, value })),
    styles: { default: { document: { run: { font: { ascii: FONT, hAnsi: FONT, cs: FONT, eastAsia: FONT }, size: 21, sizeComplexScript: 21 } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1100, left: 1134, right: 1134, header: 500, footer: 450 } } },
      headers: m.header ? { default: new Header({ children: headerChildren }) } : undefined, footers: { default: new Footer({ children: footChildren }) },
      children: m.blocks.flatMap((b) => blockToDocx(b)),
    }],
  });
  return new Uint8Array(await Packer.toArrayBuffer(doc));
}
