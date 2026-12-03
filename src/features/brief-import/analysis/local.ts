import type { AnalysisResult, Block, ExtractedDoc, EntityType, Source, SourceRef, Table } from '../types';
import { colLetter } from '../extraction/common';
import {
  AUDIENCE_MAP, AUDIENCE_NAME_KW, BUSINESS_MAP, CLIENT_MAP, COMPETITOR_MAP, COMPETITOR_NAME_KW, LIST_HEADINGS, OFFER_MAP, OFFER_NAME_KW, REVENUE_NAME_KW,
  detectCurrency, kindFromWord, matchLabel, norm, parseMoney, parseRange, splitList, type FieldMap, type OfferMap,
} from './dictionary';

type Prop = AnalysisResult['proposals'][number];
type Ent = AnalysisResult['entities'][number];
const EMPTY = /^(-|—|–|n\/a|na|none|null|غير متاح|لا يوجد|لا يوجد\.?|\?)$/i;
const START_FROM = /^(from|starting (from|at)|starts? (from|at)|يبدأ من|ابتداء من|تبدأ من|من)\s/i;
const ON_REQUEST = /(on request|upon request|quote|quotation|custom|حسب الطلب|عرض سعر|حسب المواصفات)/i;

interface Acc { type: EntityType; entityId: string; map: FieldMap; exact: boolean; first: Block; parts: string[] }

/** Rule-based, deterministic extraction. NOT an AI model: it maps explicit labels / headings / table columns to brief fields and never invents values. */
class Walker {
  entities: Ent[] = []; proposals: Prop[] = []; warnings: string[] = []; unmapped = 0;
  private n = 0;
  private cur: { type: EntityType; id: string } | null = null;
  private list: { type: Exclude<EntityType, 'business'>; level: number; kind?: string } | null = null;
  private acc: Acc | null = null;
  private flaggedSeen = false;
  constructor(private doc: ExtractedDoc, private onboarding = false) {}
  private get bmaps(): (FieldMap & { money?: boolean; num?: boolean })[] { return this.onboarding ? [...BUSINESS_MAP, ...CLIENT_MAP] : BUSINESS_MAP; }

  private src(b: { ref: SourceRef; text: string }, cell?: string, sheet?: string): Source {
    return { docId: this.doc.id, docName: this.doc.name, page: b.ref.page, paragraph: b.ref.paragraph, sheet: sheet ?? b.ref.sheet, cell: cell ?? b.ref.cell, row: b.ref.row, excerpt: b.text.slice(0, 300) };
  }
  private entity(type: Exclude<EntityType, 'business'>, name: string, kind?: string, categoryName?: string): Ent {
    const e: Ent = { id: `${this.doc.id}:e${this.n++}`, entityType: type, name: name.trim(), kind, categoryName, scope: type === 'offer' ? 'product' : undefined };
    this.entities.push(e); return e;
  }
  private put(type: EntityType, entityId: string, fieldId: string, value: Prop['proposedValue'], source: Source, o: Partial<Prop> = {}) {
    this.proposals.push({ entityType: type, entityId, fieldId, proposedValue: value, source, status: 'directly', confidence: 'high', ...o });
  }

