// Edge Function "kb" (Deno) — private knowledge library per user. Actions: start | append | finish | abort | delete | search.
// Secrets: OPENAI_API_KEY (embeddings). Auto: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
// Optional env: KB_MAX_DOCS (50), KB_MAX_FILE_BYTES (20971520), KB_DAILY_EMBED_TOKENS (2000000), KB_TOP_K (6).
// Security: JWT verified; every query is filtered by the verified user id; the browser never gets write access to kb_* tables.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { cors, json } from '../_shared/cors.ts';
import { chunkParts, EMBED_MODEL, MAX_BATCH_CHARS, MAX_CHUNKS_PER_DOC, locator, type Part } from '../_shared/kb-core.ts';
import { embed, toPgVector, matchChunks } from '../_shared/embed.ts';
import { dayStartISO, estimateCost } from '../_shared/ai-core.ts';

const env = (k: string, d?: string) => Deno.env.get(k) ?? d;
const num = (k: string, d: number) => { const n = Number(env(k)); return Number.isFinite(n) && n > 0 ? n : d; };
const KINDS = ['book', 'summary', 'other'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const authz = req.headers.get('authorization') ?? '';
  if (!authz.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
  const url = env('SUPABASE_URL')!;
  const { data: u, error: uerr } = await createClient(url, env('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authz } } }).auth.getUser(authz.slice(7));
  if (uerr || !u?.user) return json({ error: 'unauthorized' }, 401);
  const uid = u.user.id; const db = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY')!);
  // deno-lint-ignore no-explicit-any
  let b: any; try { b = await req.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  const own = async (id: unknown) => { if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return null; const { data } = await db.from('kb_documents').select('*').eq('id', id).eq('user_id', uid).maybeSingle(); return data; };

  try {
    // ---- start: create the document row (quota + duplicate checks) ----
    if (b.action === 'start') {
      const title = String(b.title ?? '').trim().slice(0, 200); if (!title) return json({ error: 'title_required' }, 400);
      const size = Number(b.sizeBytes ?? 0); if (size > num('KB_MAX_FILE_BYTES', 20971520)) return json({ error: 'file_too_large', max: num('KB_MAX_FILE_BYTES', 20971520) }, 413);
      if (typeof b.contentHash !== 'string' || !/^[0-9a-f]{64}$/.test(b.contentHash)) return json({ error: 'hash_required' }, 400);
      const { count } = await db.from('kb_documents').select('id', { count: 'exact', head: true }).eq('user_id', uid);
      if ((count ?? 0) >= num('KB_MAX_DOCS', 50)) return json({ error: 'doc_limit_reached', max: num('KB_MAX_DOCS', 50) }, 429);
      const { data: dupe } = await db.from('kb_documents').select('id,title,status').eq('user_id', uid).eq('content_hash', b.contentHash).maybeSingle();
      if (dupe) return json({ error: 'duplicate', existing: dupe }, 409);
      const { data: doc, error } = await db.from('kb_documents').insert({ user_id: uid, title, kind: KINDS.includes(b.kind) ? b.kind : 'book', file_name: String(b.fileName ?? '').slice(0, 200), mime: String(b.mime ?? '').slice(0, 100), size_bytes: size || null, language: b.language === 'en' ? 'en' : b.language === 'ar' ? 'ar' : null, page_count: Number.isInteger(b.pageCount) ? b.pageCount : null, content_hash: b.contentHash, embedding_model: EMBED_MODEL }).select('id').single();
      if (error || !doc) { console.error('kb_start_failed', error?.code, error?.message); return json({ error: 'server_error', step: 'start', code: error?.code ?? null }, 500); }
      const path = `${uid}/${doc.id}/${String(b.fileName ?? 'file').replace(/[^\w.\-]+/g, '_').slice(0, 100)}`;
      await db.from('kb_documents').update({ storage_path: path }).eq('id', doc.id);
      return json({ documentId: doc.id, storagePath: path });
    }

    // ---- append: chunk + embed + store one batch of parts (idempotent by batchIndex) ----
    if (b.action === 'append') {
      const doc = await own(b.documentId); if (!doc) return json({ error: 'not_found' }, 404);
      if (doc.status !== 'processing') return json({ error: 'not_processing' }, 409);
      const idx = Number(b.batchIndex); if (!Number.isInteger(idx) || idx < 0) return json({ error: 'bad_batch' }, 400);
      if (idx <= doc.last_batch) return json({ ok: true, skipped: true, chunkCount: doc.chunk_count });
      const parts: Part[] = Array.isArray(b.parts) ? b.parts.slice(0, 2000).map((p: Part) => ({ page: Number.isInteger(p.page) ? p.page : undefined, section: typeof p.section === 'string' ? p.section.slice(0, 200) : undefined, text: String(p.text ?? '') })) : [];
      if (parts.reduce((n, p) => n + p.text.length, 0) > MAX_BATCH_CHARS * 1.5) return json({ error: 'batch_too_large' }, 413);
      const chunks = chunkParts(parts); if (!chunks.length) return json({ ok: true, chunkCount: doc.chunk_count, added: 0 });
      if (doc.chunk_count + chunks.length > MAX_CHUNKS_PER_DOC) return json({ error: 'too_many_chunks', max: MAX_CHUNKS_PER_DOC }, 413);
      // daily embedding budget
      const { data: todayRows } = await db.from('ai_usage_log').select('input_tokens').eq('user_id', uid).eq('mode', 'kb_ingest').gte('created_at', dayStartISO(new Date(), Number(env('AI_DAY_OFFSET_MIN', '120'))));
      const usedToday = (todayRows ?? []).reduce((n: number, r: { input_tokens: number | null }) => n + (r.input_tokens ?? 0), 0);
      if (usedToday >= num('KB_DAILY_EMBED_TOKENS', 2_000_000)) return json({ error: 'daily_embedding_limit' }, 429);
      const { vectors, tokens } = await embed(chunks.map((c) => c.content));
      const rows = chunks.map((c, i) => ({ document_id: doc.id, user_id: uid, ord: doc.chunk_count + i, content: c.content, page_from: c.page_from, page_to: c.page_to, section: c.section, token_count: c.token_count, embedding: toPgVector(vectors[i]) }));
      const { error } = await db.from('kb_chunks').insert(rows);
      if (error) { console.error('kb_chunks_insert_failed', error.code, error.message); return json({ error: 'server_error', step: 'insert_chunks', code: error.code }, 500); }
      await db.from('kb_documents').update({ chunk_count: doc.chunk_count + rows.length, embedding_tokens: doc.embedding_tokens + tokens, last_batch: idx }).eq('id', doc.id);
      const { data: price } = await db.from('ai_model_pricing').select('input_per_mtok,output_per_mtok').eq('provider', 'openai').eq('model', EMBED_MODEL).maybeSingle();
      await db.from('ai_usage_log').insert({ user_id: uid, client_ref: null, mode: 'kb_ingest', provider: 'openai', model: EMBED_MODEL, input_tokens: tokens, output_tokens: null, est_cost_usd: estimateCost({ input: tokens, output: 0 }, price ?? null), status: 'ok', embedding_tokens: tokens });
      return json({ ok: true, added: rows.length, chunkCount: doc.chunk_count + rows.length });
    }

    // ---- finish / abort ----
    if (b.action === 'finish') {
      const doc = await own(b.documentId); if (!doc) return json({ error: 'not_found' }, 404);
      if (doc.chunk_count === 0) { await db.from('kb_documents').update({ status: 'failed', error: 'no_text' }).eq('id', doc.id); return json({ error: 'no_text' }, 422); }
      await db.from('kb_documents').update({ status: 'ready', error: null, page_count: Number.isInteger(b.pageCount) ? b.pageCount : doc.page_count }).eq('id', doc.id);
      return json({ ok: true, chunkCount: doc.chunk_count });
    }
    if (b.action === 'abort' || b.action === 'delete') {
      const doc = await own(b.documentId); if (!doc) return json({ ok: true, alreadyGone: true });
      if (doc.storage_path) await db.storage.from('kb-files').remove([doc.storage_path]);
      const { error } = await db.from('kb_documents').delete().eq('id', doc.id).eq('user_id', uid); // chunks cascade
      if (error) return json({ error: 'server_error', step: 'delete', code: error.code }, 500);
      return json({ ok: true });
    }

    // ---- search (the "try the library" box) ----
    if (b.action === 'search') {
      const q = String(b.query ?? '').trim().slice(0, 1000); if (!q) return json({ error: 'empty_query' }, 400);
      const { vectors, tokens } = await embed([q]);
      const hits = await matchChunks(db, vectors[0], uid, Array.isArray(b.docIds) ? b.docIds : null, Math.min(Number(b.k) || num('KB_TOP_K', 6), 12));
      const lang = b.lang === 'en' ? 'en' : 'ar';
      return json({ hits: hits.map((h) => ({ id: h.id, documentId: h.document_id, title: h.title, locator: locator(h, lang), content: h.content, similarity: Math.round(h.similarity * 1000) / 1000 })), embeddingTokens: tokens });
    }
    return json({ error: 'unknown_action' }, 400);
  } catch (e) {
    const m = String(e instanceof Error ? e.message : e); console.error('kb_error', m);
    return json({ error: m.startsWith('embed_') || m === 'provider_not_configured' ? m : 'server_error' }, m.startsWith('embed_') ? 502 : m === 'provider_not_configured' ? 503 : 500);
  }
});
