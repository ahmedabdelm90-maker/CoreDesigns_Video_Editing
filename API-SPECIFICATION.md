# API specification (prepared — backend not deployed)
## POST `/functions/v1/analyze-brief` (Supabase Edge Function)
Headers: `Authorization: Bearer <user JWT>`. Body: `{ clientId, chunkId, docId, docName, text (≤12 000 chars), instructions? (≤1000) }`.
Response 200: `{ entities: [{id, entityType, name, kind?, categoryName?}], proposals: [{entityType, entityId, fieldId, proposedValue, source:{docId, excerpt, page?, paragraph?, sheet?, cell?, row?}, status, confidence?, requiresReview?, note?}], warnings? }` — validated client-side by `analysisResultSchema`.
Errors: 400 bad_request, 401 unauthorized, 403 forbidden (client not visible to user via RLS), 429 rate_limited, 502 provider/analysis_failed. Secrets: `AI_PROVIDER`, `AI_MODEL`, `ANTHROPIC_API_KEY`/`OPENAI_API_KEY`, `OPENAI_BASE_URL`, `ALLOWED_ORIGIN` (server only).
## Planned REST/Supabase resources
`clients`, `business_profiles`, `offers`, `offer_categories`, `revenue_streams`, `audiences`, `competitors`, `brief_imports` (+ `brief_import_changes`), storage bucket `brief-documents` (private, per-org path, role-gated, retention job). All rows carry `org_id` + `client_id` with RLS.
