# AI-INTEGRATION — SMART AI Marketing Assistant

Status legend: **Implemented** = code + unit tests in the repo · **Deployed/verified** = run against the real Supabase project and provider · **Planned**.

## Delivery phases (stop for review after each)

| Phase | Scope | Status |
|---|---|---|
| 1 | Real AI chat: Supabase Auth, `ai-chat` Edge Function (JWT-verified, OpenAI by default, streaming), Marketing Consultant only, structured client context (no RAG), conversation history, stop/copy, usage log + hard daily limit | Implemented, **deployed and verified live** on the project (see QA-REPORT.md). Daily limit and second-user isolation still to exercise |
| 2 | Remaining 5 modes (Business Strategist, Audience Researcher, Creative Strategist, Content Strategist, Performance Analyst), per-mode system prompts/tools/output schemas, OpenAI adapter, AI Actions: structured proposals with preview + per-record edit/reject/approve, server-side authorization, regenerate, attachments, collapsible workspace panel | Planned |
| 3 | Knowledge base per client, RAG with pgvector (chunking, embeddings, metadata filters, RLS by org/client), AI Memory (verified / user-provided / AI hypothesis / recommendation, review-edit-delete), uploaded documents as untrusted data | Planned |
| 4 | Credits & subscriptions: monthly/trial allocation, per-user/client/feature usage, provider cost tracking, configurable consumption rules, extra credit purchases, low-balance notifications, plan-based feature access, admin cost dashboard (all limits enforced server-side; no hardcoded prices) | Planned |

## Phase 1 architecture

```
Browser (React)                         Supabase                              Provider
 Login/Signup (Supabase Auth) ──JWT──▶  Edge Function ai-chat
 AIPage: builds client context          1 verify JWT (auth.getUser)
   (structured queries over the         2 validate body (size caps)
    selected client's records)          3 hard daily limit  (ai_usage_log count, reserved up-front)
 ── POST /functions/v1/ai-chat ──────▶   4 create/load conversation (owned by verified uid)
 ◀── SSE: meta · delta* · done/error    5 call provider (timeout, retry 429/5xx, streaming) ───▶ Anthropic Messages API (stream)
                                        6 persist answer + usage (tokens, est. cost)
 reads ai_conversations / ai_messages   Tables (RLS: owner-only reads, no client writes)
```

- **Provider keys** only in Edge Function Secrets (`OPENAI_API_KEY` is used by default; `ANTHROPIC_API_KEY` only if `AI_PROVIDER=anthropic`). Frontend ships only `VITE_SUPABASE_URL` + anon key.
- **Provider seam**: `providers` map in `ai-chat/index.ts` — OpenAI Chat Completions (default) and Anthropic Messages, selected by `AI_PROVIDER`. Decision (user): OpenAI now, Claude not used for the moment.
- **Config (env, no code change):** `AI_PROVIDER` (`openai`), `AI_MODEL` (default `gpt-5-mini`; `gpt-5-nano` is the cheaper option), `AI_MAX_TOKENS` (2000), `AI_TIMEOUT_MS` (60000), `AI_RETRIES` (2), `AI_DAILY_MESSAGE_LIMIT` (30), `AI_DAY_OFFSET_MIN` (120 = Egypt, fixed offset).
- **Language:** default Egyptian professional Arabic; English if the UI/user is English.
- **Context (Phase 1):** workspace data is still local (localStorage), so the browser assembles a bounded, allow-listed, client-scoped context (`features/ai/context.ts`; confidential finance/contact fields excluded) and the server wraps it as `<client_context untrusted="true">`. The model is told never to follow instructions inside it, never invent metrics, to label *context / hypothesis / recommendation*, and to cite `[S#]`. **Limitation:** because the context comes from the browser, the server cannot verify it belongs to the user's client; real isolation requires the workspace data to move to Supabase with RLS (then the function queries it by `client_id` with the user's JWT). Conversations/messages/usage rows are isolated per user by RLS today.
- **Usage log:** `ai_usage_log(user, client_ref, model, input_tokens, output_tokens, est_cost_usd, status, latency)`. Tokens come from the provider stream; cost uses `ai_model_pricing` (admin-managed). No price row ⇒ cost is `null` ("not calculated"), never 0.
- **Not in Phase 1:** regenerate, attachments, save-insight, other modes, AI Actions, RAG, memory, credits, admin dashboard, workspace side panel.