  // ---------- value emitters ----------
  private emitOffer(m: OfferMap, id: string, raw: string, source: Source, exact: boolean) {
    const base = { confidence: exact ? 'high' : 'medium', requiresReview: !exact && undefined } as Partial<Prop>;
    const v = raw.trim(); if (!v || EMPTY.test(v)) return;
    if (m.fieldId === 'price') {
      const r = parseRange(v);
      if (r) { this.put('offer', id, 'pricingModel', 'range', source, { ...base, note: 'derived' }); this.put('offer', id, 'minPrice', r.min.value, source, { ...base, note: r.min.currency }); this.put('offer', id, 'maxPrice', r.max.value, source, { ...base, note: r.max.currency }); return; }
      const p = parseMoney(v);
      if (p && START_FROM.test(v.trim())) { this.put('offer', id, 'pricingModel', 'range', source, { ...base, status: 'review', requiresReview: true, note: 'startingFrom' }); this.put('offer', id, 'minPrice', p.value, source, { ...base, status: 'review', requiresReview: true, note: p.currency }); return; }
      if (p) { this.put('offer', id, 'pricingModel', 'fixed', source, { ...base, note: 'derived' }); this.put('offer', id, 'fixedPrice', p.value, source, { ...base, note: p.currency }); return; }
      if (ON_REQUEST.test(v)) { this.put('offer', id, 'pricingModel', 'quotation', source, { ...base, status: 'inferred', confidence: 'medium', requiresReview: true }); return; }
      this.unmapped++; return;
    }
    if (m.money || m.num || m.pct) { const p = parseMoney(v); if (!p) { this.unmapped++; return; } this.put('offer', id, m.fieldId, p.value, source, { ...base, note: p.currency }); return; }
    if (m.fieldId === 'kind') { const k = kindFromWord(v); if (k) this.put('offer', id, 'kind', k, source, base); else this.unmapped++; return; }
    if (m.fieldId === 'category') { this.put('offer', id, 'categoryId', v, source, base); return; }
    this.put('offer', id, m.fieldId, m.list ? splitList(v) : v, source, base);
  }
  private emitGeneric(type: EntityType, id: string, m: FieldMap & { money?: boolean; num?: boolean }, raw: string, source: Source, exact: boolean) {
    const v = raw.trim(); if (!v || EMPTY.test(v)) return;
    const extra: Partial<Prop> = { confidence: exact ? 'high' : 'medium' };
    if (m.review) { extra.requiresReview = true; extra.note = m.note; }
    if (type === 'business' && (m.money || m.num)) { const p = parseMoney(v); if (!p) { this.unmapped++; return; } this.put(type, id, m.fieldId, p.value, source, { ...extra, note: p.currency }); if (m.fieldId !== 'monthlyBudget' && p.currency) this.put(type, id, 'currency', p.currency, source, extra); return; }
    if (type === 'business' && m.fieldId === 'currency') { const c = detectCurrency(v) ?? (/^[A-Z]{3}$/.test(v.toUpperCase()) ? v.toUpperCase() : undefined); if (c) this.put(type, id, 'currency', c, source, extra); else this.unmapped++; return; }
    if (type === 'business' && m.fieldId === 'offerModel') { const n = norm(v); const p = /منتج|product/.test(n); const sv = /خدم|service/.test(n); const val = p && sv ? 'both' : p ? 'products' : sv ? 'services' : null; if (val) this.put(type, id, 'offerModel', val, source, extra); else this.unmapped++; return; }
    this.put(type, id, m.fieldId, m.list ? splitList(v) : v, source, extra);
    // a stated price range ("Prices: 30,000 – 45,000 EGP") also fills the business-level min / max — the average is never derived
    if (type === 'business' && m.fieldId === 'pricing') this.priceRange(v, source, extra);
  }
  /** Min / max stated in a text. Average price is NEVER computed here (the distribution of prices is unknown). */
  private priceRange(text: string, source: Source, extra: Partial<Prop> = {}) {
    const r = parseRange(text); if (!r) return false;
    this.put('business', 'business', 'minPrice', r.min.value, source, { ...extra, note: r.min.currency });
    this.put('business', 'business', 'maxPrice', r.max.value, source, { ...extra, note: r.max.currency });
    if (r.min.currency) this.put('business', 'business', 'currency', r.min.currency, source, extra);
    return true;
  }
  /** Free-text sentences like "نقدم ركنات وانتريهات جاهزة، وتتراوح الأسعار من 30 ألف إلى 45 ألف جنيه". */
  private priceSentence(b: Block, coveredByAcc: boolean) {
    if (this.cur || !/(price|prices|pricing|range|سعر|اسعار|أسعار|الأسعار|تتراوح|يتراوح)/i.test(b.text)) return;
    const src = this.src(b); if (!this.priceRange(b.text, src, { confidence: 'medium' })) return;
    if (coveredByAcc) return;
    const head = b.text.split(/[،,.]?\s*(?:و)?(?:تتراوح|يتراوح|الأسعار|الاسعار|prices?\s+(?:range|start|vary)|with prices)/i)[0].replace(/^\s*(?:نقدم|نوفر|نبيع|نصنع|we\s+(?:offer|sell|provide|make))\s+/i, '').trim();
    if (head.length >= 6) this.put('business', 'business', 'offerOverview', head, src, { confidence: 'medium', requiresReview: true, note: 'fragment' });
  }
  private mapsOf(t: EntityType): FieldMap[] { return t === 'offer' ? OFFER_MAP : t === 'audience' ? AUDIENCE_MAP : t === 'competitor' ? COMPETITOR_MAP : t === 'revenueStream' ? [{ fieldId: 'currentRevenue', kw: ['revenue', 'monthly revenue', 'الايراد', 'الايراد الشهري'] } as FieldMap] : this.bmaps; }
  private emit(type: EntityType, id: string, m: FieldMap, raw: string, source: Source, exact: boolean) {
    if (type === 'offer') this.emitOffer(m as OfferMap, id, raw, source, exact);
    else if (type === 'revenueStream') { const p = parseMoney(raw); if (p) this.put(type, id, 'currentRevenue', p.value, source, { status: 'review', requiresReview: true, note: p.currency ?? 'period' }); }
    else this.emitGeneric(type, id, m, raw, source, exact);
  }

