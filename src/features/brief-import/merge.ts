import type { Rec, CollectionName } from '@/types';
import type { DB } from '@/repositories';
import { tx } from '@/lib/utils';
import { sameName, norm } from './analysis/dictionary';
import type { ChangeLogEntry, EntityType, MergeMode, Proposal, ProposedEntity } from './types';

export const COL: Record<Exclude<EntityType, 'business'>, CollectionName> = { offer: 'offers', audience: 'audiences', competitor: 'competitors', revenueStream: 'revenueStreams' };
export const SECTION_OF: Record<EntityType, string> = { business: 'business', offer: 'offers', audience: 'audience', competitor: 'competitors', revenueStream: 'business' };

export const isEmpty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && v.length === 0);
const textOf = (v: unknown): string => Array.isArray(v) ? v.map((x) => textOf(x)).join(' | ') : v && typeof v === 'object' ? tx(v as any, 'en') || tx(v as any, 'ar') : v == null ? '' : String(v);
export const sameValue = (a: unknown, b: unknown) => norm(textOf(a)) === norm(textOf(b));
const SWOT_KEYS: Record<string, string> = { sw_s: 'strengths', sw_w: 'weaknesses', sw_o: 'opportunities', sw_t: 'threats' };

/** Existing record for a proposed entity (null when new). */
export function findExisting(db: DB, clientId: string, e: ProposedEntity): Rec | null {
  if (e.entityType === 'business') return db.businessProfiles.find((b) => b.clientId === clientId) ?? null;
  const rows = db[COL[e.entityType]].filter((r) => r.clientId === clientId);
  return rows.find((r) => sameName(tx(r.name, 'en') || tx(r.name, 'ar'), e.name) || sameName(tx(r.name, 'ar'), e.name)) ?? null;
}
export function businessEntity(): ProposedEntity { return { id: 'business', entityType: 'business', name: 'Business', sourceDocIds: [], action: 'merge' }; }

/** Current saved value of a field. Business SWOT fields live in the profile's flat keys (see entities.ts). */
export function existingValue(rec: Rec | null, fieldId: string): unknown {
  if (!rec) return undefined;
  if (fieldId === 'categoryId') return rec.categoryId;
  return rec[fieldId];
}

/** Attaches duplicate matches and drops proposals that are identical to what is already saved. */
export function compareWithExisting(db: DB, clientId: string, entities: ProposedEntity[], proposals: Proposal[]) {
  let alreadyKnown = 0;
  const ents = entities.map((e) => { const m = findExisting(db, clientId, e); return { ...e, matchId: m?.id, matchName: m ? tx(m.name, 'en') || tx(m.name, 'ar') : undefined, action: (m ? 'merge' : 'create') as ProposedEntity['action'] }; });
  const out: Proposal[] = [];
  for (const p of proposals) {
    const e = p.entityType === 'business' ? null : ents.find((x) => x.id === p.entityId);
    const rec = p.entityType === 'business' ? findExisting(db, clientId, businessEntity()) : e?.matchId ? db[COL[p.entityType as Exclude<EntityType, 'business'>]].find((r) => r.id === e.matchId) ?? null : null;
    const cur = p.fieldId === 'categoryId' ? existingCategoryName(db, rec) : existingValue(rec, p.fieldId);
    if (!isEmpty(cur)) {
      if (sameValue(cur, p.proposedValue)) { alreadyKnown++; continue; }
      if (p.status !== 'conflicting' && !(Array.isArray(p.proposedValue))) out.push({ ...p, status: 'conflicting', requiresReview: true, confidence: 'low', note: p.note }); else out.push({ ...p, requiresReview: true });
    } else out.push(p);
  }
  return { entities: ents, proposals: out, alreadyKnown };
}
const existingCategoryName = (db: DB, rec: Rec | null) => (rec?.categoryId ? tx(db.offerCategories.find((c) => c.id === rec.categoryId)?.name, 'en') : undefined);

