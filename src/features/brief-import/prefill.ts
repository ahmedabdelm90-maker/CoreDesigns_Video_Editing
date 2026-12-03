import { COLLECTIONS } from '@/types';
import type { DB } from '@/repositories';
import { OPTIONS } from '@/lib/options';
import type { ImportRecord, Proposal, ProposedEntity, Source } from './types';

/** An empty workspace: onboarding analysis must never compare with (or leak from) another client's data. */
export const emptyDb = (): DB => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB;

export type FieldState = 'extracted' | 'review' | 'missing';
export interface FieldMeta { state: FieldState; source?: Source; note?: string }
export interface DetectedOffer { id: string; name: string; kind: string; include: boolean }
export interface PrefillResult {
  values: Record<string, unknown>; meta: Record<string, FieldMeta>;
  offers: DetectedOffer[]; competitors: string[]; audiences: { id: string; name: string }[];
}

/** Wizard form key → (entity, brief field). `list` joins list proposals into the form's array/lines. */
const BUSINESS_KEYS: Record<string, string> = {
  name: 'clientName', industry: 'industry', overview: 'overview', model: 'model', offerModel: 'offerModel', offerOverview: 'offerOverview', currency: 'currency',
  minPrice: 'minPrice', maxPrice: 'maxPrice', avgPrice: 'avgPrice', pricingNotes: 'pricingNotes', positioning: 'positioning', challenges: 'challenges', previousPerformance: 'previousPerformance',
  objectives: 'objectives', objective: 'objective', usp: 'usp', tone: 'tone', channels: 'channels', monthlyBudget: 'monthlyBudget', kpis: 'kpis',
};
const ARRAY_KEYS = new Set(['objectives', 'kpis', 'channels']);
const NUMERIC = new Set(['minPrice', 'maxPrice', 'avgPrice', 'monthlyBudget']);
/** Free text lists shown as one textarea (one item per line). */
const TEXT_LIST = new Set(['challenges']);

const toArr = (v: Proposal['proposedValue']): string[] => (Array.isArray(v) ? v : String(v).split(/\r?\n|[;؛]/)).map((x) => String(x).trim()).filter(Boolean);
const normTxt = (s: string) => s.toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const PLATFORM_WORDS: [string, string[]][] = [['facebook', ['facebook', 'فيسبوك', 'فيس بوك', 'meta']], ['instagram', ['instagram', 'انستجرام', 'إنستجرام', 'انستغرام']], ['tiktok', ['tiktok', 'تيك توك', 'تيكتوك']], ['linkedin', ['linkedin', 'لينكد']], ['youtube', ['youtube', 'يوتيوب']], ['snapchat', ['snapchat', 'سناب']]];
/** Channel text ("Facebook, تيك توك") → platform option values. Unknown words are not invented as channels. */
export function channelsFromText(items: string[]): string[] {
  const out = new Set<string>(); const known = new Set(OPTIONS.platform.map((o) => o.value as string));
  for (const it of items) { const n = normTxt(it); for (const [v, ws] of PLATFORM_WORDS) if (ws.some((w) => n.includes(normTxt(w))) && known.has(v)) out.add(v); }
  return [...out];
}

export function buildPrefill(imp: ImportRecord): PrefillResult {
  const values: Record<string, unknown> = {}; const meta: Record<string, FieldMeta> = {};
  const biz = imp.proposals.filter((p) => p.entityType === 'business');
  const note = (p: Proposal) => p.note;
  const state = (p: Proposal): FieldState => (p.status === 'directly' && !p.requiresReview ? 'extracted' : 'review');
  for (const [key, fid] of Object.entries(BUSINESS_KEYS)) {
    const p = biz.find((x) => x.fieldId === fid && x.status !== 'missing');
    if (!p) continue;
    if (ARRAY_KEYS.has(key)) { const arr = toArr(p.proposedValue); const val = key === 'channels' ? channelsFromText(arr) : arr; if (!val.length) { if (key === 'channels') meta[key] = { state: 'review', source: p.source, note: 'unmatchedChannels' }; continue; } values[key] = val; }
    else if (NUMERIC.has(key)) { const n = Number(p.proposedValue); if (!Number.isFinite(n)) continue; values[key] = n; }
    else if (TEXT_LIST.has(key)) values[key] = toArr(p.proposedValue).join('\n');
    else if (key === 'offerModel') { const v = String(p.proposedValue); if (!OPTIONS.offerType.some((o) => o.value === v)) { values[key] = ''; meta[key] = { state: 'review', source: p.source, note: 'unknownOffer' }; continue; } values[key] = v; }
    else if (key === 'currency') { const v = String(p.proposedValue).toUpperCase(); if (!OPTIONS.currency.some((o) => o.value === v)) continue; values[key] = v; }
    else values[key] = String(p.proposedValue);
    meta[key] = { state: state(p), source: p.source, note: note(p) };
  }
  // Audience: the first detected segment feeds the wizard's single "primary audience" step; the rest are created as extra segments on approval.
  const audiences = imp.entities.filter((e) => e.entityType === 'audience' && e.action !== 'skip').map((e) => ({ id: e.id, name: e.renamedTo ?? e.name }));
  const a0 = audiences[0];
  if (a0) {
    const ap = imp.proposals.filter((p) => p.entityType === 'audience' && p.entityId === a0.id && p.status !== 'missing');
    values.audienceName = a0.name; const nameSrc = ap[0]?.source; meta.audienceName = { state: 'review', source: nameSrc, note: 'segment' };
    const demo = ap.find((p) => p.fieldId === 'demographics'); if (demo) { values.audienceDemo = String(demo.proposedValue); meta.audienceDemo = { state: state(demo), source: demo.source }; }
    const pain = ap.find((p) => p.fieldId === 'painPoints'); if (pain) { values.pain = toArr(pain.proposedValue).join('\n'); meta.pain = { state: state(pain), source: pain.source }; }
  }
  const offers: DetectedOffer[] = imp.entities.filter((e) => e.entityType === 'offer' && e.action !== 'skip').map((e) => ({ id: e.id, name: e.renamedTo ?? e.name, kind: kindOf(imp, e), include: true }));
  const competitors = imp.entities.filter((e) => e.entityType === 'competitor' && e.action !== 'skip').map((e) => e.renamedTo ?? e.name);
  if (competitors.length) { values.competitors = competitors; meta.competitors = { state: 'review', source: imp.proposals.find((p) => p.entityType === 'competitor')?.source, note: 'competitors' }; }
  return { values, meta, offers, competitors, audiences };
}