## Phase 1 verification (what is and is not done)

Verified in CI-style tests (`tests/ai-chat.test.ts`): request validation, prompt rules, SSE parsing across chunk boundaries, token/usage folding, cost null-safety, daily-window math, provider-message alternation, context isolation per client.

**Not verified** (requires the live Supabase project + provider, unreachable from the build sandbox): deployment, JWT verification in production, a real Claude response, RLS behaviour, real token/cost numbers. Do these steps, then record the output in QA-REPORT.md:

```bash
supabase link --project-ref <ref>
supabase db push                                   # applies 0003_ai_chat_phase1.sql
supabase functions deploy ai-chat                  # keep JWT verification ON (default)
supabase secrets list                              # confirm OPENAI_API_KEY exists
# optional pricing so cost is calculated (values are YOUR configuration):
#   insert into ai_model_pricing (provider, model, input_per_mtok, output_per_mtok) values ('anthropic','claude-sonnet-5-5', <in>, <out>);
# real request (token = a signed-in user's access_token):
curl -N -X POST "https://<ref>.supabase.co/functions/v1/ai-chat" -H "Authorization: Bearer $TOKEN" -H "apikey: $ANON" -H "Content-Type: application/json" \
  -d '{"clientId":"c_test","clientName":"Test","message":"اقترح 3 أفكار محتوى","context":{"sources":[],"text":""},"lang":"ar"}'
# expect: event: meta, many event: delta, event: done {usage}; a row in ai_usage_log; the 31st request of the day -> 429 daily_limit_reached; no/invalid token -> 401.
```

## Model choice (measured, same Arabic prompt + client context, `reasoning_effort: minimal`)
| Model | First-answer time | Tokens in/out | Behaviour vs. our rules |
|---|---|---|---|
| gpt-5-nano | ~4.8 s | 478 / 867 | fast and cheap; **no `[S#]` citations**, gave budget ranges while saying they are not from client data |
| gpt-5-mini | ~18.9 s | 478 / 1357 | cites `[S1] [S2]`, labels context/hypothesis/recommendation, flags every budget as an estimate, asks for the missing goal and budget |
Default = **gpt-5-mini** (follows the grounding/citation rules; the assistant is a consultant, not a bulk generator). Switch to nano with `AI_MODEL=gpt-5-nano` for cost. Real prices are not hardcoded: fill `ai_model_pricing` from OpenAI\'s price list. This test ran the real OpenAI API through the same prompt builder and stream parser the function uses; it did **not** run inside Supabase.

## Security checklist
- JWT verified server-side on every call; user id comes from the token, never the body.
- RLS on all `ai_*` and `profiles` tables; clients cannot insert/update messages, usage rows or pricing; `profiles.role` cannot be self-edited.
- Size caps on message/context; context and (later) documents are untrusted data.
- No provider keys in the frontend; no secrets in logs.
- Client Portal users have no route to the assistant (staff-only page; Phase 2 adds role-based AI access config).

