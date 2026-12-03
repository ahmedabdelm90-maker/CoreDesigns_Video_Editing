import type { DB } from '@/repositories';
import type { Rec } from '@/types';
import { getEntity } from '@/lib/entities';
import { tx } from '@/lib/utils';
import { applicableCore } from '@/services/offers';
import { COL, businessEntity, existingValue, findExisting, isEmpty } from './merge';
import type { Proposal, ProposedEntity } from './types';

export const GAP_GROUPS = ['business', 'offers', 'pricing', 'financial', 'audience', 'competitors', 'marketing'] as const;
export type GapGroup = (typeof GAP_GROUPS)[number];
export interface Question { id: string; group: GapGroup; priority: 1 | 2 | 3; entityId: string; entityType: Proposal['entityType']; entityName: string; fieldId: string; labelEn: string; labelAr: string; reason: 'missing' | 'conflicting' | 'review' }

const BUSINESS_REQUIRED = ['overview', 'model', 'targetMarkets', 'offerOverview', 'currency', 'minPrice', 'maxPrice', 'avgPrice', 'objectives', 'usp', 'positioning', 'tone', 'sw_s', 'sw_w', 'previousPerformance', 'challenges'];
const AUD_REQUIRED = ['demographics', 'painPoints', 'motivations', 'objections'];
const COMP_REQUIRED = ['positioning', 'pricing', 'strengths', 'weaknesses'];
const PRICE_FIELDS = new Set(['pricingModel', 'fixedPrice', 'minPrice', 'maxPrice', 'discountedPrice', 'subscriptionPrice', 'quotationNote', 'originalPrice']);
const FIN_FIELDS = new Set(['unitCost', 'variableCosts', 'opCosts', 'targetCac', 'sellingPrice']);
const MKT_FIELDS = new Set(['priority', 'targetRevenue', 'targetSales', 'targetLeads', 'adBudget']);

const labelOf = (col: 'businessProfiles' | 'offers' | 'audiences' | 'competitors', key: string) => { const f = getEntity(col).fields.find((x) => x.key === key); return { en: f ? tx(f.label, 'en') : key, ar: f ? tx(f.label, 'ar') : key }; };

/**
 * Follow-up questions ONLY for what is missing / conflicting / needs review after the import.
 * A field counts as answered if the brief already has it, or an accepted / directly-supported proposal provides it — those are never asked again.
 */
export function computeGaps(db: DB, clientId: string, entities: ProposedEntity[], proposals: Proposal[], answered: Set<string> = new Set()): Question[] {
  const qs: Question[] = [];
  const has = (eid: string, f: string, rec: Rec | null) => !isEmpty(existingValue(rec, f)) || proposals.some((p) => p.entityId === eid && p.fieldId === f && p.decision !== 'rejected' && p.status !== 'conflicting' && p.status !== 'review' && p.status !== 'inferred') || answered.has(`${eid}:${f}`);
  const push = (q: Omit<Question, 'id'>) => { qs.push({ ...q, id: `${q.entityId}:${q.fieldId}` }); };

  const prof = findExisting(db, clientId, businessEntity());
  for (const f of BUSINESS_REQUIRED) if (!has('business', f, prof)) { const l = labelOf('businessProfiles', f); push({ group: 'business', priority: ['overview', 'model', 'objectives', 'offerOverview', 'minPrice', 'maxPrice'].includes(f) ? 1 : 2, entityId: 'business', entityType: 'business', entityName: '', fieldId: f, labelEn: l.en, labelAr: l.ar, reason: 'missing' }); }

  for (const e of entities.filter((x) => x.action !== 'skip')) {
    const rec = e.matchId ? db[COL[e.entityType as Exclude<typeof e.entityType, 'business'>]]?.find((r) => r.id === e.matchId) ?? null : null;
    const name = e.renamedTo || e.name;
    if (e.entityType === 'offer') {
      const draft: Record<string, unknown> = { ...(rec ?? {}) };
      for (const p of proposals.filter((x) => x.entityId === e.id && x.decision !== 'rejected')) draft[p.fieldId] = p.proposedValue;
      for (const f of applicableCore(draft as Rec)) { if (f.key === 'name' || has(e.id, f.key, rec)) continue; const l = labelOf('offers', f.key);
        push({ group: PRICE_FIELDS.has(f.key) ? 'pricing' : FIN_FIELDS.has(f.key) ? 'financial' : MKT_FIELDS.has(f.key) ? 'marketing' : f.tab === 'audience' ? 'audience' : f.tab === 'competitors' ? 'competitors' : 'offers', priority: f.key === 'kind' || PRICE_FIELDS.has(f.key) ? 1 : 2, entityId: e.id, entityType: 'offer', entityName: name, fieldId: f.key, labelEn: l.en, labelAr: l.ar, reason: 'missing' }); }
      if (!has(e.id, 'pricingModel', rec) && !qs.some((q) => q.entityId === e.id && q.group === 'pricing')) push({ group: 'pricing', priority: 1, entityId: e.id, entityType: 'offer', entityName: name, fieldId: 'pricingModel', ...(() => { const l = labelOf('offers', 'pricingModel'); return { labelEn: l.en, labelAr: l.ar }; })(), reason: 'missing' });
    } else if (e.entityType === 'audience' || e.entityType === 'competitor') {
      const col = e.entityType === 'audience' ? 'audiences' : 'competitors';
      for (const f of e.entityType === 'audience' ? AUD_REQUIRED : COMP_REQUIRED) if (!has(e.id, f, rec)) { const l = labelOf(col, f); push({ group: e.entityType === 'audience' ? 'audience' : 'competitors', priority: 2, entityId: e.id, entityType: e.entityType, entityName: name, fieldId: f, labelEn: l.en, labelAr: l.ar, reason: 'missing' }); }
    }
  }
  for (const p of proposals) if ((p.status === 'conflicting' || p.status === 'review') && p.decision === 'pending') {
    const e = entities.find((x) => x.id === p.entityId); const col = p.entityType === 'business' ? 'businessProfiles' : p.entityType === 'offer' ? 'offers' : p.entityType === 'audience' ? 'audiences' : p.entityType === 'competitor' ? 'competitors' : null; if (!col) continue;
    const l = labelOf(col, p.fieldId);
    push({ group: p.entityType === 'offer' ? (PRICE_FIELDS.has(p.fieldId) ? 'pricing' : FIN_FIELDS.has(p.fieldId) ? 'financial' : 'offers') : p.entityType === 'audience' ? 'audience' : p.entityType === 'competitor' ? 'competitors' : 'business', priority: 1, entityId: p.entityId, entityType: p.entityType, entityName: e ? e.renamedTo || e.name : '', fieldId: p.fieldId, labelEn: l.en, labelAr: l.ar, reason: p.status === 'conflicting' ? 'conflicting' : 'review' });
  }
  const seen = new Set<string>(); const out = qs.filter((q) => (seen.has(q.id) ? false : (seen.add(q.id), true)));
  return out.filter((q) => !answered.has(q.id)).sort((a, b) => GAP_GROUPS.indexOf(a.group) - GAP_GROUPS.indexOf(b.group) || a.priority - b.priority);
}

