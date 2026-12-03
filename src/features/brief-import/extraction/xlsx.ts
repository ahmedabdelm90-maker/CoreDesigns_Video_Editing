import type { ExtractedDoc } from '../types';
import { emptyDoc } from './common';
import { tableFromRows } from './tables';

const cellText = (v: any): string => {
  if (v == null) return '';
  if (typeof v === 'object') {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if ('result' in v) return cellText(v.result);
    if ('richText' in v) return v.richText.map((r: any) => r.text).join('');
    if ('text' in v) return String(v.text);
    if ('hyperlink' in v) return String(v.text ?? v.hyperlink);
    return '';
  }
  return String(v);
};

/** Every sheet becomes a table that keeps row numbers (so a price stays tied to its product row and cell reference). */
export async function extractXlsx(buf: ArrayBuffer, meta: { id: string; name: string; size: number; category: ExtractedDoc['category'] }): Promise<ExtractedDoc> {
  const doc = emptyDoc(meta.id, meta.name, 'xlsx', meta.size, meta.category);
  try {
    const mod: any = await import('exceljs');
    const ExcelJS = mod.default ?? mod;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    doc.sheets = [];
    wb.eachSheet((ws: any) => {
      doc.sheets!.push(ws.name);
      const grid: string[][] = [];
      let maxC = 0;
      ws.eachRow({ includeEmpty: true }, (row: any, r: number) => {
        const cells: string[] = [];
        row.eachCell({ includeEmpty: true }, (c: any, ci: number) => { cells[ci - 1] = cellText(c.value); });
        for (let i = 0; i < cells.length; i++) if (cells[i] == null) cells[i] = '';
        grid[r - 1] = cells; maxC = Math.max(maxC, cells.length);
      });
      for (let i = 0; i < grid.length; i++) grid[i] = grid[i] ? grid[i] : [];
      if (!grid.some((r) => r.some((c) => c.trim()))) return;
      doc.tables.push(tableFromRows(`${meta.id}:t${doc.tables.length}`, ws.name, { sheet: ws.name }, grid));
    });
    if (!doc.tables.length) { doc.status = 'empty'; doc.message = 'empty'; }
  } catch (e) {
    doc.status = 'unreadable'; doc.message = (e as Error).message?.slice(0, 160) ?? 'unreadable';
  }
  return doc;
}