  // ---------- entity creation ----------
  private startEntity(type: Exclude<EntityType, 'business'>, name: string, source: Source, kind?: string, kindInferred = false) {
    const clean = name.replace(/^(product|service|package|المنتج|الخدمة|الباقة)\s*[:：-]\s*/i, '').trim();
    if (!clean || clean.length > 120) return null;
    const e = this.entity(type, clean, kind);
    this.put(type, e.id, 'name', clean, source, {});
    if (type === 'offer' && kind) this.put('offer', e.id, 'kind', kind, source, kindInferred ? { status: 'inferred', confidence: 'medium', requiresReview: true, note: 'kindFromSection' } : {});
    this.cur = { type, id: e.id };
    return e;
  }
  private itemEntity(type: Exclude<EntityType, 'business'>, text: string, source: Source, kind?: string) {
    const m = type === 'offer' ? /^(.+?)\s*(?:\s[-–—]\s|[:：]|\()\s*(.*\d.*?)\)?\s*$/.exec(text) : null;
    const e = this.startEntity(type, m ? m[1] : text, source, kind, !!kind);
    if (e && m) this.emitOffer(OFFER_MAP.find((x) => x.fieldId === 'price')!, e.id, m[2], source, false);
  }

  // ---------- flow ----------
  private flush() {
    const a = this.acc; if (!a) return; this.acc = null;
    const text = a.parts.join('\n').trim(); if (!text) return;
    this.emit(a.type, a.entityId, a.map, a.map.list ? a.parts.join('\n') : a.parts.join('\n'), this.src(a.first), a.exact);
  }
  private listHead(label: string): { type: Exclude<EntityType, 'business'>; kind?: string } | null {
    const n = norm(label);
    for (const t of Object.keys(LIST_HEADINGS) as Exclude<EntityType, 'business'>[]) for (const g of LIST_HEADINGS[t]) if (g.kw.includes(n)) return { type: t, kind: g.kind };
    return null;
  }
  private nameKey(label: string): Exclude<EntityType, 'business'> | null {
    const n = norm(label);
    if (COMPETITOR_NAME_KW.includes(n)) return 'competitor';
    if (REVENUE_NAME_KW.includes(n)) return 'revenueStream';
    if (OFFER_NAME_KW.includes(n) && (this.list?.type === 'offer' || n !== 'name' && n !== 'الاسم' && n !== 'اسم')) return 'offer';
    if (AUDIENCE_NAME_KW.includes(n) && (this.list?.type === 'audience' || n.includes('شريح') || n === 'persona' || n === 'segment' || n === 'segment name')) return 'audience';
    if ((n === 'name' || n === 'الاسم' || n === 'اسم') && this.list) return this.list.type;
    return null;
  }

  private handleLabel(label: string, value: string, b: Block, cell?: string, sheet?: string) {
    const source = this.src(b, cell, sheet);
    const nk = value.trim() ? this.nameKey(label) : null;
    if (nk) { this.flush(); this.startEntity(nk, value, source, nk === 'offer' ? this.list?.kind : undefined, !!this.list?.kind && nk === 'offer'); return true; }
    // a label that belongs to the record currently being read wins over a section-list label (e.g. "Target audience" inside a product)
    const own = this.cur ? matchLabel(label, this.mapsOf(this.cur.type)) : null;
    const lh = value.trim() && !own ? this.listHead(label) : null;
    if (lh) { this.flush(); for (const it of value.split(/\s*[;؛\n،]\s*|,(?!\d{3})/).map((x) => x.trim()).filter(Boolean)) this.itemEntity(lh.type, it, source, lh.kind); this.cur = null; return true; }
    this.flush();
    if (this.cur) {
      const m = matchLabel(label, this.mapsOf(this.cur.type));
      if (m) { if (!value.trim()) { this.acc = { type: this.cur.type, entityId: this.cur.id, map: m.map, exact: m.exact, first: b, parts: [] }; return true; } this.emit(this.cur.type, this.cur.id, m.map, value, source, m.exact); return true; }
    }
    const bm = matchLabel(label, this.bmaps);
    if (bm) { this.cur = null; this.list = null; if (!value.trim()) { this.acc = { type: 'business', entityId: 'business', map: bm.map, exact: bm.exact, first: b, parts: [] }; return true; } this.emit('business', 'business', bm.map, value, source, bm.exact); return true; }
    this.unmapped++; return false;
  }

