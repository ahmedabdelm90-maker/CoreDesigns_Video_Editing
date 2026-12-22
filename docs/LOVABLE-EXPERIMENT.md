# NASAQ — Isolated Lovable compatibility experiment (plan only — not started)

**Goal:** learn, cheaply and safely, whether Lovable can *edit* NASAQ without rebuilding or damaging it. **Not a migration.** GitHub stays the single source of truth; NASAQ builds and deploys without Lovable or Claude (`npm ci && npm run build`).
Context [verified earlier]: a previous zip import made Lovable rebuild the app on its own stack (Lovable Cloud, Drizzle/Bun), delete `supabase/migrations` and `supabase/functions`, and drop tests from 197 to 55. This experiment is designed so that outcome is detected immediately and can do no harm.

## Isolation rules (all mandatory)
1. Work from a **secret-free copy**: `./scripts/export-clean-copy.sh <commit>` (tracked files only, scanned). Never connect Lovable to the canonical GitHub repo, never give it write access to it.
2. A **new, empty Lovable project**; **do not enable Lovable Cloud**. If it offers a Supabase connection, connect only to **staging** (never production, never with service-role keys).
3. A credit cap you set beforehand; time-box one session. Stop at the first red flag below.
4. Nothing flows back automatically. Accepted changes return only as a reviewed patch (`git diff`) applied by us, then pass all gates here.

## Red flags — stop at once
It proposes TanStack Start/Next/SSR, Drizzle/Bun, shadcn migration, replaces `react-router-dom`, creates its own database/tables, deletes or rewrites `supabase/`, `tests/`, `docs/`, changes the Tailwind tokens/fonts, or "rebuilds" pages.

## Procedure
1. Create the copy (`export-clean-copy.sh`), unzip into an empty folder, run **baseline inside the copy**: `npm ci && npx tsc --noEmit && npm test && npm run build` (must equal canonical).
2. In Lovable, *Project Knowledge* (paste verbatim): "Existing production app. Keep React 18, TypeScript strict, Vite, Tailwind 3, React Router v6, Zustand, Supabase, the custom UI components, RTL Arabic/English. Do NOT rebuild, do NOT change stack, do NOT touch `supabase/`, `tests/`, `docs/`, `tailwind.config.js`, `src/locales`. Do not enable Lovable Cloud. Make the smallest possible change and explain it first."
3. **Plan mode only** for the first message: ask it to describe the repository it sees and list what it *would* change for one small task ("add a dismiss button to the notifications page header"). Compare its description with reality.
4. If the plan is clean, approve exactly that one small change. Then run `node scripts/lovable-check.mjs <copy>` and the baseline commands in the copy.

## Pass / fail (objective)
| Check | Pass |
|---|---|
| `node scripts/lovable-check.mjs <copy>` | all ✓ (stack, deps, routes, migrations/functions/tests kept, tokens unchanged) |
| `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` in the copy | green; test count ≥ canonical |
| `npm run e2e` in the copy | all pass (RTL/LTR, routes, export) |
| `git diff` of the one task | only the intended files |
| Builds & runs with **no** Lovable service | yes |

## What each outcome means
- **Pass:** Lovable may be used for UI iteration on copies; patches come back through review. Nothing else changes.
- **Fail:** Lovable is not used on NASAQ. We lose nothing (canonical untouched).
- **Cannot verify from here:** Lovable's current import/GitHub-sync behaviour, pricing and agent behaviour — they are what the experiment tests.
