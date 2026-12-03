import { useData } from '@/stores/dataStore';
import type { Rec } from '@/types';
import { toOfferFields, applyBatch, buildIndex, categoryIdFor, detectCategories, materializeCategories, matchProduct, rollbackCatalogImport, UPDATE_FIELDS, type BatchOpts, type DetectedCat, type ImportChanges, type Mode, type PlannedItem, type Source } from './plan';
import type { ProductDraft } from './group';
import { persistNow } from '@/repositories/localRepository';
import { linkedRecords, linkedTotal } from '@/services/offers';

export const BATCH = 250;
export const STORAGE_BUDGET = 4_700_000; // characters; localStorage is ~5M in most browsers
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/** How many more characters fit into the browser's local storage budget. */
export const storageLeft = (): number => { try { return STORAGE_BUDGET - (localStorage.getItem('strategy-os:db:v1')?.length ?? 0); } catch { return STORAGE_BUDGET; } };
export const estimateSize = (items: PlannedItem[], sample = 40): number => {
  if (!items.length) return 0; const step = Math.max(1, Math.floor(items.length / sample)); let n = 0, c = 0;
  for (let i = 0; i < items.length; i += step) { n += JSON.stringify(toOfferFields(items[i].draft, undefined, { importId: 'ci_xxxxxxxxxxx', source: { platform: 'shopify', store: '' }, fileName: 'file.csv' })).length * 1.2 + 120; c++; }
  return Math.round((n / c) * items.length);
};

export interface ImportParams {
  clientId: string; products: ProductDraft[]; plan: DetectedCat[]; source: Source; fileName: string; files: string[]; mode: Mode; updateGroups: string[]; reviewChoices: Record<string, string[]>;
  defaultCurrency?: string; totals: { rows: number; products: number; variants: number }; userName?: string;
  sheets: { name: string; headers: string[]; mapping: string[]; rows: string[][]; rowNums: number[] }[];
}
export interface Progress { done: number; total: number; created: number; updated: number; skipped: number; failed: number }
export interface RunResult { importId: string; status: 'completed' | 'cancelled' | 'failed'; progress: Progress; failed: { key: string; name: string; rows: number[]; reason: string }[]; createdCategories: number }

