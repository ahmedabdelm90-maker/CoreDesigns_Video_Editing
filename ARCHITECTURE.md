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

## E-commerce catalog import (added)
`features/catalog`: `fields.ts` (field catalogue + EN/AR synonyms + platform adapters + auto-mapping) → `parse.ts` (CSV/xlsx via exceljs/xls via `@e965/xlsx`, limits, signature checks) → `normalize.ts` (numbers, status, URLs, lists) → `group.ts` (variant grouping, product drafts) → `plan.ts` (validation, duplicate index, categories, diff, `applyBatch`, rollback) → `run.ts` (batched execution, progress, cancel, history record) → `ui/*` (wizard steps, history, groups) and `CatalogPage.tsx`. Pure functions are unit-tested without a browser. `services/catalog.ts` holds price/margin/status helpers, `catalogPricing`, rule groups. Heavy work is chunked with `setTimeout` yields and tables are virtualised; no Web Worker is used (parsing 5,000 rows takes ~50 ms in Node; larger files rely on chunking). File import is distinct from future API sync: `source.platform` records where a file came from, nothing connects to a store. Limits: 25 MB, 20,000 rows, 200 columns per file; ~5,000 products practical in browser storage (see FEATURE-STATUS).

## Advanced onboarding, questionnaire and contracts (added)
- `features/agreements`: service catalog defaults, `finance.ts` (pure calculations), `lifecycle.ts` (derived stage, module recommendation), `store.ts`, `blobs.ts` (IndexedDB for signed files).
- `features/questionnaire`: `bank.ts` (22 sections, tagged questions) → `generate.ts` (service-driven, de-duplicated) → `export.ts` (DocModel + XLSX) → `import.ts` (XLSX/DOCX/PDF fields, deterministic, reports issues).
- `features/contracts`: `clauses.ts` (28-clause library + per-type overrides) → `generate.ts` (placeholders, `renderContract`) → `status.ts` (state machine, approval snapshot, versions) → `ui/` (TipTap editor, Contracts page).
- `features/documents`: one `DocModel` → `DocPreview` (HTML), `docx.ts`, `pdf.ts` (pdf-lib + fontkit + bidi-js, IBM Plex Sans Arabic, real text, AcroForm fields). Heavy libraries are lazy-loaded.
- `features/onboarding`: the 8-step wizard; reuses brief-import upload/processing and `commitImport` (analysis on an empty workspace).
