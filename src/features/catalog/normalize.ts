import { FIELD_BY_ID, type Mapping } from './fields';
import type { Sheet } from './parse';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'; const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export const westernDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));

export interface Num { value: number | null; invalid: boolean }
/** Locale-tolerant number parser: Arabic digits, currency words/symbols, "1,234.50", "1.234,50", "٣٠٬٠٠٠", "12,5". Empty → null (never 0). */
export function parseNumber(raw: string | undefined): Num {
  if (raw == null) return { value: null, invalid: false };
  let s = westernDigits(String(raw)).trim(); if (!s) return { value: null, invalid: false };
  s = s.replace(/[٬\u00A0\u202F\s]/g, '').replace(/٫/g, '.').replace(/(egp|sar|aed|usd|eur|kwd|qar|l\.?e\.?|ج\.?م\.?|جنيه|ريال|ر\.?س\.?|درهم|د\.?إ\.?|دينار|دولار|\$|€|£)/gi, '');
  if (!/^-?[\d.,]+$/.test(s)) return { value: null, invalid: true };
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) { const dec = lastDot > lastComma ? '.' : ','; s = dec === '.' ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.'); }
  else if (lastComma >= 0) s = /,\d{3}$/.test(s) && (s.match(/,/g)?.length ?? 0) >= 1 && !/^0,/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if ((s.match(/\./g)?.length ?? 0) > 1) s = s.replace(/\./g, '');
  const n = Number(s); if (!Number.isFinite(n)) return { value: null, invalid: true };
  if (n < 0) return { value: n, invalid: true };
  return { value: n, invalid: false };
}

const YES = ['1', 'yes', 'true', 'y', 'active', 'published', 'publish', 'enabled', 'visible', 'instock', 'in stock', 'available', 'نعم', 'مفعل', 'نشط', 'منشور', 'متوفر', 'متاح', 'ظاهر'];
const NO = ['0', 'no', 'false', 'n', 'disabled', 'hidden', 'outofstock', 'out of stock', 'unavailable', 'لا', 'غير مفعل', 'غير متوفر', 'غير متاح', 'نفذ', 'نفذت الكمية', 'مخفي'];
export const truthy = (s?: string): boolean | null => { const t = (s ?? '').trim().toLowerCase(); if (!t) return null; if (YES.includes(t)) return true; if (NO.includes(t)) return false; return null; };

export type CatalogStatus = 'active' | 'draft' | 'archived' | 'outOfStock' | 'discontinued';
/** Returns null when the text is not understood (reported as unsupported data rather than guessed). */
export function parseStatus(s?: string): CatalogStatus | null {
  const t = (s ?? '').trim().toLowerCase(); if (!t) return null;
  if (['draft', 'pending', 'private', 'unpublished', 'مسودة', 'غير منشور', '-1'].includes(t)) return 'draft';
  if (['archived', 'archive', 'مؤرشف', 'ارشيف'].includes(t)) return 'archived';
  if (['out of stock', 'outofstock', 'sold out', 'نفذ', 'نفذت الكمية', 'غير متوفر'].includes(t)) return 'outOfStock';
  if (['discontinued', 'متوقف', 'موقوف'].includes(t)) return 'discontinued';
  const b = truthy(t); if (b === true) return 'active'; if (b === false) return 'draft';
  return null;
}

export const isUrl = (s: string) => /^(https?:)?\/\/[^\s/$.?#][^\s]*$/i.test(s.trim());
export function splitList(s: string | undefined, seps = /[\n|;،]+|,(?!\d)/): string[] { return (s ?? '').split(seps).map((x) => x.trim()).filter(Boolean); }
/** Image columns may hold one URL, several separated by , | ; newline or space. */
export const splitImages = (s: string | undefined): string[] => (s ?? '').split(/[\s,|;]+/).map((x) => x.trim()).filter(Boolean);

export interface NormRow { sheet: string; rowNum: number; f: Record<string, string>; images: string[]; attrs: Record<string, string>; tags: string[] }
/** Applies a column mapping to one sheet. Several columns may feed `images`; `attr:<name>` columns become custom variant attributes. */
export function normalizeSheet(sheet: Sheet, mapping: Mapping): NormRow[] {
  const out: NormRow[] = [];
  for (let r = 0; r < sheet.rows.length; r++) {
    const row = sheet.rows[r]; const f: Record<string, string> = {}; const images: string[] = []; const attrs: Record<string, string> = {};
    mapping.forEach((m, c) => {
      const v = (row[c] ?? '').trim(); if (!m || !v) return;
      if (m.startsWith('attr:')) { attrs[m.slice(5) || sheet.headers[c]] = v; return; }
      if (!FIELD_BY_ID[m]) return;
      if (m === 'images' || m === 'image') { for (const u of splitImages(v)) images.push(u); if (m === 'image' && !f.image) f.image = splitImages(v)[0] ?? v; return; }
      if (f[m] === undefined) f[m] = v;
    });
    out.push({ sheet: sheet.name, rowNum: sheet.rowNums[r], f, images, attrs, tags: splitList(f.tags) });
  }
  return out;
}