  /** True while reading inside a products / audience / competitors section. */
  get listLevel(): number | null { return this.list ? this.list.level : null; }
  block(b: Block) {
    if (b.flagged && !this.flaggedSeen) { this.flaggedSeen = true; this.warnings.push(`injection:${this.doc.name}`); }
    if (b.kind === 'heading') {
      this.flush();
      const lh = this.listHead(b.text);
      if (lh) { this.list = { ...lh, level: b.level ?? 1 }; this.cur = null; return; }
      if (this.list && (b.level ?? 1) > this.list.level) {
        const fm = this.cur ? matchLabel(b.text, this.mapsOf(this.cur.type)) : null;
        if (fm && this.cur) { this.acc = { type: this.cur.type, entityId: this.cur.id, map: fm.map, exact: fm.exact, first: b, parts: [] }; return; }
        this.startEntity(this.list.type, b.text, this.src(b), this.list.kind, !!this.list.kind); return;
      }
      if (this.list && (b.level ?? 1) <= this.list.level) this.list = null;
      const kv = this.splitKV(b.text); if (kv && this.handleLabel(kv[0], kv[1], b)) return;
      const bm = matchLabel(b.text, this.bmaps);
      if (bm) { this.cur = null; this.acc = { type: 'business', entityId: 'business', map: bm.map, exact: bm.exact, first: b, parts: [] }; return; }
      this.cur = null; return;
    }
    const kv = this.splitKV(b.text);
    if (kv && this.handleLabel(kv[0], kv[1], b)) return;
    this.priceSentence(b, !!this.acc);
    if (this.acc) { this.acc.parts.push(b.text); return; }
    if (this.list && b.kind === 'list' && !this.cur) { this.itemEntity(this.list.type, b.text, this.src(b), this.list.kind); this.cur = null; return; }
    this.unmapped++;
  }
  /** "Label: value" / "Label؟ value". Left side must be short and look like a label. */
  private splitKV(text: string): [string, string] | null {
    const m = /^([^:：؟?]{2,70})[:：؟?]\s*(.*)$/.exec(text); if (!m) return null;
    return [m[1].trim(), m[2].trim()];
  }
  end() { this.flush(); }