export const effectiveValue = (p: Proposal) => p.proposedValue;

/** True when a bulk "accept all directly supported" may include this proposal: it must be directly extracted, not conflicting, and must not replace an existing saved value. */
export function bulkAcceptable(db: DB, clientId: string, entities: ProposedEntity[], p: Proposal): boolean {
  if (p.decision !== 'pending' || p.status !== 'directly' || p.requiresReview) return false;
  const e = entities.find((x) => x.id === p.entityId); if (e && e.action === 'skip') return false;
  const rec = p.entityType === 'business' ? findExisting(db, clientId, businessEntity()) : e?.matchId ? db[COL[p.entityType as Exclude<EntityType, 'business'>]].find((r) => r.id === e.matchId) ?? null : null;
  const cur = p.fieldId === 'categoryId' ? existingCategoryName(db, rec) : existingValue(rec, p.fieldId);
  return isEmpty(cur);
}

export interface CommitInput { clientId: string; mode: MergeMode; entities: ProposedEntity[]; proposals: Proposal[]; selectedSections?: string[]; importId: string; userName?: string }
export interface CommitResult { db: DB; log: ChangeLogEntry[]; applied: number; skipped: { proposal: Proposal; reason: 'existing' | 'section' | 'entitySkipped' }[] }

let seq = 0;
const newId = (p: string) => `${p}_imp${Date.now().toString(36)}${(seq++).toString(36)}`;

/**
 * Applies ACCEPTED proposals to the real collections (no parallel store). Rules:
 *  - fill (default): only writes fields that are currently empty; existing answers are never touched;
 *  - review: accepted proposals may replace existing values (the reviewer saw both side by side);
 *  - selected: like review, but only for the chosen sections.
 * Records created/updated are tagged with `importId`; every change is logged with before/after for rollback.
 */