export type Lang2 = 'en' | 'ar';
const GROUP_T: Record<GapGroup, [string, string]> = { business: ['Business', 'البيزنس'], offers: ['Products & services', 'المنتجات والخدمات'], pricing: ['Pricing', 'التسعير'], financial: ['Financial', 'المالية'], audience: ['Audience', 'الجمهور'], competitors: ['Competitors', 'المنافسين'], marketing: ['Marketing objectives', 'الأهداف التسويقية'] };
export const groupLabel = (g: GapGroup, lang: Lang2) => GROUP_T[g][lang === 'ar' ? 1 : 0];
const qText = (q: Question, lang: Lang2, friendly: boolean) => {
  const l = lang === 'ar' ? q.labelAr : q.labelEn; const who = q.entityName ? (lang === 'ar' ? `بخصوص «${q.entityName}»: ` : `About "${q.entityName}": `) : '';
  const why = q.reason === 'conflicting' ? (lang === 'ar' ? ' (فيه اختلاف بين الملفات — أي رقم صحيح؟)' : ' (the files disagree — which is correct?)') : '';
  return friendly ? `${who}${l}${why}` : `${who}${l}${why}`;
};
/** Plain-text questionnaire (client-friendly, no internal jargon). Also used for the WhatsApp message. */
export function questionnaireText(qs: Question[], lang: Lang2, brand = '', opts: { whatsapp?: boolean } = {}): string {
  const head = lang === 'ar' ? `أهلاً${brand ? ` ${brand}` : ''} 👋\nراجعنا الملفات اللي بعتّوها، وعشان نكمّل الاستراتيجية محتاجين نتأكد من النقاط دي:` : `Hi${brand ? ` ${brand}` : ''} 👋\nWe reviewed the files you sent. To complete the strategy we need to confirm the following:`;
  const lines: string[] = [head, '']; let n = 1;
  for (const g of GAP_GROUPS) { const items = qs.filter((q) => q.group === g); if (!items.length) continue; lines.push(opts.whatsapp ? `*${groupLabel(g, lang)}*` : `${groupLabel(g, lang)}`); for (const q of items) lines.push(`${n++}. ${qText(q, lang, true)}`); lines.push(''); }
  lines.push(lang === 'ar' ? 'تقدر تردّ على الأرقام دي بالترتيب. شكراً! 🙏' : 'You can reply by number. Thank you! 🙏');
  return lines.join('\n');
}
