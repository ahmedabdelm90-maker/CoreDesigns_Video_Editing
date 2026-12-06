import type { DB } from '@/repositories';
import type { Lang, Bi } from '@/types';
import { ENTITIES } from '@/lib/entities';
import { tx } from '@/lib/utils';

/**
 * Phase 1 client context = STRUCTURED queries over the selected client's own records (no RAG / vectors yet).
 * Only collections on the allow-list, only rows with this clientId, and confidential financial/contact fields are never sent.
 * The server treats this text as untrusted data. Missing values are omitted (never rendered as 0).
 */
export interface CtxSource { id: string; label: string; kind: string }
export interface ClientContext { sources: CtxSource[]; text: string; counts: Record<string, number> }

const ALLOW: { col: keyof DB; kind: string; max: number }[] = [
  { col: 'businessProfiles', kind: 'businessBrief', max: 1 }, { col: 'offers', kind: 'offer', max: 12 }, { col: 'audiences', kind: 'audience', max: 8 },
  { col: 'competitors', kind: 'competitor', max: 8 }, { col: 'plans', kind: 'plan', max: 6 }, { col: 'pillars', kind: 'pillar', max: 8 },
  { col: 'topics', kind: 'topic', max: 10 }, { col: 'angles', kind: 'angle', max: 10 }, { col: 'concepts', kind: 'creativeConcept', max: 8 },
  { col: 'campaigns', kind: 'campaign', max: 8 }, { col: 'tests', kind: 'creativeTest', max: 8 }, { col: 'learnings', kind: 'learning', max: 10 },
];
const BLOCKED = /(cost|margin|cac|payment|commission|phone|email|whatsapp|password|token|iban|account|salary)/i;
export const MAX_CONTEXT = 20000; const PER_RECORD = 900;

const val = (v: unknown, lang: Lang): string => {
  if (v == null || v === '') return '';
  if (Array.isArray(v)) return v.map((x) => val(x, lang)).filter(Boolean).join(', ');
  if (typeof v === 'object') return tx(v as Bi, lang);
  return String(v);
};

export function buildClientContext(db: DB, clientId: string, lang: Lang, opts: { year?: number; month?: number } = {}): ClientContext {
  const sources: CtxSource[] = []; const parts: string[] = []; const counts: Record<string, number> = {}; let n = 0; let total = 0;
  const client = db.clients.find((c) => c.id === clientId);
  if (!client) return { sources, text: '', counts };
  const push = (label: string, kind: string, body: string) => {
    if (!body.trim()) return; const id = `S${++n}`; const chunk = `[${id}] ${kind}: ${label}\n${body}`;
    if (total + chunk.length > MAX_CONTEXT) return; total += chunk.length; parts.push(chunk); sources.push({ id, label, kind });
  };
  push(String(client.name ?? ''), 'client', [`industry: ${val(client.industry, lang)}`, `status: ${val(client.status, lang)}`, `currency: ${val(client.currency, lang)}`].filter((l) => !l.endsWith(': ')).join('\n'));
  if (opts.year != null && opts.month != null) parts.unshift(`Reporting period: ${opts.year}-${String(opts.month + 1).padStart(2, '0')}`);
  for (const { col, kind, max } of ALLOW) {
    const ent = ENTITIES[col as keyof typeof ENTITIES]; if (!ent) continue;
    const rows = (db[col] as any[]).filter((r) => r.clientId === clientId).slice(0, max); counts[kind] = rows.length;
    for (const r of rows) {
      const body = ent.fields.filter((f) => !BLOCKED.test(f.key)).map((f) => { const v = val(r[f.key], lang); return v ? `- ${tx(f.label, lang)}: ${v}` : ''; }).filter(Boolean).join('\n').slice(0, PER_RECORD);
      push(val(r[ent.titleKey], lang) || String(r.id), kind, body);
    }
  }
  return { sources, text: parts.join('\n\n'), counts };
}
