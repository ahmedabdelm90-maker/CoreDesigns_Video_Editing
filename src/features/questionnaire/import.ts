import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { PDFDocument, PDFCheckBox, PDFTextField } from 'pdf-lib';
import type { Question, Answer, QTemplate } from './types';
import { parseXml, findAll, paragraphsOf, type XNode } from './xml';

export interface ImportIssue { id: string; kind: 'invalid' | 'unmatchedOption' | 'unknownId'; raw: string }
export interface ParsedAnswers { answers: Record<string, Answer>; issues: ImportIssue[]; unknownIds: string[]; answered: number; format: 'xlsx' | 'docx' | 'pdf'; templateId?: string }

const AR_DIG = '٠١٢٣٤٥٦٧٨٩'; const norm = (s: string) => s.toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
const toNum = (s: string): number | null => { const t = s.replace(/[٠-٩]/g, (d) => String(AR_DIG.indexOf(d))).replace(/[٬,\s]/g, '').replace(/٫/g, '.').replace(/[^\d.-]/g, ''); if (t === '' || t === '-' || t === '.') return null; const n = Number(t); return Number.isFinite(n) ? n : null; };
const YES = new Set(['yes', 'y', 'true', 'نعم', 'ايوه', 'اه', '1', '✓', 'x']); const NO = new Set(['no', 'n', 'false', 'لا', 'لأ', '0']);
const isChecked = (line: string) => /^[\s]*(☒|☑|✓|✔|\[x\]|x\b)/i.test(line);