  // ---------- tables ----------
  table(t: Table) {
    this.flush(); this.cur = null;
    const H = t.headers.map((h) => norm(h));
    const tn = norm(`${t.name ?? ''} ${this.doc.name}`);
    const cellRef = (ri: number, ci: number) => (this.doc.ext === 'docx' ? undefined : `${colLetter(ci + t.colOffset)}${t.rowNums[ri]}`);
    const mkBlock = (ri: number, ci: number, text: string): Block => ({ id: `${t.id}:r${ri}c${ci}`, kind: 'row', text, ref: { ...t.ref, row: t.rowNums[ri], cell: cellRef(ri, ci), paragraph: this.doc.ext === 'docx' ? t.ref.paragraph : undefined } });
    const sheet = t.name;
    const q = new Set(['question', 'field', 'item', 'topic', 'السؤال', 'البند', 'الحقل', 'البيان']); const a = new Set(['answer', 'value', 'response', 'الاجابه', 'القيمه', 'الرد']);
    // Q&A table: two columns (question | answer)
    if (t.headers.length === 2 && q.has(H[0]) && a.has(H[1]) || (t.headers.length === 2 && t.rows.length >= 2 && t.rows.filter((r) => matchLabel(r[0] ?? '', [...BUSINESS_MAP, ...OFFER_MAP, ...AUDIENCE_MAP])).length / t.rows.length >= 0.6 && !H.some((h) => OFFER_NAME_KW.includes(h)))) {
      const startRow = q.has(H[0]) ? 0 : -1;
      const rows = startRow === 0 ? t.rows : [t.headers, ...t.rows]; const nums = startRow === 0 ? t.rowNums : [t.rowNums[0] - 1, ...t.rowNums];
      rows.forEach((r, i) => {
        const [lab, val] = [r[0] ?? '', r[1] ?? '']; if (!lab.trim() || !val.trim()) return;
        const bl: Block = { id: `${t.id}:q${i}`, kind: 'qa', text: `${lab}: ${val}`, ref: { ...t.ref, row: nums[i], cell: this.doc.ext === 'docx' ? undefined : `B${nums[i]}`, paragraph: this.doc.ext === 'docx' ? t.ref.paragraph : undefined } };
        this.handleLabel(lab, val, bl, bl.ref.cell, sheet);
      });
      this.flush(); this.cur = null; return;
    }
    const isComp = H.some((h) => COMPETITOR_NAME_KW.includes(h)) || /competitor|منافس/.test(tn);
    const isAud = !isComp && (H.some((h) => AUDIENCE_NAME_KW.includes(h) && h !== 'الجمهور' && h !== 'audience') || /segment|persona|شريح|شرائح/.test(tn));
    const isRev = H.some((h) => REVENUE_NAME_KW.includes(h)) || /revenue stream|مصادر الايراد/.test(tn);
    const type: Exclude<EntityType, 'business'> = isRev ? 'revenueStream' : isComp ? 'competitor' : isAud ? 'audience' : 'offer';
    const nameKw = type === 'competitor' ? COMPETITOR_NAME_KW : type === 'audience' ? [...AUDIENCE_NAME_KW, 'name', 'الاسم', 'اسم'] : type === 'revenueStream' ? [...REVENUE_NAME_KW, 'name', 'الاسم', 'اسم'] : OFFER_NAME_KW;
    let nameCol = H.findIndex((h) => nameKw.includes(h)); if (nameCol < 0) nameCol = H.findIndex((h) => nameKw.some((k) => k.length > 3 && h.includes(k)));
    const maps = this.mapsOf(type);
    const colMaps = t.headers.map((h, i) => (i === nameCol ? null : matchLabel(h, maps as any) as { map: FieldMap; exact: boolean } | null));
    if (nameCol < 0 || (!colMaps.some(Boolean) && type === 'offer')) { this.unmapped += t.rows.length; this.warnings.push(`table:${this.doc.name}:${t.name ?? ''}`); return; }
    const kind = type === 'offer' ? LIST_HEADINGS.offer.find((g) => g.kind && g.kw.some((k) => tn.includes(k)))?.kind : undefined;
    t.rows.forEach((r, ri) => {
      const name = (r[nameCol] ?? '').trim(); if (!name || EMPTY.test(name)) return;
      const nb = mkBlock(ri, nameCol, `${t.headers[nameCol]}: ${name}`);
      const e = this.startEntity(type, name, this.src(nb, nb.ref.cell, sheet), kind, !!kind);
      if (!e) return;
      colMaps.forEach((cm, ci) => {
        const v = (r[ci] ?? '').trim(); if (!cm || !v || EMPTY.test(v)) return;
        const bl = mkBlock(ri, ci, `${name} — ${t.headers[ci]}: ${v}`);
        this.emit(type, e.id, cm.map, v, this.src(bl, bl.ref.cell, sheet), true);
      });
    });
    this.cur = null;
  }
}

export function walkDocument(doc: ExtractedDoc, opts: { onboarding?: boolean } = {}): AnalysisResult & { unmapped: number } {
  const w = new Walker(doc, !!opts.onboarding);
  doc.blocks.forEach((b, i) => {
    // Documents without heading styles (many PDFs / plain Word files): a short title-like line inside a products/audience section
    // that is immediately followed by "label: value" lines starts a new record.
    const next = doc.blocks[i + 1]; const lvl = w.listLevel;
    if (lvl != null && b.kind === 'paragraph' && b.text.length <= 60 && !/[:：؟?]/.test(b.text) && next && next.kind !== 'heading' && /^[^:：؟?]{2,70}[:：؟?]/.test(next.text)) { w.block({ ...b, kind: 'heading', level: lvl + 1 }); return; }
    w.block(b);
  });
  w.end();
  for (const t of doc.tables) w.table(t);
  return { entities: w.entities, proposals: w.proposals, warnings: w.warnings, unmapped: w.unmapped };
}
