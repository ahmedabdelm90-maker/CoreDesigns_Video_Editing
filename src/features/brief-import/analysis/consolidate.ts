import type { AnalysisResult, Alt, Confidence, Proposal, ProposedEntity } from '../types';
import { norm, sameName } from './dictionary';

const valKey = (v: Proposal['proposedValue']) => Array.isArray(v) ? v.map(norm).sort().join('|') : typeof v === 'number' ? String(v) : norm(v);

/**
 * Merges the results of several documents / chunks into one proposal set:
 *  - same record across documents (same normalised name) → ONE proposed entity, sources kept;
 *  - same field, same value → single proposal (corroborated, confidence ↑);
 *  - list fields → union (de-duplicated);
 *  - same field, different scalar values → status "conflicting" with every candidate kept for the reviewer.
 * Nothing is averaged, guessed or silently dropped.
 */
export function consolidate(results: AnalysisResult[], docNames: Record<string, string> = {}): { entities: ProposedEntity[]; proposals: Proposal[]; warnings: string[] } {
  const entities: ProposedEntity[] = []; const idMap = new Map<string, string>(); const warnings: string[] = [];
  let k = 0;
  const canon = (e: AnalysisResult['entities'][number], docId: string) => {
    if (e.entityType === 'business') { idMap.set(e.id, 'business'); return; }
    const found = entities.find((x) => x.entityType === e.entityType && sameName(x.name, e.name));
    if (found) { idMap.set(e.id, found.id); if (!found.sourceDocIds.includes(docId)) found.sourceDocIds.push(docId); if (!found.categoryName && e.categoryName) found.categoryName = e.categoryName; if (!found.kind && e.kind) found.kind = e.kind; return; }
    const id = `${e.entityType}_${++k}`;
    entities.push({ id, entityType: e.entityType, name: e.name, kind: e.kind, categoryName: e.categoryName, scope: e.scope, sourceDocIds: [docId], action: 'create' });
    idMap.set(e.id, id);
  };
  for (const r of results) { for (const e of r.entities) canon(e, e.id.split(':')[0]); for (const w of r.warnings ?? []) if (!warnings.includes(w)) warnings.push(w); }

  const groups = new Map<string, AnalysisResult['proposals']>();
  for (const r of results) for (const p of r.proposals) {
    const eid = p.entityType === 'business' ? 'business' : idMap.get(p.entityId); if (!eid) continue;
    const key = `${eid}::${p.fieldId}`; const arr = groups.get(key) ?? []; arr.push({ ...p, entityId: eid, source: { ...p.source, docName: p.source.docName ?? docNames[p.source.docId] } }); groups.set(key, arr);
  }
  const proposals: Proposal[] = []; let n = 0;
  const rank: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };
  for (const [, g] of groups) {
    const head = g[0]; const isList = g.some((x) => Array.isArray(x.proposedValue));
    const base = { id: `p${++n}`, entityType: head.entityType, entityId: head.entityId, fieldId: head.fieldId, section: head.section, decision: 'pending' as const };
    const conf = (x: typeof g[number]): Confidence => x.confidence ?? 'medium';
    if (isList) {
      const seen = new Set<string>(); const items: string[] = [];
      for (const x of g) for (const it of (Array.isArray(x.proposedValue) ? x.proposedValue : [String(x.proposedValue)])) { const kk = norm(it); if (kk && !seen.has(kk)) { seen.add(kk); items.push(it); } }
      const best = g.slice().sort((a, b) => rank[conf(b)] - rank[conf(a)])[0];
      proposals.push({ ...base, proposedValue: items, source: head.source, alternatives: g.slice(1).filter((x) => x.source.docId !== head.source.docId).map((x) => ({ value: x.proposedValue, source: x.source })), status: g.some((x) => x.status === 'review') ? 'review' : head.status, confidence: conf(best), requiresReview: g.some((x) => x.requiresReview) || false, note: head.note });
      continue;
    }
    const distinct = new Map<string, typeof g>();
    for (const x of g) { const kk = valKey(x.proposedValue); distinct.set(kk, [...(distinct.get(kk) ?? []), x]); }
    if (distinct.size === 1 || head.fieldId === 'name') {
      const best = g.slice().sort((a, b) => rank[conf(b)] - rank[conf(a)])[0];
      const docs = new Set(g.map((x) => x.source.docId));
      proposals.push({ ...base, proposedValue: best.proposedValue, source: best.source, alternatives: g.filter((x) => x !== best && x.source.docId !== best.source.docId).map((x) => ({ value: x.proposedValue, source: x.source })), status: best.status, confidence: docs.size > 1 && conf(best) !== 'low' ? 'high' : conf(best), requiresReview: !!best.requiresReview, note: best.note });
    } else {
      const alts: Alt[] = g.map((x) => ({ value: x.proposedValue, source: x.source }));
      proposals.push({ ...base, proposedValue: head.proposedValue, source: head.source, alternatives: alts, status: 'conflicting', confidence: 'low', requiresReview: true, note: head.note });
    }
  }
  return { entities, proposals, warnings };
}
