# API specification (prepared — backend not deployed)
## POST `/functions/v1/analyze-brief` (Supabase Edge Function)
Headers: `Authorization: Bearer <user JWT>`. Body: `{ clientId, chunkId, docId, docName, text (≤12 000 chars), instructions? (≤1000) }`.
Response 200: `{ entities: [{id, entityType, name, kind?, categoryName?}], proposals: [{entityType, entityId, fieldId, proposedValue, source:{docId, excerpt, page?, paragraph?, sheet?, cell?, row?}, status, confidence?, requiresReview?, note?}], warnings? }` — validated client-side by `analysisResultSchema`.
Errors: 400 bad_request, 401 unauthorized, 403 forbidden (client not visible to user via RLS), 429 rate_limited, 502 provider/analysis_failed. Secrets: `AI_PROVIDER`, `AI_MODEL`, `ANTHROPIC_API_KEY`/`OPENAI_API_KEY`, `OPENAI_BASE_URL`, `ALLOWED_ORIGIN` (server only).
## Planned REST/Supabase resources
`clients`, `business_profiles`, `offers`, `offer_categories`, `revenue_streams`, `audiences`, `competitors`, `brief_imports` (+ `brief_import_changes`), storage bucket `brief-documents` (private, per-org path, role-gated, retention job). All rows carry `org_id` + `client_id` with RLS.

## Client Portal, approvals & communication (PREPARED — none of this is deployed or tested against live providers)

The browser build implements the same rules in pure TypeScript (`src/features/portal/*`, `src/features/communication/*`) and keeps data in localStorage. Production moves enforcement to Supabase.

### Database & RLS
`supabase/archive/0001_client_portal.OBSOLETE.sql` (OBSOLETE draft, never applied — to be redesigned on 0006/0007) — tables: `portal_settings`, `portal_memberships`, `client_invitations` (token **hash** only), `approval_policies`, `content_versions`, `approval_requests`, `approval_decisions`, `content_feedback`, `revision_tasks`, `notification_prefs`, `notification_events`, `deliveries` (UNIQUE idempotency `key`), `client_activity_logs`. RLS is **deny by default**; staff policy via `is_staff(client_id)`; clients only via `portal_member / portal_can_see(client_id, section) / portal_can_approve`. Clients can never read invitations, activity logs, internal feedback, other clients' rows, or write content. Private storage bucket `portal-assets` with signed URLs.

### Edge Functions (server-side secrets only)
| Function | Purpose | Secrets |
|---|---|---|
| `dispatch-notifications` | Sends queued email via Resend / Postmark / SendGrid adapters; retry ≤ 5; idempotent; marks `sent` only on provider acceptance. `delivered/read` only from verified provider webhooks. | `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`, service role key |
| `whatsapp-webhook` | Official WhatsApp Cloud API webhook: verifies `X-Hub-Signature-256` (HMAC-SHA256, constant-time), updates statuses forward-only. | `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` |
| `run-reminders` | Scheduled reminders (skeleton: planning logic not ported yet). Never approves. | service role key |
| `portal-decide` *(to write)* | The ONLY writer of `approval_decisions`: checks membership, `can_approve`, approver list, version binding, policy. | — |
| `portal-invite` *(to write)* | Issues invitations / magic links through Supabase Auth; stores token hash; expiry 72 h; single use. | — |

### Email domain setup (required before any real sending)
1. Verify the sending domain in the provider. 2. **SPF**: `v=spf1 include:<provider-spf> ~all`. 3. **DKIM**: publish the provider's CNAME/TXT selector records. 4. **DMARC**: start with `v=DMARC1; p=none; rua=mailto:dmarc@<domain>`, move to `quarantine`/`reject` after reports are clean. 5. Use a dedicated sub-domain (e.g. `mail.<domain>`) for transactional mail.

### WhatsApp Mode B (Cloud API) requirements
Meta Business account + verified business, a WhatsApp Business phone number, **Meta-approved message templates** for anything outside the 24-hour customer-service window, recorded customer opt-in (the app stores `waConsent`), and a server-side access token. Click-to-Chat (Mode A) needs none of this.

### Missing production dependencies (honest list)
Supabase project + Auth (magic link) · applying and testing the migration/RLS · `portal-decide` and `portal-invite` functions · a verified email provider + domain · reminder scheduler · WhatsApp Business account + approved templates (optional) · storage bucket policies · automated RLS tests (cross-client access, revoked members, expired links).

## POST /functions/v1/ai-chat (Phase 1)
Headers: `Authorization: Bearer <user JWT>`. Body: `{ conversationId?, clientId, clientName?, message (≤8000), context: { sources: [{id,label,kind}], text (≤24000) }, lang: 'ar'|'en' }`.
Response: `text/event-stream` — `meta {conversationId, sources}` · `delta {text}`* · `done {status, usage, estCostUsd}` | `error {error}`.
Errors (JSON): 401 `unauthorized` · 400 `empty_message|message_too_long|context_too_long|client_required|invalid_json` · 404 `conversation_not_found` · 429 `daily_limit_reached {limit, used}` · 502 `provider_error|timeout` · 503 `provider_not_configured`.

## POST /functions/v1/kb (knowledge library)
JWT required (user id from the verified token; every query is filtered by it). Body `{action, ...}`:
- `start {title, kind, fileName, mime, sizeBytes, pageCount?, language?, contentHash}` → `{documentId, storagePath}`; errors `quota_docs`, `file_too_large`, `duplicate` (409).
- `append {documentId, batchIndex, parts:[{page?|section?, text}]}` → chunks + embeds + inserts; idempotent per `batchIndex`; error `daily_embed_budget`.
- `finish {documentId}` → status `ready` (or `failed`/`no_text`). `abort`/`delete {documentId}` → removes the storage object and the row (chunks cascade).
- `search {query, lang, docIds?}` → `{hits:[{id,title,locator,similarity,content}]}`.
`ai-chat` also accepts `sourceMode` (`client`|`kb`|`kb_client`) and `docIds`; the `meta` event lists sources with ids `S#` (client data) and `K#` (library; with `excerpt` and `similarity`).