export function commitImport(db0: DB, inp: CommitInput): CommitResult {
  const db = { ...db0 } as DB; const log: ChangeLogEntry[] = []; const skipped: CommitResult['skipped'] = []; let applied = 0;
  const now = new Date().toISOString();
  const catId = new Map<string, string>();
  const getCategory = (name: string): string => {
    const key = norm(name); if (catId.has(key)) return catId.get(key)!;
    let c = db.offerCategories.find((x) => x.clientId === inp.clientId && norm(tx(x.name, 'en')) === key || norm(tx(x.name, 'ar')) === key);
    if (!c) { c = { id: newId('oc'), clientId: inp.clientId, name, createdAt: now, updatedAt: now, importId: inp.importId } as Rec; db.offerCategories = [...db.offerCategories, c]; log.push({ col: 'offerCategories', id: c.id, action: 'create', after: { name }, label: name }); }
    catId.set(key, c.id); return c.id;
  };
  const accepted = inp.proposals.filter((p) => p.decision === 'accepted');
  const byEntity = new Map<string, Proposal[]>(); for (const p of accepted) byEntity.set(p.entityId, [...(byEntity.get(p.entityId) ?? []), p]);

  for (const [eid, props] of byEntity) {
    const ent = eid === 'business' ? businessEntity() : inp.entities.find((x) => x.id === eid); if (!ent) continue;
    if (ent.action === 'skip') { props.forEach((p) => skipped.push({ proposal: p, reason: 'entitySkipped' })); continue; }
    const allowed = props.filter((p) => { if (inp.mode === 'selected' && !(inp.selectedSections ?? []).includes(SECTION_OF[p.entityType])) { skipped.push({ proposal: p, reason: 'section' }); return false; } return true; });
    if (!allowed.length) continue;
    if (ent.entityType === 'business') {
      let prof = db.businessProfiles.find((b) => b.clientId === inp.clientId);
      const patch: Record<string, unknown> = {}; const before: Record<string, unknown> = {};
      for (const p of allowed) {
        const val = effectiveValue(p);
        const cur = prof?.[p.fieldId];
        if (inp.mode === 'fill' && !isEmpty(cur)) { skipped.push({ proposal: p, reason: 'existing' }); continue; }
        if (p.entityType === 'business' && SWOT_KEYS[p.fieldId]) { /* flat keys sw_s.. are the schema fields */ }
        before[p.fieldId] = cur ?? null; patch[p.fieldId] = val; applied++;
      }
      if (!Object.keys(patch).length) continue;
      if (!prof) { prof = { id: newId('bp'), clientId: inp.clientId, createdAt: now, updatedAt: now, swot: {}, ...patch, importId: inp.importId } as Rec; db.businessProfiles = [...db.businessProfiles, prof]; log.push({ col: 'businessProfiles', id: prof.id, action: 'create', after: patch, label: 'Business' }); }
      else { const id = prof.id; db.businessProfiles = db.businessProfiles.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: now } : b)); log.push({ col: 'businessProfiles', id, action: 'update', before, after: patch, label: 'Business' }); }
      continue;
    }
    const col = COL[ent.entityType]; const label = ent.renamedTo || ent.name;
    let rec = ent.action === 'merge' && ent.matchId ? db[col].find((r) => r.id === ent.matchId) : undefined;
    const patch: Record<string, unknown> = {}; const before: Record<string, unknown> = {};
    for (const p of allowed) {
      const fieldId = p.fieldId; let val: unknown = effectiveValue(p);
      if (fieldId === 'categoryId') { val = getCategory(String(val)); }
      if (fieldId === 'name') { if (rec) continue; val = label; }
      const cur = rec?.[fieldId];
      if (rec && inp.mode === 'fill' && !isEmpty(cur)) { skipped.push({ proposal: p, reason: 'existing' }); continue; }
      before[fieldId] = cur ?? null; patch[fieldId] = val; applied++;
    }
    if (!rec) {
      if (!patch.name) patch.name = label;
      const order = col === 'offers' ? Math.max(0, ...db.offers.filter((o) => o.clientId === inp.clientId).map((o) => +o.order || 0)) + 1 : undefined;
      rec = { id: newId(col.slice(0, 2)), clientId: inp.clientId, createdAt: now, updatedAt: now, ...(col === 'offers' ? { order, archived: 'no' } : {}), ...patch, importId: inp.importId } as Rec;
      db[col] = [...db[col], rec]; log.push({ col, id: rec.id, action: 'create', after: patch, label });
    } else if (Object.keys(patch).length) {
      const id = rec.id; db[col] = db[col].map((r) => (r.id === id ? { ...r, ...patch, updatedAt: now } : r)); log.push({ col, id, action: 'update', before, after: patch, label });
    }
  }
  return { db, log, applied, skipped };
}

/** Undoes an import where it is still safe: created records are removed only if untouched since; updated fields are restored only if they still hold the imported value. */
export function rollbackImport(db0: DB, log: ChangeLogEntry[]): { db: DB; reverted: number; kept: string[] } {
  const db = { ...db0 } as DB; let reverted = 0; const kept: string[] = [];
  for (const e of [...log].reverse()) {
    const col = e.col as CollectionName; const rec = db[col].find((r) => r.id === e.id); if (!rec) continue;
    if (e.action === 'create') {
      const changed = Object.entries(e.after).some(([k, v]) => !sameValue(rec[k], v));
      if (changed) { kept.push(`${e.label ?? e.id} (edited after import)`); continue; }
      db[col] = db[col].filter((r) => r.id !== e.id); reverted++;
    } else {
      const patch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(e.after)) { if (sameValue(rec[k], v)) patch[k] = e.before?.[k] ?? ''; else kept.push(`${e.label ?? e.id}.${k}`); }
      if (Object.keys(patch).length) { db[col] = db[col].map((r) => (r.id === e.id ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r)); reverted++; }
    }
  }
  return { db, reverted, kept };
}
