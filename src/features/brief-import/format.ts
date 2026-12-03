import type { DB } from '@/repositories';
import { getEntity } from '@/lib/entities';
import { optLabel } from '@/lib/options';
import { fmtNum, tx } from '@/lib/utils';
import type { Lang } from '@/types';
import type { EntityType, Proposal, Source } from './types';

const COLS = { business: 'businessProfiles', offer: 'offers', audience: 'audiences', competitor: 'competitors', revenueStream: 'revenueStreams' } as const;
export const fieldDef = (type: EntityType, fieldId: string) => getEntity(COLS[type]).fields.find((f) => f.key === fieldId);
export const fieldLabel = (type: EntityType, fieldId: string, lang: Lang) => { if (fieldId === 'name') return lang === 'ar' ? 'الاسم' : 'Name'; const f = fieldDef(type, fieldId); return f ? tx(f.label, lang) : fieldId; };

export function fmtValue(type: EntityType, fieldId: string, v: unknown, lang: Lang, db?: DB): string {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (Array.isArray(v)) return v.map((x) => tx(x as any, lang)).join(' • ');
  const f = fieldDef(type, fieldId);
  if (fieldId === 'categoryId') return (db?.offerCategories.find((c) => c.id === v)?.name && tx(db.offerCategories.find((c) => c.id === v)!.name, lang)) || String(v);
  if (f?.type === 'select' && typeof f.options === 'string' && typeof v === 'string') return optLabel(f.options, v, lang);
  if (typeof v === 'number') return fmtNum(v, lang);
  return tx(v as any, lang);
}

export type Group = 'business' | 'brand' | 'offers' | 'audience' | 'competitive' | 'marketing';
export const GROUPS: Group[] = ['business', 'brand', 'offers', 'audience', 'competitive', 'marketing'];
const BRAND = new Set(['usp', 'uvp', 'positioning', 'personality', 'tone', 'guidelines']);
const MKT = new Set(['sw_s', 'sw_w', 'sw_o', 'sw_t', 'previousPerformance', 'customerJourney', 'challenges', 'opportunities']);
export const groupOf = (type: EntityType, fieldId: string): Group => type === 'offer' ? 'offers' : type === 'audience' ? 'audience' : type === 'competitor' ? 'competitive' : type === 'business' ? (BRAND.has(fieldId) ? 'brand' : MKT.has(fieldId) ? 'marketing' : 'business') : 'business';

export function sourceLabel(s: Source, lang: Lang): string {
  const parts = [s.docName ?? s.docId];
  if (s.sheet) parts.push(s.cell ? `${s.sheet}!${s.cell}` : s.sheet);
  else { if (s.page) parts.push(`${lang === 'ar' ? 'ص' : 'p.'}${s.page}`); if (s.paragraph) parts.push(`${lang === 'ar' ? 'فقرة' : '¶'}${s.paragraph}`); }
  return parts.join(' · ');
}
export const noteKey = (p: Proposal): string | null => (p.note && ['derived', 'startingFrom', 'kindFromSection', 'bizPrice', 'period', 'userAnswer', 'fragment'].includes(p.note) ? p.note : null);
