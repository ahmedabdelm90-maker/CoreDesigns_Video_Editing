import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage, type PDFForm } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import bidiFactory from 'bidi-js';
import type { Block, DocModel, Inline, QBlock } from './model';
import { hasArabic, plain } from './model';

/**
 * PDF writer with real Arabic support: the font's own OpenType shaping (fontkit) joins the letters, and a bidi pass puts runs in visual order.
 * Output is selectable text in an embedded subset font — not an image.
 */
const bidi = bidiFactory();
// pdf-lib only writes widths / ToUnicode for glyphs that have a Unicode code point. Arabic shaping uses extra glyphs without one (".short" variants, ligatures),
// which would get a default width (letters drift apart) and no text mapping. So we expose *every* glyph id to pdf-lib and give unnamed ones the code point from their name.
type FkGlyph = { id: number; name?: string; codePoints?: number[] };
type FkFont = { numGlyphs: number; getGlyph: (i: number) => FkGlyph; layout: (...a: unknown[]) => unknown };
const shapingFontkit = {
  create(data: Uint8Array, ps?: string) {
    const f = (fontkit as unknown as { create: (d: Uint8Array, p?: string) => FkFont }).create(data, ps);
    const ids = Array.from({ length: f.numGlyphs }, (_, i) => i);
    const glyphFor = (i: number): FkGlyph => { const g = f.getGlyph(i); if (g.codePoints && g.codePoints.length) return g; const m = /^uni([0-9A-Fa-f]{4,5})/.exec(g.name ?? ''); return m ? Object.create(g, { codePoints: { value: [parseInt(m[1], 16)] } }) : g; };
    return new Proxy(f, { get(t, k) { if (k === 'characterSet') return ids; if (k === 'glyphForCodePoint') return glyphFor; const v = Reflect.get(t, k, t); return typeof v === 'function' ? v.bind(t) : v; } });
  },
};
export interface FontBytes { regular: Uint8Array; bold: Uint8Array }
const A4 = { w: 595.28, h: 841.89 };
const INK = rgb(0.1, 0.1, 0.12); const MUTED = rgb(0.42, 0.42, 0.46); const LINE = rgb(0.75, 0.75, 0.78); const BRAND = rgb(0.27, 0.09, 0.32);

interface Seg { text: string; bold?: boolean; u?: boolean; size: number; color: ReturnType<typeof rgb>; rtl: boolean; w: number }

export class PdfWriter {
  doc!: PDFDocument; regular!: PDFFont; bold!: PDFFont; form!: PDFForm; page!: PDFPage; y = 0; rtl: boolean; margin = 56; logo?: Awaited<ReturnType<PDFDocument['embedPng']>>; model: DocModel;
  private pages: PDFPage[] = []; private fieldCount = 0;
  constructor(model: DocModel, private fonts: FontBytes) { this.model = model; this.rtl = model.lang === 'ar'; }

  static async build(model: DocModel, fonts: FontBytes): Promise<Uint8Array> { const w = new PdfWriter(model, fonts); await w.init(); w.write(); return w.finish(); }

