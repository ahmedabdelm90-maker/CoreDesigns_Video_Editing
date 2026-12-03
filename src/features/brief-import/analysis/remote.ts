import { analysisResultSchema, type AnalysisResult, type ExtractedDoc } from '../types';
import { chunkDocs } from './chunk';

/**
 * Remote (server-side) AI provider client. The browser NEVER holds a provider key: it calls YOUR endpoint
 * (e.g. the Supabase Edge Function `analyze-brief`, see supabase/functions/analyze-brief) which holds the key as a server secret.
 * The endpoint URL is not a secret; it is read from `VITE_BRIEF_AI_ENDPOINT`. Responses are validated with zod before use.
 */
export const aiEndpoint = (): string | null => { const v = (import.meta as any).env?.VITE_BRIEF_AI_ENDPOINT as string | undefined; return v && /^https:\/\//.test(v) ? v : null; };
export const MAX_REMOTE_CHUNKS = 40;

export interface RemoteOptions { clientId: string; instructions?: string; token?: string; fetcher?: typeof fetch; onProgress?: (done: number, total: number) => void; signal?: AbortSignal; endpoint?: string }
export async function analyzeRemote(docs: ExtractedDoc[], opts: RemoteOptions): Promise<{ results: AnalysisResult[]; failed: number }> {
  const url = opts.endpoint ?? aiEndpoint(); if (!url) throw new Error('no-endpoint');
  const chunks = chunkDocs(docs, 6000, MAX_REMOTE_CHUNKS); const f = opts.fetcher ?? fetch;
  const results: AnalysisResult[] = []; let failed = 0;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    try {
      const res = await f(url, { method: 'POST', signal: opts.signal, headers: { 'content-type': 'application/json', ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) }, body: JSON.stringify({ clientId: opts.clientId, chunkId: c.id, docId: c.docId, docName: c.docName, text: c.text, instructions: opts.instructions?.slice(0, 1000) }) });
      if (!res.ok) throw new Error(String(res.status));
      const parsed = analysisResultSchema.safeParse(await res.json());
      if (!parsed.success) throw new Error('schema');
      // namespace ids per chunk so entities from different chunks are consolidated later, not mixed up
      results.push({ ...parsed.data, entities: parsed.data.entities.map((e) => ({ ...e, id: `${c.docId}:${c.id}:${e.id}` })), proposals: parsed.data.proposals.map((p) => ({ ...p, entityId: p.entityType === 'business' ? 'business' : `${c.docId}:${c.id}:${p.entityId}`, source: { ...p.source, docId: c.docId, docName: c.docName } })) });
    } catch { failed++; }
    opts.onProgress?.(i + 1, chunks.length);
  }
  return { results, failed };
}
