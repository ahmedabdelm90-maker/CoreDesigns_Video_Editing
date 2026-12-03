import type { DB } from '@/repositories';
import type { Rec } from '@/types';
import { applicableCore, completion } from '@/services/offers';
import { COL, businessEntity, existingValue, findExisting, isEmpty } from './merge';
import { GROUPS, groupOf, type Group } from './format';
import type { ExtractedDoc, Proposal, ProposedEntity } from './types';

const REQ: Record<'business' | 'brand' | 'marketing', string[]> = { business: ['overview', 'model', 'targetMarkets', 'offerOverview', 'minPrice', 'maxPrice', 'objectives'], brand: ['usp', 'positioning', 'tone'], marketing: ['sw_s', 'sw_w', 'previousPerformance', 'challenges'] };
const AUD_REQ = ['demographics', 'painPoints', 'motivations', 'objections'];
const COMP_REQ = ['positioning', 'pricing', 'strengths', 'weaknesses'];
/** Only directly supported, non-conflicting, non-rejected proposals count as answers. Inferred / review-needed suggestions never raise the percentage. */
const counts = (p: Proposal) => p.decision !== 'rejected' && p.status === 'directly' && !p.requiresReview;

export interface Completion { before: number | null; after: number | null }
export function sectionCompletion(db: DB, clientId: string, entities: ProposedEntity[], proposals: Proposal[]): Record<Group, Completion> {
  const out = {} as Record<Group, Completion>;
  const prof = findExisting(db, clientId, businessEntity());
  const ratio = (a: number, b: number) => (b === 0 ? null : Math.round((a / b) * 100));
  for (const g of ['business', 'brand', 'marketing'] as const) {
    const req = REQ[g]; const b = req.filter((f) => !isEmpty(existingValue(prof, f))).length;
    const a = req.filter((f) => !isEmpty(existingValue(prof, f)) || proposals.some((p) => p.entityId === 'business' && p.fieldId === f && counts(p))).length;
    out[g] = { before: ratio(b, req.length), after: ratio(a, req.length) };
  }
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
  const per = (type: ProposedEntity['entityType'], req: string[] | null) => {
    const ents = entities.filter((e) => e.entityType === type && e.action !== 'skip'); const bs: number[] = []; const as: number[] = [];
    for (const e of ents) {
      const rec = e.matchId ? db[COL[type as Exclude<typeof type, 'business'>]].find((r) => r.id === e.matchId) ?? null : null; const mine = proposals.filter((p) => p.entityId === e.id && counts(p));
      if (type === 'offer') { const merged: Record<string, unknown> = { ...(rec ?? {}) }; const draft: Record<string, unknown> = { ...merged }; for (const p of mine) draft[p.fieldId] = p.proposedValue; draft.name ??= e.name; bs.push(rec ? completion(rec as Rec).pct : 0); as.push(completion({ id: e.id, createdAt: '', updatedAt: '', ...draft } as Rec).pct); }
      else if (req) { const b = req.filter((f) => !isEmpty(existingValue(rec, f))).length; const a = req.filter((f) => !isEmpty(existingValue(rec, f)) || mine.some((p) => p.fieldId === f)).length; bs.push((b / req.length) * 100); as.push((a / req.length) * 100); }
    }
    return { before: avg(bs), after: avg(as) };
  };
  out.offers = per('offer', null); out.audience = per('audience', AUD_REQ); out.competitive = per('competitor', COMP_REQ);
  return out;
}
export { applicableCore };

export interface Summary { files: number; processed: number; products: number; services: number; segments: number; competitors: number; answered: number; unanswered: number; conflicting: number; inferred: number }
export function summarize(docs: { status: ExtractedDoc['status'] }[], entities: ProposedEntity[], proposals: Proposal[], unanswered: number): Summary {
  const live = entities.filter((e) => e.action !== 'skip'); const kindOf = (e: ProposedEntity) => proposals.find((p) => p.entityId === e.id && p.fieldId === 'kind')?.proposedValue ?? e.kind;
  const offers = live.filter((e) => e.entityType === 'offer');
  return {
    files: docs.length, processed: docs.filter((d) => d.status === 'ok' || d.status === 'partial').length,
    services: offers.filter((e) => ['service'].includes(String(kindOf(e)))).length, products: offers.filter((e) => !['service'].includes(String(kindOf(e)))).length,
    segments: live.filter((e) => e.entityType === 'audience').length, competitors: live.filter((e) => e.entityType === 'competitor').length,
    answered: proposals.filter((p) => p.status === 'directly' && p.decision !== 'rejected').length, unanswered,
    conflicting: proposals.filter((p) => p.status === 'conflicting').length, inferred: proposals.filter((p) => p.status === 'inferred').length,
  };
}
export { GROUPS, groupOf };