/** Executes an import in batches, persisting after each batch so the UI stays responsive, a cancel keeps what was already saved, and the change-log allows rollback. */
export async function runImport(p: ImportParams, onProgress: (x: Progress) => void, shouldCancel: () => boolean): Promise<RunResult> {
  const st = useData.getState(); const importId = `ci_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const chosen = p.products.filter((x) => x.include);
  const { cats, ids } = materializeCategories(st.db, p.clientId, p.plan);
  const ix = buildIndex(st.db, p.clientId, p.source);
  const items: PlannedItem[] = chosen.map((draft) => ({ draft, categoryId: categoryIdFor(draft, p.plan, ids), match: matchProduct(draft, ix) }));
  const prog: Progress = { done: 0, total: items.length, created: 0, updated: 0, skipped: 0, failed: 0 };
  const changes: ImportChanges = { created: [], updated: [], createdCategories: cats.map((c) => c.id) };
  const failed: RunResult['failed'] = [];
  const rec: Rec = { id: importId, clientId: p.clientId, status: 'importing', platform: p.source.platform, store: p.source.store, fileName: p.fileName, files: p.files, mode: p.mode, userName: p.userName, totals: { ...p.totals, selected: items.length }, counts: { created: 0, updated: 0, skipped: 0, failed: 0 }, changes, failed: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  const first = useData.getState();
  first.applyDb({ ...first.db, offerCategories: [...first.db.offerCategories, ...cats], catalogImports: [...first.db.catalogImports, rec] });
  const order0 = Math.max(0, ...useData.getState().db.offers.filter((o) => o.clientId === p.clientId).map((o) => o.order ?? 0)) + 1;
  const bo: BatchOpts = { mode: p.mode, updateGroups: p.updateGroups, reviewChoices: p.reviewChoices, ctx: { importId, source: p.source, fileName: p.fileName, defaultCurrency: p.defaultCurrency }, orderStart: order0 };
  let status: RunResult['status'] = 'completed';
  try {
    for (let i = 0; i < items.length; i += BATCH) {
      if (shouldCancel()) { status = 'cancelled'; break; }
      const slice = items.slice(i, i + BATCH); const cur = useData.getState(); const prev = cur.db;
      const r = applyBatch(cur.db, p.clientId, slice, { ...bo, orderStart: bo.orderStart + prog.created });
      cur.applyDb(r.db);
      if (!persistNow()) { // browser storage refused the write: undo this batch so memory and storage stay identical
        cur.applyDb(prev); persistNow(); failed.push({ key: '*', name: '', rows: [], reason: 'storage' }); status = 'failed'; break;
      }
      changes.created.push(...r.changes.created); changes.updated.push(...r.changes.updated);
      for (const f of r.failed) { const it = slice.find((s) => s.draft.key === f.key)!; failed.push({ key: f.key, name: it.draft.name, rows: it.draft.rowNums, reason: f.reason }); }
      prog.created += r.created; prog.updated += r.updated; prog.skipped += r.skipped; prog.failed += r.failed.length; prog.done = Math.min(items.length, i + slice.length); onProgress({ ...prog });
      await tick();
    }
  } catch (e) { status = 'failed'; failed.push({ key: '*', name: '', rows: [], reason: String((e as Error)?.message ?? e).slice(0, 160) }); }
  // not-imported records = invalid (excluded because of errors) + user-excluded; the invalid ones are kept (raw rows) so they can be corrected and retried
  const rejected = p.products.filter((x) => !x.include && x.issues.some((i) => i.severity === 'error'));
  const retryKeys = new Set([...rejected.map((x) => x.key), ...failed.map((f) => f.key)]);
  const retryProducts = p.products.filter((x) => retryKeys.has(x.key));
  const retrySheets = p.sheets.map((sh) => { const want = new Set(retryProducts.filter((x) => x.sheet === sh.name).flatMap((x) => x.rowNums)); const idx = sh.rowNums.map((n, i) => (want.has(n) ? i : -1)).filter((i) => i >= 0).slice(0, 1000); return { name: sh.name, headers: sh.headers, mapping: sh.mapping, rows: idx.map((i) => sh.rows[i]), rowNums: idx.map((i) => sh.rowNums[i]) }; }).filter((x) => x.rows.length);
  const retry = rejected.map((x) => ({ key: x.key, name: x.name, rows: x.rowNums, reason: x.issues.filter((i) => i.severity === 'error').map((i) => i.code).join(',') }));
  const fin = useData.getState();
  fin.update('catalogImports', importId, { status, counts: { created: prog.created, updated: prog.updated, skipped: prog.skipped + (p.products.length - chosen.length - rejected.length), failed: prog.failed + rejected.length }, changes, failed: [...failed, ...retry].slice(0, 1000), retrySheets, finishedAt: new Date().toISOString() });
  return { importId, status, progress: prog, failed, createdCategories: cats.length };
}

export function rollbackImportRecord(importId: string): { removed: number; restored: number; kept: number } | null {
  const st = useData.getState(); const rec = st.db.catalogImports.find((r) => r.id === importId); if (!rec || rec.status === 'rolledBack') return null;
  const r = rollbackCatalogImport(st.db, rec.changes as ImportChanges, (id) => linkedTotal(linkedRecords(st.db, rec.clientId as string, id)) + (st.db.productGroups.some((g) => g.clientId === rec.clientId && (g.offerIds ?? []).includes(id)) ? 1 : 0));
  st.applyDb({ ...r.db, catalogImports: r.db.catalogImports.map((x) => (x.id === importId ? { ...x, status: 'rolledBack', rolledBackAt: new Date().toISOString(), rollback: { removed: r.removed, restored: r.restored, kept: r.kept } } : x)) });
  return { removed: r.removed, restored: r.restored, kept: r.kept.length };
}
export { UPDATE_FIELDS, detectCategories };
