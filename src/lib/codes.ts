import type { CollectionName, Rec } from '@/types';
const PREFIX: Partial<Record<CollectionName, [string, string]>> = { concepts: ['creativeId', 'CR'], content: ['contentId', 'CT'], tests: ['testId', 'TS'] };
/** Generates human-readable IDs like ELV-CR-007 (client code + type + running number). */
export function autoCode(col: CollectionName, rows: Rec[], client?: Rec) {
  const p = PREFIX[col]; if (!p) return {};
  const code = client?.code ?? 'XX';
  const max = rows.filter((r) => r.clientId === client?.id).reduce((m, r) => Math.max(m, parseInt(String(r[p[0]] ?? '').split('-').pop() ?? '0', 10) || 0), 0);
  return { [p[0]]: `${code}-${p[1]}-${String(max + 1).padStart(3, '0')}` };
}