  async init() {
    this.doc = await PDFDocument.create(); this.doc.registerFontkit(shapingFontkit as never);
    this.regular = await this.doc.embedFont(this.fonts.regular, { subset: false }); this.bold = await this.doc.embedFont(this.fonts.bold, { subset: false });
    this.form = this.doc.getForm();
    const m = this.model; this.doc.setTitle(m.title); this.doc.setProducer('STRATEGY OS'); this.doc.setCreator('STRATEGY OS'); if (m.meta?.author) this.doc.setAuthor(m.meta.author); if (m.meta?.subject) this.doc.setSubject(m.meta.subject); if (m.meta?.keywords) this.doc.setKeywords(m.meta.keywords.split(/[,;]/).map((x) => x.trim()));
    this.doc.setLanguage(m.lang);
    const logo = m.header?.logo; if (logo?.startsWith('data:image/')) { try { const bytes = Uint8Array.from(atob(logo.split(',')[1]), (c) => c.charCodeAt(0)); this.logo = logo.includes('image/png') ? await this.doc.embedPng(bytes) : await this.doc.embedJpg(bytes); } catch { /* unreadable logo is skipped */ } }
    this.newPage();
  }
  get W() { return A4.w - this.margin * 2; }
  get left() { return this.margin; } get right() { return A4.w - this.margin; }
  newPage() { this.page = this.doc.addPage([A4.w, A4.h]); this.pages.push(this.page); this.y = A4.h - this.margin - (this.model.header ? 30 : 0); this.drawHeader(); }
  private drawHeader() {
    const h = this.model.header; if (!h) return; const top = A4.h - 34; let used = 0;
    if (this.logo) { const sc = 26 / this.logo.height; const w = Math.min(90, this.logo.width * sc); this.page.drawImage(this.logo, { x: this.rtl ? this.right - w : this.left, y: top - 20, width: w, height: this.logo.height * (w / this.logo.width) }); used = w + 8; }
    if (h.text) this.line(h.text, { size: 10, bold: true, y: top - 8, x0: this.left + (this.rtl ? 0 : used), x1: this.right - (this.rtl ? used : 0), color: BRAND, align: 'start' });
    if (h.sub) this.line(h.sub, { size: 8, y: top - 20, x0: this.left + (this.rtl ? 0 : used), x1: this.right - (this.rtl ? used : 0), color: MUTED, align: 'start' });
    this.page.drawLine({ start: { x: this.left, y: top - 28 }, end: { x: this.right, y: top - 28 }, thickness: 0.6, color: LINE });
  }
  ensure(h: number) { if (this.y - h < this.margin + 18) this.newPage(); }

