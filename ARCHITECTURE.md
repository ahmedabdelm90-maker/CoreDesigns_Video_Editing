# Architecture
- **UI** (`components/ui`, `components/shared`) → **features** → **hooks** → **stores** (Zustand) → **repositories** → localStorage (`strategy-os:*`).
- Schema-driven CRUD: `lib/entities.ts` defines fields once; `buildSchema` (Zod), `EntityForm`, `CollectionView`, `RecordDetail` consume it.
- Client isolation: every client-scoped record has `clientId`; client routes `/c/:clientId/*` pass through `ClientGuard` and use `useCollection(col, clientId)`.
- Repository interface (`repositories/types.ts`) is the only persistence boundary; swap `localRepository` for `supabaseRepository` (stub, throws "not configured").
- Services are pure functions (unit-tested in `tests/`).
- i18n: `locales/{ar,en}`; bilingual data as `{en,ar}` resolved with `tx()`. RTL via logical Tailwind utilities and `<html dir>`.
- Routes are lazy-loaded; an error boundary wraps the app.
- Demo "today" is fixed to 2026-12-03 so seed data stays coherent.
