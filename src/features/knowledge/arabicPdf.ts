/**
 * Some PDF generators (Chromium "print to PDF", older Word exports) store Arabic as shaped glyphs in VISUAL order.
 * pdf.js then returns presentation-form letters (U+FB50–FDFF, U+FE70–FEFF) with letters/words reversed, which would be
 * embedded as garbage. We detect that case and restore logical order. Text that is already logical is left untouched.
 * Diacritics (tashkeel) cannot be placed reliably in this layout, so they are dropped in that case only.
 */
const PRES = /[\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const ARABIC = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const HAS_PRES = /[\uFB50-\uFDFF\uFE70-\uFEFF]/;
const HAS_ARABIC = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN = /[A-Za-z0-9٠-٩]/;

/** True when a good share of the Arabic letters are shaped presentation forms (visual-order PDFs). */
export function isVisualArabic(text: string): boolean {
  const ar = text.match(ARABIC)?.length ?? 0; if (ar < 20) return false;
  return (text.match(PRES)?.length ?? 0) / ar > 0.3;
}

/** NFKC per character, with lam-alef ligatures written alef+lam so a later reversal restores lam+alef, and spacing marks stripped. */
function unshape(ch: string): string {
  const c = ch.codePointAt(0)!;
  if (c >= 0xfef5 && c <= 0xfefc) { const n = ch.normalize('NFKC'); return n.length === 2 ? n[1] + n[0] : n; }
  if (c >= 0xfe70 && c <= 0xfe7f) return ch.normalize('NFKC').replace(/ /g, '');
  if ((c >= 0xfb50 && c <= 0xfdff) || (c >= 0xfe80 && c <= 0xfeff)) return ch.normalize('NFKC');
  return ch;
}
const unshapeAll = (s: string) => Array.from(s).map(unshape).join('');

const NEUTRAL = /^[.:;"'«»()!?\-–—،؟…]+$/;
const LEAD = /^[.:;"'«»()!?\-–—…]+/;
/** Plain runs keep logical letter order; punctuation at the visual edge is positioned visually, so flip it. */
const stripMarks = (x: string) => x.replace(/[\u064B-\u065F\u0670]/g, '');
function plainRun(r: string): string {
  const core = r.replace(/^[\u064B-\u065F\u0670]+|[\u064B-\u065F\u0670]+$/g, ''); // edge marks belong to a neighbouring shaped letter
  if (/[\u064B-\u065F\u0670]/.test(core)) return stripMarks(Array.from(core).reverse().join('')); // a diacritic inside the run: it came out fully visual
  r = core;
  if (NEUTRAL.test(r)) return Array.from(r).reverse().join('');
  const lead = LEAD.exec(r)?.[0]; return lead ? r.slice(lead.length) + Array.from(lead).reverse().join('') : r;
}

/**
 * Within one word the glyph order is visual (reversed) for shaped letters, but runs of non-shaped characters
 * (isolated letters such as و ا د ر ز, punctuation, digits) come out in logical order. So: split into runs,
 * reverse the order of the runs, reverse the letters inside shaped runs only.
 */
function fixToken(t: string): string {
  if (!HAS_PRES.test(t)) return t;
  const runs: { pres: boolean; s: string }[] = [];
  for (const ch of Array.from(t)) { const pres = HAS_PRES.test(ch); const last = runs[runs.length - 1]; if (last && last.pres === pres) last.s += ch; else runs.push({ pres, s: ch }); }
  return runs.reverse().map((r) => (r.pres ? stripMarks(Array.from(unshapeAll(r.s)).reverse().join('')) : plainRun(r.s))).join('');
}

/** Restores logical order for one visual line. */
export function fixVisualLine(line: string): string {
  const toks = line.split(/ +/).filter(Boolean).map(fixToken).reverse();
  // runs of Latin/number tokens keep their original left-to-right order
  const isL = (t: string) => !HAS_ARABIC.test(t) && LATIN.test(t);
  for (let i = 0; i < toks.length; ) { if (!isL(toks[i])) { i++; continue; } let j = i; while (j < toks.length && isL(toks[j])) j++; const seg = toks.slice(i, j).reverse(); toks.splice(i, j - i, ...seg); i = j; }
  return toks.join(' ');
}

/** Applies the fix to a whole page of text when it is detected as visual-order Arabic. */
export function normalizeArabicPdfText(text: string): string {
  if (!isVisualArabic(text)) return text.replace(PRES, (c) => unshape(c).replace(/^$/, c));
  return text.split('\n').map((l) => (l.trim() ? fixVisualLine(l) : l)).join('\n');
}