  // ----- text shaping / bidi ------------------------------------------------------------------------------------------------------------
  private font(bold?: boolean) { return bold ? this.bold : this.regular; }
  private measure(text: string, bold: boolean | undefined, size: number) { try { return this.font(bold).widthOfTextAtSize(text, size); } catch { return text.length * size * 0.5; } }
  private toSegs(runs: Inline[], size: number, color: ReturnType<typeof rgb>, baseRtl: boolean): Seg[] {
    const text = runs.map((r) => r.t).join(''); const styles: Inline[] = []; runs.forEach((r) => { for (let i = 0; i < r.t.length; i++) styles.push(r); });
    const lv = bidi.getEmbeddingLevels(text, baseRtl ? 'rtl' : 'ltr').levels as Uint8Array; const out: Seg[] = []; let s = 0;
    for (let i = 1; i <= text.length; i++) if (i === text.length || lv[i] !== lv[s] || styles[i].b !== styles[s].b || styles[i].u !== styles[s].u) { const rtl = lv[s] % 2 === 1; let t = text.slice(s, i); if (rtl) t = t.split('').map((c) => bidi.getMirroredCharacter(c) ?? c).join(''); out.push({ text: t, bold: styles[s].b, u: styles[s].u, size, color, rtl, w: 0 }); (out[out.length - 1] as Seg & { lvl: number }).lvl = lv[s]; s = i; }
    // L2 reordering of whole runs by embedding level
    const lvls = out.map((o) => (o as Seg & { lvl: number }).lvl); let max = Math.max(0, ...lvls); const min = Math.min(...lvls.filter((l) => l % 2 === 1), 99);
    for (; max >= min; max--) { for (let i = 0; i < out.length;) { if (lvls[i] >= max) { let j = i; while (j < out.length && lvls[j] >= max) j++; const seg = out.slice(i, j).reverse(); const lv2 = lvls.slice(i, j).reverse(); out.splice(i, j - i, ...seg); lvls.splice(i, j - i, ...lv2); i = j; } else i++; } }
    for (const o of out) o.w = this.measure(o.text, o.bold, o.size);
    return out;
  }
  private drawSegs(segs: Seg[], x: number, y: number) {
    for (const s of segs) {
      if (s.text.trim() !== '' || s.text.length) { try { this.page.drawText(s.text, { x, y, size: s.size, font: this.font(s.bold), color: s.color }); } catch { /* glyph missing */ } }
      if (s.u) this.page.drawLine({ start: { x, y: y - 1.5 }, end: { x: x + s.w, y: y - 1.5 }, thickness: 0.5, color: s.color });
      x += s.w;
    }
  }
  /** Single line (no wrapping), aligned inside [x0, x1]. */
  line(text: string, o: { size: number; bold?: boolean; y: number; x0: number; x1: number; color?: ReturnType<typeof rgb>; align?: 'start' | 'center' | 'end' }) {
    const rtl = this.rtl || (hasArabic(text) && this.rtl); const segs = this.toSegs([{ t: text, b: o.bold }], o.size, o.color ?? INK, rtl); const w = segs.reduce((n, s) => n + s.w, 0);
    const al = o.align ?? 'start'; const startRight = (al === 'start') === rtl; let x = al === 'center' ? (o.x0 + o.x1 - w) / 2 : startRight ? o.x1 - w : o.x0; if (x < o.x0) x = o.x0; this.drawSegs(segs, x, o.y);
  }
  /** Wrapped paragraph; returns the height used. Splits across pages when needed. */
  paragraph(runs: Inline[], o: { size?: number; x0?: number; x1?: number; color?: ReturnType<typeof rgb>; align?: 'start' | 'center' | 'end'; lead?: number; bullet?: string; indent?: number; draw?: boolean } = {}): number {
    const size = o.size ?? 10.5; const lead = o.lead ?? size * 1.65; const x0 = (o.x0 ?? this.left); const x1 = (o.x1 ?? this.right); const color = o.color ?? INK;
    const bullet = o.bullet; const ind = o.indent ?? (bullet ? 16 : 0); const bx0 = this.rtl ? x0 : x0 + ind; const bx1 = this.rtl ? x1 - ind : x1; const avail = bx1 - bx0;
    // tokenise on spaces (keeping style) → greedy line breaking in logical order
    const lines: Inline[][] = [[]]; let curW = 0;
    for (const r of runs) {
      const parts = r.t.split(/(\s+)/).filter((x) => x !== '');
      for (const p of parts) {
        if (p === '\n' || /^\n+$/.test(p)) { lines.push([]); curW = 0; continue; }
        const pw = this.measure(p, r.b, size);
        if (curW + pw > avail && curW > 0 && p.trim() !== '') { lines.push([]); curW = 0; }
        if (curW === 0 && p.trim() === '' ) continue;
        lines[lines.length - 1].push({ ...r, t: p }); curW += pw;
      }
    }
    let used = 0; const baseRtl = this.rtl; let first = true;
    for (const ln of lines) {
      if (o.draw !== false) { if (this.y - lead < this.margin + 18) this.newPage(); }
      const trimmed = ln.length ? ln.map((r, i) => (i === ln.length - 1 ? { ...r, t: r.t.replace(/\s+$/, '') } : r)) : [{ t: '' }];
      const segs = this.toSegs(trimmed, size, color, baseRtl); const w = segs.reduce((n, s) => n + s.w, 0); const al = o.align ?? 'start'; const startRight = (al === 'start') === baseRtl;
      const x = al === 'center' ? (bx0 + bx1 - w) / 2 : startRight ? bx1 - w : bx0;
      if (o.draw !== false) { const yy = this.y - size; this.drawSegs(segs, x, yy); if (bullet && first) { this.line(bullet, { size, y: yy, x0: this.rtl ? x1 - ind : x0, x1: this.rtl ? x1 : x0 + ind, align: 'start', color }); } this.y -= lead; }
      used += lead; first = false;
    }
    return used;
  }

