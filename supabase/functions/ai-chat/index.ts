// Edge Function "ai-chat" (Deno) — Phase 1: Marketing Consultant, streaming. Default provider = OpenAI (gpt-5-mini); Anthropic kept behind the same seam.
// Secrets (Supabase Edge Function Secrets, NEVER in the frontend): OPENAI_API_KEY (default) · ANTHROPIC_API_KEY (only if AI_PROVIDER=anthropic).
// Optional env: AI_PROVIDER (openai|anthropic, default openai), AI_MODEL (default gpt-5.4-mini; gpt-5.4-nano is the cheaper option), AI_MAX_TOKENS (2000), AI_TIMEOUT_MS (60000), AI_RETRIES (2),
//               AI_DAILY_MESSAGE_LIMIT (30), AI_DAY_OFFSET_MIN (120 = Egypt).
// Auto-provided by Supabase: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
// Security: verifies the caller's JWT (auth.getUser); conversations are owned by the verified user id (never taken from the body);
// daily limit + usage log are enforced here, not in the browser; the client-supplied context is wrapped as untrusted data.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { cors, json } from '../_shared/cors.ts';
import { embed, matchChunks } from '../_shared/embed.ts';
import { buildKbBlock, NOT_IN_LIBRARY, EMPTY_LIBRARY } from '../_shared/kb-core.ts';
import { kbRules, reasoningEffortFor, validateRequest, buildSystemPrompt, buildContextBlock, createSSEParser, readAnthropicEvent, readOpenAIEvent, estimateCost, dayStartISO, limitReached, toProviderMessages, HISTORY_LIMIT, type Usage, type Source } from '../_shared/ai-core.ts';

const env = (k: string, d?: string) => Deno.env.get(k) ?? d;
const num = (k: string, d: number) => { const n = Number(env(k)); return Number.isFinite(n) && n > 0 ? n : d; };
const sse = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

