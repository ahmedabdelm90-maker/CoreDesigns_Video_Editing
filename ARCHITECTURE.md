# Architecture
- **UI** (`components/ui`, `components/shared`) → **features** → **hooks** → **stores** (Zustand) → **repositories** → localStorage (`strategy-os:*`).
- Schema-driven CRUD: `lib/entities.ts` defines fields once; `buildSchema` (Zod), `EntityForm`, `CollectionView`, `RecordDetail` consume it.
- Client isolation: every client-scoped record has `clientId`; client routes `/c/:clientId/*` pass through `ClientGuard` and use `useCollection(col, clientId)`.
- Repository interface (`repositories/types.ts`) is the only persistence boundary; swap `localRepository` for `supabaseRepository` (stub, throws "not configured").
- Services are pure functions (unit-tested in `tests/`).
- i18n: `locales/{ar,en}`; bilingual data as `{en,ar}` resolved with `tx()`. RTL via logical Tailwind utilities and `<html dir>`.
- Routes are lazy-loaded; an error boundary wraps the app.
- Demo "today" is fixed to 2026-12-03 so seed data stays coherent.

## Brief import architecture (`src/features/brief-import`)
`extraction/` (format readers → `ExtractedDoc` with block/table refs; independent of AI) → `analysis/` (`local.ts` rule-based walker, `remote.ts` server provider client with chunking + zod validation, `consolidate.ts` dedupe/conflicts, `pipeline.ts` real staged run) → `merge.ts` (existing-data comparison, commit modes, rollback) → `gaps.ts` → UI wizard (9 screens). AI keys never enter the browser: remote analysis calls `VITE_BRIEF_AI_ENDPOINT` (a URL, not a secret) → `supabase/functions/analyze-brief` holds the provider key (Anthropic/OpenAI-compatible), authenticates the user, checks client membership, rate-limits, treats document text as untrusted data. Without an endpoint the UI runs the labelled rule-based demo mode. pdf.js/mammoth/exceljs are lazy-loaded.
