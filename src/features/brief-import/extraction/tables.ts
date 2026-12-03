import type { SourceRef, Table } from '../types';

/**
 * Builds a table from raw grid rows (row i = sheet row i+1). Detects the header row
 * (first row with ≥2 non-empty cells that are mostly non-numeric) and keeps the true row number of each data row.
 */
export function tableFromRows(id: string, name: string | undefined, ref: SourceRef, grid: string[][]): Table {
  const isNum = (s: string) => /^[\d.,\s٠-٩]+$/.test(s.trim()) && s.trim() !== '';
  let h = 0;
  for (let i = 0; i < Math.min(grid.length, 8); i++) {
    const cells = grid[i].filter((c) => c.trim());
    if (cells.length >= 2 && cells.filter((c) => !isNum(c)).length >= Math.ceil(cells.length * 0.7)) { h = i; break; }
  }
  const headers = (grid[h] ?? []).map((c) => c.trim());
  const rows: string[][] = []; const rowNums: number[] = [];
  for (let i = h + 1; i < grid.length; i++) if (grid[i].some((c) => c.trim())) { rows.push(grid[i]); rowNums.push(i + 1); }
  return { id, name, ref, headers, rows, rowNums, colOffset: 0 };
}