// Provider-independent seam. Phase 1 implements Claude only; OpenAI is added in Phase 2 behind the same interface.
interface ProviderCall { system: string; messages: { role: 'user' | 'assistant'; content: string }[]; model: string; maxTokens: number; signal: AbortSignal }
const providers: Record<string, (c: ProviderCall) => Promise<Response>> = {
  openai: (c) => fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', signal: c.signal,
    headers: { authorization: `Bearer ${env('OPENAI_API_KEY')}`, 'content-type': 'application/json' },
    // gpt-5 models reason first; 'minimal' keeps the token budget for the visible answer.
    body: JSON.stringify({ model: c.model, stream: true, stream_options: { include_usage: true }, max_completion_tokens: c.maxTokens, ...(reasoningEffortFor(c.model) ? { reasoning_effort: reasoningEffortFor(c.model) } : {}), messages: [{ role: 'system', content: c.system }, ...c.messages] }),
  }),
  anthropic: (c) => fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal: c.signal,
    headers: { 'x-api-key': env('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: c.model, max_tokens: c.maxTokens, stream: true, system: c.system, messages: c.messages }),
  }),
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // 1) Verify the JWT.
  const authz = req.headers.get('authorization') ?? '';
  if (!authz.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
  const url = env('SUPABASE_URL')!, anon = env('SUPABASE_ANON_KEY')!, service = env('SUPABASE_SERVICE_ROLE_KEY')!;
  const asUser = createClient(url, anon, { global: { headers: { Authorization: authz } } });
  const { data: u, error: uerr } = await asUser.auth.getUser(authz.slice(7));
  if (uerr || !u?.user) return json({ error: 'unauthorized' }, 401);
  const userId = u.user.id;
  const providerName = env('AI_PROVIDER', 'openai')!;
  const keyName = providerName === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'OPENAI_API_KEY';
  if (!providers[providerName] || !env(keyName)) return json({ error: 'provider_not_configured' }, 503);

  // 2) Validate input.
  let body: unknown; try { body = await req.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  const v = validateRequest(body); if (!v.ok) return json({ error: v.error }, 400);
  const r = v.req; const db = createClient(url, service);

  // 3) Hard daily limit (server-side). Counts every request that reached this point today, reserved up-front to avoid races.
  const limit = num('AI_DAILY_MESSAGE_LIMIT', 30), offset = Number(env('AI_DAY_OFFSET_MIN', '120'));
  const { count } = await db.from('ai_usage_log').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', dayStartISO(new Date(), offset));
  if (limitReached(count ?? 0, limit)) return json({ error: 'daily_limit_reached', limit, used: count ?? 0 }, 429);

  const model = env('AI_MODEL', providerName === 'anthropic' ? 'claude-sonnet-5-5' : 'gpt-5.4-mini')!;
  const started = Date.now();
  const { data: usageRow } = await db.from('ai_usage_log').insert({ user_id: userId, client_ref: r.clientId, mode: 'marketing_consultant', provider: providerName, model, status: 'pending' }).select('id').single();
  const usageId = usageRow?.id as string | undefined;
  if (!usageId) console.error('usage_insert_failed');
  const finishUsage = (patch: Record<string, unknown>) => usageId ? db.from('ai_usage_log').update({ ...patch, latency_ms: Date.now() - started }).eq('id', usageId) : Promise.resolve();

  // 4) Conversation (owned by the verified user).
  let conversationId = r.conversationId;
  if (conversationId) {
    const { data: c } = await db.from('ai_conversations').select('id,client_ref').eq('id', conversationId).eq('user_id', userId).maybeSingle();
    if (!c || c.client_ref !== r.clientId) { await finishUsage({ status: 'error', error: 'conversation_not_found' }); return json({ error: 'conversation_not_found' }, 404); }
  } else {
    const { data: c, error } = await db.from('ai_conversations').insert({ user_id: userId, client_ref: r.clientId, client_name: r.clientName ?? null, mode: 'marketing_consultant', title: r.message.slice(0, 80), provider: providerName, model, source_mode: r.sourceMode ?? 'client' }).select('id').single();
    if (error || !c) { console.error('conversation_create_failed', error?.code, error?.message); await finishUsage({ status: 'error', error: 'conversation_create_failed' }); return json({ error: 'server_error', step: 'conversation_create', code: error?.code ?? null }, 500); }
    conversationId = c.id;
  }
  const { data: hist } = await db.from('ai_messages').select('role,content').eq('conversation_id', conversationId).eq('user_id', userId).order('created_at', { ascending: false }).limit(HISTORY_LIMIT);
  const history = (hist ?? []).reverse();
  await db.from('ai_messages').insert({ conversation_id: conversationId, user_id: userId, role: 'user', content: r.message, sources: [], status: 'complete' });
  await db.from('ai_usage_log').update({ conversation_id: conversationId }).eq('id', usageId!);

  // Knowledge library retrieval (modes kb / kb_client). Library text is untrusted data; filtered by the VERIFIED user id.
  const mode = r.sourceMode ?? 'client'; const lang = r.lang ?? 'ar';
  let sources: Source[] = mode === 'kb' ? [] : (r.context?.sources ?? []);
  const clientSources = sources; const clientText = mode === 'kb' ? '' : (r.context?.text ?? '');
  let kbText = ''; let kbHits = 0; let embTokens: number | null = null;
  const shortCircuit = async (text: string, why: string) => {
    await db.from('ai_messages').insert({ conversation_id: conversationId, user_id: userId, role: 'assistant', content: text, sources: [], status: 'complete' });
    await db.from('ai_conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversationId!);
    await finishUsage({ status: 'ok', model: 'none', error: why, embedding_tokens: embTokens, kb_chunks_used: 0 });
    const enc = new TextEncoder(); const body = sse('meta', { conversationId, sources: [] }) + sse('delta', { text }) + sse('done', { status: 'complete', usage: { input: null, output: null }, estCostUsd: null, shortCircuit: why });
    return new Response(enc.encode(body), { headers: { ...cors, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' } });
  };
  if (mode !== 'client') {
    try {
      const { count: docsReady } = await db.from('kb_documents').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('status', 'ready');
      if (!docsReady) return await shortCircuit(EMPTY_LIBRARY[lang], 'library_empty');
      const e = await embed([r.message]); embTokens = e.tokens;
      const hits = (await matchChunks(db, e.vectors[0], userId, r.docIds ?? null, num('KB_TOP_K', 6))).filter((h) => h.similarity >= Number(env('KB_MIN_SIM', '0.2')));
      const kb = buildKbBlock(hits, lang); kbText = kb.text; kbHits = hits.length;
      sources = [...kb.sources as Source[], ...clientSources];
      if (mode === 'kb' && !hits.length) return await shortCircuit(NOT_IN_LIBRARY[lang], 'no_match');
    } catch (e) {
      console.error('kb_retrieval_failed', String(e)); await finishUsage({ status: 'error', error: 'kb_unavailable' });
      return json({ error: 'kb_unavailable' }, 502);
    }
    await db.from('ai_usage_log').update({ embedding_tokens: embTokens, kb_chunks_used: kbHits }).eq('id', usageId!);
  }
  const system = buildSystemPrompt({ clientName: mode === 'kb' ? undefined : r.clientName, lang, hasContext: !!clientText.trim() || kbHits > 0 })
    + (mode !== 'client' ? '\n' + kbRules(mode, lang) + (kbHits === 0 ? '\nNo library passages matched this question: say so explicitly before answering.' : '') : '');
  const messages = toProviderMessages(history, r.message, [kbText, buildContextBlock(clientSources, clientText)].filter(Boolean).join('\n\n'));

  // 5) Call the provider with timeout + retry (before any bytes are streamed to the client).
  const ac = new AbortController(); req.signal.addEventListener('abort', () => ac.abort('client_aborted'));
  const timeout = setTimeout(() => ac.abort('timeout'), num('AI_TIMEOUT_MS', 60000));
  let up: Response | null = null; let failure = '';
  for (let attempt = 0; attempt <= num('AI_RETRIES', 2); attempt++) {
    try {
      up = await providers[providerName]({ system, messages, model, maxTokens: num('AI_MAX_TOKENS', 2000), signal: ac.signal });
      if (up.ok) break;
      failure = `provider_${up.status}`; if (up.status !== 429 && up.status < 500) break;
      await up.body?.cancel(); up = null; await new Promise((res) => setTimeout(res, 600 * 2 ** attempt));
    } catch (e) { failure = String(e).includes('timeout') ? 'timeout' : 'provider_unreachable'; up = null; if (ac.signal.aborted) break; }
  }
  if (!up || !up.ok || !up.body) {
    clearTimeout(timeout);
    await finishUsage({ status: 'error', error: failure || 'provider_error' });
    return json({ error: failure === 'timeout' ? 'timeout' : 'provider_error', detail: failure }, 502);
  }

  // 6) Stream to the client, persist the answer + usage when finished.
  const { data: price } = await db.from('ai_model_pricing').select('input_per_mtok,output_per_mtok').eq('provider', providerName).eq('model', model).maybeSingle();
  const usage: Usage = { input: null, output: null }; let answer = ''; let status: 'complete' | 'stopped' | 'error' = 'complete'; let errMsg = '';
  const enc = new TextEncoder(), dec = new TextDecoder(), parse = createSSEParser();
  const stream = new ReadableStream({
    async start(ctrl) {
      ctrl.enqueue(enc.encode(sse('meta', { conversationId, sources })));
      const reader = up!.body!.getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          for (const ev of parse(dec.decode(value, { stream: true }))) {
            const o = (providerName === 'anthropic' ? readAnthropicEvent : readOpenAIEvent)(ev, usage);
            if (o.text) { answer += o.text; ctrl.enqueue(enc.encode(sse('delta', { text: o.text }))); }
            if (o.error) { status = 'error'; errMsg = o.error; }
          }
        }
      } catch (e) { if (ac.signal.aborted && ac.signal.reason === 'client_aborted') status = 'stopped'; else { status = 'error'; errMsg = ac.signal.reason === 'timeout' ? 'timeout' : 'stream_failed'; } }
      clearTimeout(timeout);
      // Finalize even if the client already disconnected (Stop): keep the runtime alive until usage + answer are saved.
      const cost = estimateCost(usage, price ?? null);
      const finalize = (async () => {
        if (answer.trim()) await db.from('ai_messages').insert({ conversation_id: conversationId, user_id: userId, role: 'assistant', content: answer, sources, status });
        await db.from('ai_conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversationId!);
        await finishUsage({ status: status === 'complete' ? 'ok' : status === 'stopped' ? 'stopped' : 'error', error: errMsg || null, input_tokens: usage.input, output_tokens: usage.output, est_cost_usd: cost });
      })();
      try { (globalThis as any).EdgeRuntime?.waitUntil(finalize); } catch { /* not on Supabase runtime */ }
      await finalize;
      try { ctrl.enqueue(enc.encode(status === 'error' ? sse('error', { error: errMsg }) : sse('done', { status, usage, estCostUsd: cost }))); ctrl.close(); } catch { /* client gone */ }
    },
    cancel() { ac.abort('client_aborted'); },
  });
  return new Response(stream, { headers: { ...cors, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' } });
});
