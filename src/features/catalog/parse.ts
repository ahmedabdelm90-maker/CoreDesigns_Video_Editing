import { parseCsv } from '../brief-import/extraction/text';

export const CATALOG_LIMITS = { maxBytes: 25 * 1048576, maxRows: 20000, maxCols: 200, recommendedRows: 5000 };
export interface Sheet { name: string; headers: string[]; rows: string[][]; /** 1-based row number of every data row in the source file (for error reports) */ rowNums: number[] }
export interface ParsedFile { fileName: string; size: number; kind: 'xlsx' | 'xls' | 'csv'; sheets: Sheet[]; warnings: string[] }
export type ParseError = 'type' | 'empty' | 'unreadable' | 'tooBig' | 'tooManyRows' | 'password';
export class CatalogParseError extends Error { constructor(public code: ParseError, public detail?: string) { super(code); } }

export const extOfCatalog = (n: string) => (n.split('.').pop() ?? '').toLowerCase();
export const CATALOG_ACCEPT = '.xlsx,.xls,.csv';
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

const cellText = (v: unknown): string => {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('result' in o) return cellText(o.result);
    if (Array.isArray(o.richText)) return (o.richText as { text: string }[]).map((r) => r.text).join('');
    if ('text' in o) return String(o.text);
    if ('hyperlink' in o) return String(o.hyperlink);
    return '';
  }
  return String(v);
};

/** Decodes CSV bytes: UTF-8 (with/without BOM), UTF-16 (BOM). Windows-1256 Arabic exports are reported instead of silently garbled. */
export function decodeCsv(buf: ArrayBuffer): { text: string; warning?: string } {
  const u8 = new Uint8Array(buf);
  if (u8[0] === 0xff && u8[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(u8) };
  if (u8[0] === 0xfe && u8[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(u8) };
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(u8) }; } catch { /* not UTF-8 */ }
  return { text: new TextDecoder('windows-1256').decode(u8), warning: 'encoding' };
}

function toSheet(name: string, grid: string[][], startRow = 1): Sheet | null {
  // header = first row with ≥2 non-empty cells (or the first non-empty row for single-column files)
  let h = grid.findIndex((r) => r.filter((c) => c.trim()).length >= 2); if (h < 0) h = grid.findIndex((r) => r.some((c) => c.trim()));
  if (h < 0) return null;
  const headers = grid[h].map((c) => c.trim());
  while (headers.length && !headers[headers.length - 1]) headers.pop();
  const rows: string[][] = []; const rowNums: number[] = [];
  for (let i = h + 1; i < grid.length; i++) { const r = grid[i]; if (!r || !r.some((c) => (c ?? '').toString().trim())) continue; rows.push(headers.map((_, j) => (r[j] ?? '').toString())); rowNums.push(startRow + i); }
  return { name, headers: headers.map((x, i) => x || `Column ${i + 1}`), rows, rowNums };
}

export async function parseCatalogFile(buf: ArrayBuffer, fileName: string, onProgress?: (p: number) => void): Promise<ParsedFile> {
  const kind = extOfCatalog(fileName) as ParsedFile['kind'];
  if (!['xlsx', 'xls', 'csv'].includes(kind)) throw new CatalogParseError('type');
  if (buf.byteLength > CATALOG_LIMITS.maxBytes) throw new CatalogParseError('tooBig');
  const warnings: string[] = []; const sheets: Sheet[] = [];
  const head = new Uint8Array(buf.slice(0, 8));
  const isZip = head[0] === 0x50 && head[1] === 0x4b; const isOle = head[0] === 0xd0 && head[1] === 0xcf;
  if (kind === 'xlsx' && !isZip) throw new CatalogParseError(isOle ? 'password' : 'unreadable', isOle ? 'ole' : 'signature');
  if (kind === 'xls' && !isOle && !isZip) throw new CatalogParseError('unreadable', 'signature');
  try {
    if (kind === 'csv') {
      const { text, warning } = decodeCsv(buf); if (warning) warnings.push(warning);
      onProgress?.(30); await tick();
      const s = toSheet(fileName.replace(/\.csv$/i, ''), parseCsv(text)); if (s) sheets.push(s);
    } else if (kind === 'xlsx' && isZip) {
      const mod = await import('exceljs'); const ExcelJS: any = (mod as any).default ?? mod; const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
      let i = 0; const total = wb.worksheets.length || 1;
      for (const ws of wb.worksheets as any[]) {
        const grid: string[][] = [];
        ws.eachRow({ includeEmpty: false }, (row: any, r: number) => { const cells: string[] = []; row.eachCell({ includeEmpty: true }, (c: any, ci: number) => { cells[ci - 1] = cellText(c.value); }); for (let k = 0; k < cells.length; k++) if (cells[k] == null) cells[k] = ''; grid[r - 1] = cells; });
        for (let k = 0; k < grid.length; k++) if (!grid[k]) grid[k] = [];
        const s = toSheet(ws.name, grid); if (s) sheets.push(s);
        onProgress?.(Math.round((++i / total) * 100)); await tick();
      }
    } else { // legacy .xls (BIFF) — also accepts .xls files that are really xlsx
      const mod: any = await import('@e965/xlsx'); const X = mod.default ?? mod; const wb = X.read(new Uint8Array(buf), { type: 'array', cellDates: true });
      for (const name of wb.SheetNames as string[]) {
        const grid: string[][] = X.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '', blankrows: false }).map((r: unknown[]) => r.map(cellText));
        const s = toSheet(name, grid); if (s) sheets.push(s); await tick();
      }
    }
  } catch (e) {
    if (e instanceof CatalogParseError) throw e;
    const msg = String((e as Error)?.message ?? e); if (/password|encrypt/i.test(msg)) throw new CatalogParseError('password');
    throw new CatalogParseError('unreadable', msg.slice(0, 120));
  }
  const usable = sheets.filter((s) => s.rows.length > 0);
  if (!usable.length) throw new CatalogParseError('empty');
  const total = usable.reduce((n, s) => n + s.rows.length, 0);
  if (total > CATALOG_LIMITS.maxRows) throw new CatalogParseError('tooManyRows', String(total));
  if (usable.some((s) => s.headers.length > CATALOG_LIMITS.maxCols)) throw new CatalogParseError('unreadable', 'columns');
  if (total > CATALOG_LIMITS.recommendedRows) warnings.push('large');
  return { fileName, size: buf.byteLength, kind, sheets: usable, warnings };
}