/** Deterministic coercion of a raw cell/field value into the question's type. Never guesses: failures are reported as issues. */
export function coerce(q: Question, raw: string, issues: ImportIssue[]): Answer {
  const s = raw.replace(/\u00a0/g, ' ').trim(); if (s === '') return null;
  const bad = (kind: ImportIssue['kind'] = 'invalid') => { issues.push({ id: q.id, kind, raw: s }); return null; };
  switch (q.type) {
    case 'number': case 'currency': { const n = toNum(s); return n == null ? bad() : n; }
    case 'yesNo': { const k = norm(s); return YES.has(k) ? true : NO.has(k) ? false : bad(); }
    case 'date': { const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`; const d = new Date(s); return Number.isNaN(+d) ? bad() : d.toISOString().slice(0, 10); }
    case 'url': return /^(https?:\/\/|www\.)\S+$/i.test(s) || /\S+\.\S+/.test(s) ? s : bad();
    case 'singleChoice': { const m = matchOpt(q, s); return m ?? bad('unmatchedOption'); }
    case 'multiChoice': { const parts = s.split(/[;؛\n]|,(?!\d)|،/).map((x) => x.trim()).filter(Boolean); const out: string[] = []; for (const p of parts) { const m = matchOpt(q, p.replace(/^(☒|☑|✓|✔|\[x\])\s*/i, '')); if (m) out.push(m); else issues.push({ id: q.id, kind: 'unmatchedOption', raw: p }); } return out.length ? out : null; }
    case 'table': case 'repeatable': return tableFromLines(q, s);
    default: return s;
  }
}
const matchOpt = (q: Question, s: string): string | null => { const k = norm(s); return q.options?.find((o) => norm(o.value) === k || norm(o.en) === k || norm(o.ar) === k)?.value ?? null; };
const tableFromLines = (q: Question, s: string): Record<string, string>[] | null => {
  const cols = q.columns ?? []; const rows = s.split(/\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const cells = l.split('|').map((c) => c.trim()); const r: Record<string, string> = {}; cols.forEach((c, i) => { r[c.key] = cells[i] ?? ''; }); if (!cols.length) r.a = l; return r; }).filter((r) => Object.values(r).some((v) => v !== ''));
  return rows.length ? rows : null;
};
const finish = (q: Map<string, Question>, rawById: Map<string, string>, format: ParsedAnswers['format'], unknown: string[], templateId?: string, preset: Record<string, Answer> = {}): ParsedAnswers => {
  const issues: ImportIssue[] = []; const answers: Record<string, Answer> = { ...preset };
  for (const [id, raw] of rawById) { const qq = q.get(id); if (!qq) continue; const a = coerce(qq, raw, issues); if (a != null) answers[id] = a; }
  return { answers, issues, unknownIds: unknown, answered: Object.keys(answers).length, format, templateId };
};
const byId = (t: QTemplate) => new Map(t.questions.map((x) => [x.id, x]));

export async function parseXlsx(data: ArrayBuffer | Uint8Array, tpl: QTemplate): Promise<ParsedAnswers> {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load((data instanceof Uint8Array ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : data) as ArrayBuffer);
  const meta = wb.getWorksheet('_meta'); let templateId: string | undefined; meta?.eachRow((r) => { if (String(r.getCell(1).value) === 'template') templateId = String(r.getCell(2).value); });
  const ws = wb.worksheets.find((w) => w.name !== '_meta'); const qs = byId(tpl); const raw = new Map<string, string>(); const unknown: string[] = [];
  if (!ws) return finish(qs, raw, 'xlsx', unknown, templateId);
  const cell = (r: ExcelJS.Row, c: number): string => { const v = r.getCell(c).value; if (v == null) return ''; if (typeof v === 'object') { if ('richText' in v) return v.richText.map((x) => x.text).join(''); if ('result' in v) return String(v.result ?? ''); if ('text' in v) return String((v as { text: unknown }).text); if (v instanceof Date) return v.toISOString().slice(0, 10); } return String(v); };
  ws.eachRow((r, i) => { if (i === 1) return; const id = cell(r, 1).trim(); if (!id) return; if (!qs.has(id)) { unknown.push(id); return; } raw.set(id, cell(r, 9)); });
  return finish(qs, raw, 'xlsx', unknown, templateId);
}

export async function parseDocx(data: ArrayBuffer | Uint8Array, tpl: QTemplate): Promise<ParsedAnswers> {
  const zip = await JSZip.loadAsync(data); const xml = await zip.file('word/document.xml')?.async('string'); const qs = byId(tpl); const raw = new Map<string, string>(); const unknown: string[] = [];
  let templateId: string | undefined; const cp = await zip.file('docProps/custom.xml')?.async('string'); if (cp) { const m = cp.match(/name="strategyos\.template"[^>]*>\s*<vt:lpwstr>([^<]*)</); templateId = m?.[1]; }
  if (!xml) return finish(qs, raw, 'docx', unknown, templateId);
  const root = parseXml(xml); const rows = findAll(root, 'w:tr');
  for (const tr of rows) {
    const cells = tr.children.filter((c) => c.name === 'w:tc'); if (cells.length < 2) continue;
    const marker = paragraphsOf(cells[0]).map((p) => p.match(/^\[Q:([^\]]+)\]$/)?.[1]).find(Boolean); if (!marker) continue;
    if (!qs.has(marker)) { unknown.push(marker); continue; }
    raw.set(marker, answerOfCell(cells[cells.length - 1], qs.get(marker)!));
  }
  return finish(qs, raw, 'docx', unknown, templateId);
}
/** Choice questions: lines whose ☐ was changed to ☒/☑/✓/x are the chosen options; nested tables become one `a | b | c` line per filled row. */
function answerOfCell(cell: XNode, q: Question): string {
  const nested = cell.children.find((c) => c.name === 'w:tbl');
  if (nested) { const rows = findAll(nested, 'w:tr').slice(1); return rows.map((tr) => tr.children.filter((c) => c.name === 'w:tc').map((tc) => paragraphsOf(tc).join(' ').trim()).join(' | ')).filter((l) => l.replace(/[|\s]/g, '') !== '').join('\n'); }
  const lines = paragraphsOf(cell).map((l) => l.trim());
  if (q.type === 'yesNo' || q.type === 'singleChoice' || q.type === 'multiChoice') { const picked = lines.filter((l) => isChecked(l)).map((l) => l.replace(/^(☒|☑|✓|✔|\[x\]|x)\s*/i, '')); return picked.join(' ; '); }
  return lines.filter(Boolean).join('\n');
}

export async function parsePdf(data: ArrayBuffer | Uint8Array, tpl: QTemplate): Promise<ParsedAnswers> {
  const doc = await PDFDocument.load(data, { updateMetadata: false }); const form = doc.getForm(); const qs = byId(tpl); const raw = new Map<string, string>(); const unknown: string[] = []; const checks = new Map<string, string[]>();
  for (const f of form.getFields()) {
    const name = f.getName();
    if (f instanceof PDFCheckBox) { const [id, v] = name.split('::'); if (!qs.has(id)) { if (!unknown.includes(id)) unknown.push(id); continue; } if (f.isChecked() && v) checks.set(id, [...(checks.get(id) ?? []), v]); continue; }
    if (f instanceof PDFTextField) { if (!qs.has(name)) { unknown.push(name); continue; } const t = f.getText(); if (t) raw.set(name, t); }
  }
  const preset: Record<string, Answer> = {}; const issues: ImportIssue[] = [];
  for (const [id, vals] of checks) { const q = qs.get(id)!; preset[id] = q.type === 'yesNo' ? vals[0] === 'yes' : q.type === 'singleChoice' ? vals[0] : vals; }
  const res = finish(qs, raw, 'pdf', unknown, undefined, preset); res.issues.push(...issues); return res;
}

export async function parseQuestionnaireFile(name: string, data: ArrayBuffer | Uint8Array, tpl: QTemplate): Promise<ParsedAnswers> {
  const n = name.toLowerCase(); if (n.endsWith('.xlsx')) return parseXlsx(data, tpl); if (n.endsWith('.docx')) return parseDocx(data, tpl); if (n.endsWith('.pdf')) return parsePdf(data, tpl);
  throw new Error('unsupported');
}