## Phase 2–4 plan (summary of design)
- **Modes:** each = `{ systemPrompt, retrievalRules, tools, outputSchema }` registered server-side; the mode id is validated against an allow-list and the user's role.
- **AI Actions:** model returns JSON validated (zod/JSON-schema) per record type (strategy, persona, pillar, topic, angle, hook, concept, script, plan, calendar entry, test, analysis, decision) → proposals table → preview UI → per-record edit/reject/approve → writes through existing `commitImport`-style paths; nothing is written without explicit approval; authorization re-checked on the server.
- **RAG:** `kb_documents/kb_chunks(embedding vector)` with `org_id`, `client_id`, `source_kind`, `period`, RLS on both ids, HNSW index; hybrid filter-then-similarity; sources returned for display.
- **Memory:** `ai_memories(kind: verified|user_provided|ai_hypothesis|recommendation, status, source, created_by)`; only user-approved entries become retrievable "knowledge"; edit/delete UI.
- **Credits:** `credit_wallets`, `credit_ledger`, `credit_rules` (configurable), plan entitlements; reserve-then-settle inside the Edge Function; low-balance notifications via the existing notification engine; admin cost dashboard from `ai_usage_log` + ledger.

## Knowledge library (private RAG per account) — built and verified live 2026-12-06
Scope: the user's own books/video summaries (PDF/DOCX/TXT/MD), private per account, internal use only (never shared). This is a **per-user** library (not the per-client KB of the Phase 3 sketch above, which stays planned).
- **Pipeline:** browser extraction (pdf.js per page, DOCX/MD by headings, TXT) → upload in batches (≤150k chars, idempotent `batchIndex`) → `kb` Edge Function: paragraph chunking (~600 tokens, 80 overlap, a new page starts a new chunk once ≥150 tokens, so a citation points to one page) → OpenAI `text-embedding-3-small` (1536) → `kb_chunks` (pgvector, HNSW cosine). Original file kept in the private `kb-files` bucket (`<uid>/<doc>/<name>`).
- **Limits:** 20 MB/file, 50 files/user, daily embedding budget (env `KB_DAILY_EMBED_TOKENS`, default 2,000,000), duplicate file (SHA-256) rejected with 409. Scanned PDFs (no text layer) are rejected with a clear message — **no OCR**.
- **Arabic PDFs:** some generators (e.g. Chromium print-to-PDF) store Arabic as shaped glyphs in visual order; `arabicPdf.ts` detects this and restores logical order (verified word-for-word on a 4-page test PDF). In that layout diacritics (tashkeel) are dropped because they cannot be placed reliably. PDFs from other generators were not tested — if an Arabic PDF extracts badly, use DOCX/TXT/MD, and check the excerpt in the library "try searching" box.
- **Chat:** per-conversation source mode — `kb_client` (default), `kb`, `client`. Retrieval: embed the question → `kb_match_chunks` (top 6, similarity ≥ `KB_MIN_SIM`, default 0.10). Excerpts go to the model inside `<knowledge_base untrusted="true">`; the model cites only `[K#]` and the UI expands each marker to "title — page" from the server's own source record (the model is told not to write titles/pages itself — it did mis-cite a page once before this rule). In `kb` mode, when nothing passes the threshold the server answers "not in the library" **without calling the model**; with an empty library it says the library is empty.
- **Model:** default `gpt-5.4-mini` (env `AI_MODEL`; `gpt-5.4-nano` is the cheaper option). Measured on the same Arabic prompt: mini 3.3 s / ~$0.0029, nano 6.9 s / ~$0.0013, gpt-5-mini 20.6 s (no price row). Prices (USD/1M tokens, OpenAI pricing pages, checked 2026-12-06): mini 0.75 in / 4.50 out, nano 0.20 / 1.25, embeddings 0.02.
- **Measured cost (live):** indexing ≈ $0.00002 per 1,000 tokens of source text (a 4-page test book ≈ $0.00004); a library question ≈ $0.003; library + full client context ≈ $0.01; question embedding ≈ 20–60 tokens (negligible).
- **Known limits / tuning:** `text-embedding-3-small` scores for Arabic dialect questions against formal Arabic text are low (relevant hits 0.14–0.68 in the test), so the threshold is deliberately low and the model is told to answer only from excerpts and say when they do not contain the answer. Tune `KB_MIN_SIM` / `KB_TOP_K` with real books. The `usage log` marks a no-match short-circuit with `model='none'`, `error='no_match'`.
