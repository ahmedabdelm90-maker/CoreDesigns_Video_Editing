import { sameValue } from './merge';
import type { Alt, Proposal, ProposedEntity } from './types';

/** Pure editing helpers for the review UI (merge / split / rename / choose among conflicting values). */
export interface State { entities: ProposedEntity[]; proposals: Proposal[] }

export function mergeEntities(s: State, fromId: string, toId: string): State {
  if (fromId === toId) return s;
  const from = s.entities.find((e) => e.id === fromId); const to = s.entities.find((e) => e.id === toId); if (!from || !to || from.entityType !== to.entityType) return s;
  const proposals: Proposal[] = []; const moved: Proposal[] = [];
  for (const p of s.proposals) (p.entityId === fromId ? moved : proposals).push(p);
  for (const m of moved) {
    const i = proposals.findIndex((p) => p.entityId === toId && p.fieldId === m.fieldId);
    if (i < 0) { proposals.push({ ...m, entityId: toId }); continue; }
    const t = proposals[i];
    if (Array.isArray(t.proposedValue) && Array.isArray(m.proposedValue)) { const have = new Set(t.proposedValue.map((x) => x.toLowerCase())); proposals[i] = { ...t, proposedValue: [...t.proposedValue, ...m.proposedValue.filter((x) => !have.has(x.toLowerCase()))] }; continue; }
    if (sameValue(t.proposedValue, m.proposedValue) || m.fieldId === 'name') continue;
    const alts: Alt[] = [...(t.alternatives.length ? t.alternatives : [{ value: t.proposedValue, source: t.source }]), { value: m.proposedValue, source: m.source }];
    proposals[i] = { ...t, status: 'conflicting', confidence: 'low', requiresReview: true, alternatives: alts, decision: 'pending' };
  }
  return { proposals, entities: s.entities.filter((e) => e.id !== fromId).map((e) => (e.id === toId ? { ...e, sourceDocIds: [...new Set([...e.sourceDocIds, ...from.sourceDocIds])], matchId: e.matchId ?? from.matchId, matchName: e.matchName ?? from.matchName } : e)) };
}
/** Copies an entity (and its proposals) under a new id so the reviewer can keep two records where the analysis found one. */
export function splitEntity(s: State, id: string): State {
  const e = s.entities.find((x) => x.id === id); if (!e) return s;
  const nid = `${id}_s${s.entities.length}`;
  const copy: ProposedEntity = { ...e, id: nid, name: `${e.name} (2)`, renamedTo: undefined, matchId: undefined, matchName: undefined, action: 'create' };
  const props = s.proposals.filter((p) => p.entityId === id).map((p, i) => ({ ...p, id: `${p.id}_s${i}`, entityId: nid, fieldId: p.fieldId, proposedValue: p.fieldId === 'name' ? copy.name : p.proposedValue, decision: 'pending' as const }));
  return { entities: [...s.entities, copy], proposals: [...s.proposals, ...props] };
}
export const renameEntity = (s: State, id: string, name: string): State => ({ ...s, entities: s.entities.map((e) => (e.id === id ? { ...e, renamedTo: name.trim() || undefined } : e)) });
export const removeEntity = (s: State, id: string): State => ({ ...s, entities: s.entities.map((e) => (e.id === id ? { ...e, action: 'skip' } : e)) });
export const setAction = (s: State, id: string, action: ProposedEntity['action']): State => ({ ...s, entities: s.entities.map((e) => (e.id === id ? { ...e, action } : e)) });
export const decide = (s: State, pid: string, decision: Proposal['decision']): State => ({ ...s, proposals: s.proposals.map((p) => (p.id === pid ? { ...p, decision } : p)) });
/** Editing a value counts as the user's own answer: accepted + marked edited. */
export const editValue = (s: State, pid: string, value: Proposal['proposedValue']): State => ({ ...s, proposals: s.proposals.map((p) => (p.id === pid ? { ...p, proposedValue: value, edited: true, decision: 'accepted', requiresReview: false } : p)) });
/** Choosing one of several conflicting values resolves the conflict (the choice is recorded as the user's decision). */
export const chooseAlt = (s: State, pid: string, alt: Alt): State => ({ ...s, proposals: s.proposals.map((p) => (p.id === pid ? { ...p, proposedValue: alt.value, source: alt.source, decision: 'accepted', requiresReview: false, edited: true } : p)) });
export const decideMany = (s: State, ids: Set<string>, decision: Proposal['decision']): State => ({ ...s, proposals: s.proposals.map((p) => (ids.has(p.id) ? { ...p, decision } : p)) });