function kindOf(imp: ImportRecord, e: ProposedEntity): string {
  const k = imp.proposals.find((p) => p.entityType === 'offer' && p.entityId === e.id && p.fieldId === 'kind');
  return String(k?.proposedValue ?? e.kind ?? 'product');
}

/** The brief questions the onboarding form asks, with which ones are required for the completion %. */
export const QUESTIONS: { key: string; required: boolean; step: number }[] = [
  { key: 'name', required: true, step: 0 }, { key: 'industry', required: true, step: 0 }, { key: 'overview', required: true, step: 0 }, { key: 'model', required: true, step: 0 },
  { key: 'offerModel', required: true, step: 1 }, { key: 'offerOverview', required: true, step: 1 }, { key: 'currency', required: false, step: 1 }, { key: 'minPrice', required: true, step: 1 }, { key: 'maxPrice', required: true, step: 1 }, { key: 'avgPrice', required: false, step: 1 }, { key: 'pricingNotes', required: false, step: 1 },
  { key: 'objectives', required: true, step: 2 }, { key: 'objective', required: true, step: 2 }, { key: 'challenges', required: false, step: 2 }, { key: 'previousPerformance', required: false, step: 2 },
  { key: 'usp', required: false, step: 3 }, { key: 'positioning', required: false, step: 3 }, { key: 'tone', required: false, step: 3 },
  { key: 'audienceName', required: true, step: 4 }, { key: 'audienceDemo', required: false, step: 4 }, { key: 'pain', required: false, step: 4 }, { key: 'competitors', required: false, step: 4 },
  { key: 'channels', required: true, step: 5 }, { key: 'monthlyBudget', required: false, step: 6 }, { key: 'kpis', required: false, step: 6 },
];
export const hasValue = (v: unknown) => v != null && v !== '' && !(Array.isArray(v) && v.length === 0) && !(typeof v === 'number' && Number.isNaN(v));

export interface OnboardingSummary { total: number; answered: number; unanswered: number; review: number; products: number; services: number; completion: number; requiredLeft: string[]; firstMissingStep: number }
export function summarizeOnboarding(values: Record<string, unknown>, meta: Record<string, FieldMeta>, offers: DetectedOffer[], edited: Set<string> = new Set()): OnboardingSummary {
  const answered = QUESTIONS.filter((q) => hasValue(values[q.key]));
  const missing = QUESTIONS.filter((q) => !hasValue(values[q.key]));
  const req = QUESTIONS.filter((q) => q.required); const reqDone = req.filter((q) => hasValue(values[q.key]));
  const review = answered.filter((q) => meta[q.key]?.state === 'review' && !edited.has(q.key)).length;
  const inc = offers.filter((o) => o.include);
  return {
    total: QUESTIONS.length, answered: answered.length, unanswered: missing.length, review,
    products: inc.filter((o) => o.kind !== 'service').length, services: inc.filter((o) => o.kind === 'service').length,
    completion: req.length ? Math.round((reqDone.length / req.length) * 100) : 0,
    requiredLeft: req.filter((q) => !hasValue(values[q.key])).map((q) => q.key),
    firstMissingStep: (missing.find((q) => q.required) ?? missing[0])?.step ?? 0,
  };
}
export const sourceLabel = (s: Source | undefined, ar: boolean): string => {
  if (!s) return ''; const bits = [s.docName ?? '']; if (s.sheet) bits.push(`${ar ? 'ورقة' : 'sheet'} ${s.sheet}${s.cell ? ` ${s.cell}` : s.row ? ` #${s.row}` : ''}`); else if (s.page) bits.push(`${ar ? 'صفحة' : 'p.'} ${s.page}`); else if (s.paragraph) bits.push(`${ar ? 'فقرة' : '¶'} ${s.paragraph}`);
  return bits.filter(Boolean).join(' · ');
};
