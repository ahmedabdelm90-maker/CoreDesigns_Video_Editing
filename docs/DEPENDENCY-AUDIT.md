# NASAQ — npm audit assessment (Phase 0)

Source: `npm audit` on branch `feature/phase0-saas-foundation` (lockfile as committed). **Nothing was upgraded in the repo**; `npm audit fix --force` was not run.
`npm audit` reports **12** advisories-by-package: **6 in production dependencies** (the "six" under review) and **6 dev-only** (test/build tooling that never ships to users).

## A. The six production-dependency findings
| # | Package (installed) | Severity | Direct / transitive | Shipped to browsers? | Exploitability in NASAQ | Remediation | Breaking changes |
|---|---|---|---|---|---|---|---|
| 1 | `react-router` 6.30.6 (via `react-router-dom`) | high | transitive of #2 | yes | **Real but small:** open-redirect advisories (backslash / tab in redirect paths). `AuthPages.tsx` calls `nav(next)` with `next` taken from the URL (`/login?next=…`), so a crafted link could send a user to another site **after** sign-in. The SSR-hydration advisory does **not** apply (SPA, no SSR). The `matchPath` ReDoS would only freeze the visitor's own tab. | **Now (tiny, no upgrade):** accept only internal paths for `next` (must start with a single `/`, no `//`, no `\`). **Later:** React Router 7 (all fixes are 7.18.x; no 6.x patch exists). | v6→v7: mostly drop-in when v6 "future flags" are enabled, still a major bump + regression run |
| 2 | `react-router-dom` 6.30.6 | moderate | **direct** | yes | same as #1 | same as #1 | same |
| 3 | `exceljs` 4.4.0 | high | **direct** | yes (lazy chunk) | **Very low.** The finding is inherited from `unzipper` (#4), which exceljs uses only in its **Node** entry. Vite resolves exceljs' `browser` field → `dist/exceljs.min.js`, which does not load `unzipper`. No server-side use of exceljs in this repo. | None available: 4.4.0 is the latest release and still depends on the vulnerable range. Optional: npm `overrides` to `unzipper@0.12.5` (affects Node only). Watch for an exceljs release or consider replacing it with `@e965/xlsx` (already a dependency) for reading. | Override: none in the browser; replacing exceljs = real work (formatting/export features) |
| 4 | `unzipper` 0.10.14 | high | transitive (exceljs) | not in the browser bundle | Zip-Slip needs code that **extracts archives to a file system**; NASAQ never does (browser only). Not exploitable. | Resolved only by an `overrides` entry (0.12.5) or an exceljs release | Override may break exceljs' Node API (unused here) |
| 5 | `uuid` 8.3.2 | moderate | transitive (exceljs) | via exceljs only | Bounds check issue affects v3/v5/v6 when a caller passes `buf`; exceljs uses v4 without a buffer. Not exploitable. | override to `uuid@>=11.1.1` or wait for exceljs | uuid ≥ 9 is ESM/CJS dual; exceljs 4 may need testing |
| 6 | `zod` 3.25.76 | high | **direct** | yes | **Low.** "Memory exhaustion validating oversized constrained collections": zod runs only in the browser (forms, brief-import schema); an attacker would have to make a user's own browser validate a huge payload. No server-side zod, no shared service. | Zod 4 (only fixed line, 4.6.7). Plan together with `@hookform/resolvers` upgrade; add explicit `.max()` limits on arrays that parse imported data. | **Major:** Zod 3→4 API changes + resolvers; needs a typed migration and tests |

## B. Dev-only findings (do not ship to users)
| Package (installed) | Severity | Direct? | Exposure | Remediation | Breaking changes |
|---|---|---|---|---|---|
| `vite` 5.4.21 | critical | direct (dev) | Dev server only: remote code execution / file read **when the dev server is reachable by others** (`vite.config.ts` has `server.host: true`; `npm run preview` uses `--host`). The production site is a static bundle and is unaffected. | **Verified:** `vite@6.4.6` removes the vite/esbuild/vite-node findings. Also stop listening on all interfaces unless needed (`server.host: false`) and never run `vite` on public/untrusted Wi-Fi. | Vite 6: Node ≥18, minor config defaults; **in a throw-away copy: `tsc` clean, build OK, 213/213 tests pass** |
| `esbuild` 0.21.5 (via vite) | moderate | transitive | Dev server request leak | goes away with vite 6 | none observed |
| `vite-node` 2.x | moderate | transitive | dev tooling | goes away with vitest 3 | none observed |
| `vitest` 2.1.9 | critical | direct (dev) | Only if the Vitest **UI** server is running (we never run it); the mocker issues need hostile test code | `vitest@3.2.7` fixes the UI-server advisory (**verified, same 213 tests pass**); the remaining `tinypool`/mocker advisories need **vitest 5** | Vitest 5 is a major jump; do in the UI-quality sprint |
| `tinypool` 1.1.1 | critical | transitive | prototype-pollution→RCE needs attacker-controlled worker options; we pass none | vitest 5 | with vitest 5 |
| `@vitest/mocker` | moderate | transitive | needs hostile test files | vitest 5 | with vitest 5 |

**Result of the throw-away trial** (copy in the scratchpad, repo untouched): `vite@6.4.6` + `vitest@3.2.7` → typecheck clean, build OK, **20 files / 213 tests pass**; audit drops from 12 to 9 findings (the three remaining dev ones need vitest 5).

## C. Recommended order (none done yet — needs approval)
1. `next` redirect validation in `AuthPages.tsx` (1 small change, removes the only really exploitable item).
2. `server.host` off by default; `vite 6.4.6` + `vitest 3.2.7` (verified green).
3. UI-quality sprint: React Router 7, Zod 4 + resolvers, vitest 5, exceljs replacement decision.