  // ----- blocks -------------------------------------------------------------------------------------------------------------------------
  write() {
    for (const b of this.model.blocks) this.block(b);
  }
  block(b: Block) {
    switch (b.k) {
      case 'title': this.ensure(60); this.paragraph(b.runs.map((r) => ({ ...r, b: true })), { size: 20, align: 'center', lead: 28, color: BRAND }); if (b.sub) this.paragraph([{ t: b.sub }], { size: 10, align: 'center', color: MUTED }); this.y -= 8; break;
      case 'h': { const sz = b.level === 1 ? 15 : b.level === 2 ? 12.5 : 11; this.ensure(sz * 3); this.y -= b.level === 1 ? 10 : 6; this.paragraph(b.runs.map((r) => ({ ...r, b: true })), { size: sz, color: b.level === 3 ? INK : BRAND, lead: sz * 1.5 }); this.y -= 2; break; }
      case 'p': this.ensure(18); this.paragraph(b.runs, { size: b.small ? 9 : 10.5, color: b.muted ? MUTED : INK, align: b.align }); this.y -= 3; break;
      case 'li': this.ensure(18); this.paragraph(b.runs, { bullet: b.ordered ? `${b.n ?? 1}.` : '•', indent: 18 }); this.y -= 1; break;
      case 'spacer': this.y -= b.h; break;
      case 'pagebreak': this.newPage(); break;
      case 'table': this.table(b); break;
      case 'sig': this.signatures(b); break;
      case 'question': this.question(b); break;
    }
  }
  table(b: Extract<Block, { k: 'table' }>) {
    const cols = Math.max(1, ...b.rows.map((r) => r.length)); const widths = b.widths?.length === cols ? b.widths : Array(cols).fill(1); const tot = widths.reduce((a, c) => a + c, 0); const cw = widths.map((x) => (x / tot) * this.W); const pad = 4;
    b.rows.forEach((row, ri) => {
      const cells = this.rtl ? [...row].reverse() : row; const ws = this.rtl ? [...cw].reverse() : cw;
      const heights = cells.map((cell, ci) => cell.reduce((h, blk) => h + this.blockHeight(blk, ws[ci] - pad * 2), 0) + pad * 2);
      const rh = Math.max(20, ...heights); this.ensure(Math.min(rh, 120));
      let x = this.left; const top = this.y;
      cells.forEach((cell, ci) => {
        this.page.drawRectangle({ x, y: top - rh, width: ws[ci], height: rh, borderColor: LINE, borderWidth: 0.6, color: b.header && ri === 0 ? rgb(0.95, 0.93, 0.96) : undefined });
        const save = this.y; this.y = top - pad;
        for (const blk of cell) this.cellBlock(blk, x + pad, x + ws[ci] - pad, b.header && ri === 0);
        this.y = save; x += ws[ci];
      });
      this.y = top - rh;
    });
    this.y -= 8;
  }
  private blockHeight(blk: Block, w: number): number {
    if (blk.k === 'p' || blk.k === 'h' || blk.k === 'li') { const sz = blk.k === 'h' ? 11 : 9.5; return this.paragraph(blk.runs, { size: sz, x0: 0, x1: w, draw: false, lead: sz * 1.5, indent: blk.k === 'li' ? 12 : 0 }) + 2; }
    return 8;
  }
  private cellBlock(blk: Block, x0: number, x1: number, bold?: boolean) {
    if (blk.k === 'p' || blk.k === 'h' || blk.k === 'li') { const save = this.page; const runs = bold || blk.k === 'h' ? blk.runs.map((r) => ({ ...r, b: true })) : blk.runs; const sz = 9.5; const before = this.y; const used = this.paragraphIn(runs, { size: sz, x0, x1, lead: sz * 1.5, bullet: blk.k === 'li' ? '•' : undefined, indent: blk.k === 'li' ? 12 : 0 }); this.y = before - used - 2; void save; }
  }
  private paragraphIn(runs: Inline[], o: Parameters<PdfWriter['paragraph']>[1]) { // draws without page breaks (cell content was measured beforehand)
    const keep = this.margin; this.margin = -1000; const prevY = this.y; const used = this.paragraph(runs, { ...o }); this.margin = keep; this.y = prevY; return used;
  }
  signatures(b: Extract<Block, { k: 'sig' }>) {
    this.ensure(110); this.y -= 14; const n = b.parties.length; const gap = 24; const w = (this.W - gap * (n - 1)) / n; const parties = this.rtl ? [...b.parties] : b.parties; const top = this.y;
    parties.forEach((p, i) => {
      const x = this.rtl ? this.right - (i + 1) * w - i * gap : this.left + i * (w + gap);
      this.line(p.title, { size: 11, bold: true, y: top - 10, x0: x, x1: x + w, color: BRAND });
      if (p.name) this.line(p.name, { size: 10, y: top - 28, x0: x, x1: x + w });
      if (p.role) this.line(p.role, { size: 9, y: top - 41, x0: x, x1: x + w, color: MUTED });
      const lab = this.model.lang === 'ar' ? ['التوقيع', 'التاريخ'] : ['Signature', 'Date'];
      this.page.drawLine({ start: { x, y: top - 78 }, end: { x: x + w, y: top - 78 }, thickness: 0.7, color: INK }); this.line(lab[0], { size: 8.5, y: top - 90, x0: x, x1: x + w, color: MUTED });
      this.page.drawLine({ start: { x, y: top - 118 }, end: { x: x + w, y: top - 118 }, thickness: 0.7, color: INK }); this.line(lab[1], { size: 8.5, y: top - 130, x0: x, x1: x + w, color: MUTED });
    });
    this.y = top - 146;
  }
  question(q: QBlock) {
    const ar = this.model.lang === 'ar'; const lines = q.type === 'longText' || q.type === 'repeatable' || q.type === 'table' ? 4 : 1; const fh = lines * 18 + 6;
    const optH = q.options && (q.type === 'singleChoice' || q.type === 'multiChoice') ? q.options.length * 17 : q.type === 'yesNo' ? 17 : 0; const need = 40 + (q.help ? 14 : 0) + (q.example ? 14 : 0) + (optH || fh);
    this.ensure(Math.min(need, 260));
    this.paragraph([{ t: `${q.num}  ${q.text}${q.required ? ' *' : ''}`, b: true }], { size: 10.5 });
    if (q.help) this.paragraph([{ t: q.help }], { size: 8.5, color: MUTED, lead: 12 });
    if (q.example) this.paragraph([{ t: `${ar ? 'مثال: ' : 'Example: '}${q.example}` }], { size: 8.5, color: MUTED, lead: 12 });
    const name = q.id; const x = this.left; const w = this.W;
    const choices = q.type === 'yesNo' ? [{ value: 'yes', label: ar ? 'نعم' : 'Yes' }, { value: 'no', label: ar ? 'لا' : 'No' }] : q.type === 'singleChoice' || q.type === 'multiChoice' ? q.options ?? [] : null;
    if (choices) {
      for (const [i, c] of choices.entries()) { this.ensure(20); const cb = this.form.createCheckBox(`${name}::${c.value}`); const bx = this.rtl ? this.right - 12 : x; cb.addToPage(this.page, { x: bx, y: this.y - 13, width: 11, height: 11, borderWidth: 0.8, borderColor: INK }); this.line(c.label, { size: 10, y: this.y - 11, x0: this.rtl ? x : x + 17, x1: this.rtl ? this.right - 17 : this.right, align: 'start' }); this.y -= 17; void i; }
    } else {
      const tf = this.form.createTextField(name); if (lines > 1) tf.enableMultiline(); tf.addToPage(this.page, { x, y: this.y - fh, width: w, height: fh - 2, borderWidth: 0.7, borderColor: LINE, backgroundColor: rgb(0.99, 0.99, 1) }); this.y -= fh;
      if (q.type === 'currency' || q.type === 'number') this.line(q.type === 'currency' ? (ar ? '(رقم فقط)' : '(numbers only)') : '', { size: 8, y: this.y - 8, x0: x, x1: x + w, color: MUTED, align: 'end' });
    }
    this.fieldCount++; this.y -= 12;
  }

  async finish(): Promise<Uint8Array> {
    const total = this.pages.length; const f = this.model.footer; const ar = this.model.lang === 'ar';
    this.pages.forEach((pg, i) => {
      this.page = pg; const y = 30;
      pg.drawLine({ start: { x: this.left, y: y + 14 }, end: { x: this.right, y: y + 14 }, thickness: 0.5, color: LINE });
      if (f?.text) this.line(f.text, { size: 8, y, x0: this.left + 60, x1: this.right - 60, align: 'center', color: MUTED });
      if (f?.pageNumbers !== false) this.line(ar ? `صفحة ${i + 1} من ${total}` : `Page ${i + 1} of ${total}`, { size: 8, y, x0: this.left, x1: this.right, align: 'end', color: MUTED });
    });
    return this.doc.save();
  }
}
void plain; void StandardFonts;
