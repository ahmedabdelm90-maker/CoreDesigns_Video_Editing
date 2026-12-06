// OpenAI embeddings + KB similarity search (Deno). Key comes from Edge Function Secrets only.
import { EMBED_MODEL, type KbHit } from './kb-core.ts';

export async function embed(inputs: string[], signal?: AbortSignal): Promise<{ vectors: number[][]; tokens: number }> {
  const key = Deno.env.get('OPENAI_API_KEY'); if (!key) throw new Error('provider_not_configured');
  const vectors: number[][] = []; let tokens = 0;
  for (let i = 0; i < inputs.length; i += 96) {
    const batch = inputs.slice(i, i + 96);
    let res: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await fetch('https://api.openai.com/v1/embeddings', { method: 'POST', signal, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: EMBED_MODEL, input: batch }) });
      if (res.ok || (res.status !== 429 && res.status < 500)) break;
      await new Promise((r) => setTimeout(r, 700 * 2 ** attempt));
    }
    if (!res || !res.ok) throw new Error(`embed_${res?.status ?? 'network'}`);
    const j = await res.json();
    for (const d of j.data) vectors.push(d.embedding);
    tokens += j.usage?.total_tokens ?? 0;
  }
  return { vectors, tokens };
}
export const toPgVector = (v: number[]) => `[${v.join(',')}]`;

// deno-lint-ignore no-explicit-any
export async function matchChunks(db: any, queryVec: number[], userId: string, docIds: string[] | null, k: number): Promise<KbHit[]> {
  const { data, error } = await db.rpc('kb_match_chunks', { q: toPgVector(queryVec), p_user: userId, p_docs: docIds && docIds.length ? docIds : null, p_k: k });
  if (error) throw new Error('kb_match_failed:' + error.code);
  return data as KbHit[];
}
