# QA Report (review build v0.9)
Automated: `tsc` strict ✅ · `eslint --max-warnings=0` ✅ · vitest 9/9 ✅ · `vite build` ✅.
Browser (Playwright/Chromium):
- 88 routes (12 agency + 19 client routes × 4 clients) load with **0 console/page errors** ✅
- Create record → visible → persists after reload → not visible in another client ✅
- Default RTL, switch to LTR, dark mode toggle ✅
- Mobile 390px: no page-level horizontal overflow ✅ (after fix; tables scroll inside containers)
Bugs found & fixed during QA: infinite render loop in filter select (unstable `[]` selector); mobile grid overflow; chart animation in screenshots/print.
**Not tested / known gaps:** drag-and-drop was not automated; screen-reader audit; touch gestures; Safari/Firefox; full CRUD on every entity (generic code path tested on audiences only); print-to-PDF output of reports checked visually only via the guide build.
Known limitation: editing a bilingual record replaces its text with the single editing-language string.

## AI Brief Import QA
Unit/integration (`npm test`, 49 tests): extraction of DOCX/XLSX/CSV/TXT, invalid/legacy/fake files, money/range/Arabic-digit parsing, per-offer price/cost with cell refs, missing price stays missing, multi-document consolidation + conflicts, prompt-injection flagging, existing-data comparison, cross-client matching, gap analysis, commit modes, rollback (incl. edited-since), schema-validated remote provider, shaped-Arabic PDF text, headingless documents, merge/split/choose-alternative.
Browser (Playwright, 46 checks, 0 console errors): upload of 9 files (3 invalid rejected), processing, summary counts, duplicate prevention across 4 documents, rename, conflict resolution, accept-all (inferred excluded), edit/reject/filters, gap answers + WhatsApp text, Fill-Missing commit preserving existing answers, no plans/campaigns created, no leakage into other clients, history + rollback, second import detecting duplicates. Text PDF (EN/AR) verified separately; scanned PDF reported as not extracted. Remote mode (mock endpoint, 9 checks): consent required, nothing sent before consent, outage → explicit error, invalid output rejected.
**Needs backend / not verified:** real AI provider output quality, Edge Function deployment, OCR, server-side storage/retention/audit, DOC/XLS. Not tested: Safari/Firefox, screen readers, files >20 MB behaviour in low-memory devices.

## Smart Client Onboarding QA
Unit (`npm test`, 63 tests incl. `tests/onboarding.test.ts`): prefill from Word/Excel, price range without invented average, 2 products + 1 service detected, missing answers reported, channel mapping, empty-workspace isolation.
Browser (Playwright, 74 checks, 0 console errors, AR + EN): method selection; manual onboarding incl. min>max / avg>max blocking and "غير محدد"; Word, Excel and PDF onboarding; summary counts and 4 actions; indicators (extracted / review / not available / edited) with sources; draft save → list → resume (answers, edits, offer selection kept); validation on final approval; client created only after approval with offers/audience/competitors; persistence after reload; offering card + editor (save disabled on invalid range); scanned PDF gives no fake success; dark + mobile screenshots.
**Not verified:** real AI analysis (Edge Function not deployed), OCR, PDF parsing under Node unit tests (covered in browser), Safari/Firefox, screen readers.

## E-commerce Catalog Import QA
Unit (`npm test`, 89 tests total; `tests/catalog.test.ts` 24 + `tests/catalog-perf.test.ts`): CSV (BOM) / Arabic .xlsx with 2 sheets / legacy .xls, fake files, Arabic digits and separators (empty ≠ 0), EN/AR header synonyms, Shopify handle grouping (extra image rows are not variants), WooCommerce variations + orphan error, no merge by similar names, parent-ID template, validation set, re-validation after fix, category hierarchy/merge/rename, repeated import (skip), SKU match across platforms, update mode never touching marketing data, nothing deleted when absent from a newer file, review mode, rollback, Brief pricing (no variant double-counting, ≥3 prices for average, never (min+max)/2), rule/manual groups. Performance (Node): 5,000 products parse 43 ms, build 117 ms, import 177 ms.
Browser (Playwright, AR + EN): 38 checks on the wizard (4 Products & Services options, template download, format/corrupt rejection, Shopify auto-detect, 3 products/6 variants from 8 rows, preview stats/search/categories, import, history, repeat import = 0 new, update from a newer file keeps priority/roles/notes, rollback keeps edited product, catalog search/bulk priority/CSV+Excel export/grid/category view, rule group, client isolation); 10 checks on size (1,000 → 15 DOM rows, 5,000 import in ~0.3 s, 7,000 and 20,000 rows open without freezing, storage warning + "import what fits" stays under the browser limit); 3 checks on a simulated storage failure (nothing saved, explained). 0 page errors.
**Found and fixed during QA:** the last batch could be lost if the page reloaded within 150 ms (pending save now flushed on page hide); partial-import estimate undercounted record size and silently lost a batch (estimate uses the real record, writes are verified and a refused batch is undone); history table key warning.
**Not verified:** Salla/Zid/Easy Orders against real exports, real store exports >20,000 rows, Safari/Firefox, screen readers, concurrent edits, performance on low-memory phones. Not built: AI mapping, live API sync.

## Advanced Onboarding / Questionnaire / Contracts QA
Unit (`npm test`, 134 tests, 11 files): finance (all pricing models, incomplete → null, fixed vs estimated, schedules), questionnaire generation / de-duplication / editing, XLSX + DOCX + PDF-form export → re-import round trip (Arabic digits, yes/no, options, tables, issue reporting), contract clauses / placeholders / status machine / approval snapshot immutability / versions / reminders, lifecycle derivation, onboarding activation (isolation, no signed contract required), DOCX/PDF generation (page count, Arabic shaping checked visually through LibreOffice and pdftoppm).
Browser (Playwright, AR + EN, 0 console errors): full 8-step run (two contacts, 4 catalog + 1 custom service, questionnaire method, scope, prices → 6 × 46,000 = 276,000 EGP, contract draft) → activation → Contracts list → approve (read-only after) → sent → awaiting → "signed" blocked until the confirmation box is ticked → activity log; Settings tabs (provider, service catalog); questionnaire builder; DOCX / XLSX / PDF download from the browser and XLSX re-import; mobile 390 px + dark mode (no horizontal overflow on three steps); classic wizard and another client's contracts page unaffected (isolation); incomplete-onboarding card.
**Found and fixed during QA:** render loop in the contract step (selector returned a new array every time); the financial summary showed "EGP 0" for unpriced services (now N/A, and contract value `null` until at least one line is complete); Arabic phone numbers starting with "+" rendered reversed in the preview/PDF (now isolated with an LRM).
**Not verified:** signed-file upload through the real file picker (logic tested, UI path only partly), questionnaire re-import of Word/PDF files filled by a real client in Word/Acrobat, contract wording by a lawyer, Safari/Firefox, screen readers, real e-mail delivery (not built), tablet widths.

## Client Portal / approvals / communication QA
**Automated (vitest, 172 tests):** approval policy precedence, gating, version binding and invalidation, stale-request rejection, rule any/all/primary, bulk approval skipping changed versions, internal-comment separation, no approval for published content; dispatcher honesty (email `notConfigured`, WhatsApp `prepared`/`opened`, no fabricated delivered/read), de-duplication, consent, per-contact channels, disabled events, reminders (once per mark, max count, stop on decision, never approve); invitation hashing/single use/expiry/revocation/resend, session invalidation on revoke, cross-client and hidden-section denial, preview is view-only; phone normalisation (Arabic digits, 00/+), wa.me URL encoding, template variable validation, email templates escaping + verbatim subjects.
**Browser (Playwright, AR; EN + dark + 390px spot checks, 0 console errors):** full scenario — add contact, enable, sections, policy, comm settings, invite link → join → review → feedback → request changes → staff edit → v2 → compare → notification center → templates; staff gate toast when moving to published without approval; bulk approval; direct URL to another client and to a missing content id denied; no horizontal overflow on mobile.
**Found and fixed during QA:** content titles are bilingual objects (rendered "[object Object]"); published content could be sent for approval; legacy "client approval" stage showed as awaiting the client when no request existed.
**Not verified:** real email delivery, real WhatsApp opening on a phone, Supabase Auth/RLS (not deployed), scheduler, large-volume performance, screen-reader pass.

## AI assistant — Phase 1
- Unit tests: `tests/ai-chat.test.ts` (validation, prompt rules, SSE, usage/cost, daily window, message alternation, per-client context isolation) — passing.
- **Live verification (2026-12-06, project NASAQ by SMART TOOLS, function `ai-chat` v3, model gpt-5-mini via OpenAI):**
  - No token → 401; invalid JWT → 401 (gateway). Real user sign-in (Supabase Auth) → AI page.
  - Real question from the UI with the ELEVEN client context: HTTP 200, streamed answer (first text ≈ 3.9–4.9 s, total ≈ 19–24 s, ≈5.5k chars) citing `[S#]` and listing missing data. Stop button returns control and the row ends as `stopped`.
  - `ai_usage_log` rows (read as the user via RLS): ok → 8,344 in / 1,564–1,721 out tokens, latency 17–22 s; stopped → tokens null (provider reports usage only at the end). `est_cost_usd` is null because `ai_model_pricing` is empty.
  - Bugs found and fixed during verification: (1) 42501 permission denied for `service_role` on new tables → `0004_ai_chat_grants.sql`; (2) usage row stayed `pending` after Stop → finalization now runs under `EdgeRuntime.waitUntil`.
  - Not yet verified: the 30-message daily limit (needs 30 requests), a second user's isolation, `AI_PROVIDER=anthropic`.

## Knowledge library (live test 2026-12-06, test account, real OpenAI embeddings)
| Check | Result |
|---|---|
| Upload MD / TXT / DOCX / PDF (Arabic) | ready; chunks stored with section (MD/DOCX) or page (PDF) |
| Same file twice | rejected (409, "already in the library") |
| Scanned PDF | rejected with "no extractable text (no OCR)"; no row left behind |
| Arabic PDF text | extraction fixed (visual→logical order, word-for-word on 4 pages); tashkeel dropped in that layout |
| Search | server scores equal an independent cosine computed from the stored vectors; relevant 0.14–0.68, unrelated ≤ 0 |
| Chat `kb` | answers from excerpts with `[K#]` → "title — page"; correct page after page-aware chunking |
| Question outside the library | "not in the library" with no model call (`model='none'`) |
| LinkedIn question (topic not covered) | model says the library has nothing on it instead of inventing |
| `kb_client` / `client` | answer mixes `[K#]` and `[S#]`; costs ≈ $0.01 / $0.0075 per request |
| Delete a file | chunks 2→0, storage object removed |
| Access | anonymous: 401 on tables and RPC, empty storage list; signed-in user cannot call `kb_match_chunks` directly |
Bugs found and fixed during the test: per-glyph PDF items were joined with spaces (letters split); Arabic PDF in visual order was unreadable; the model wrote a wrong page in its own citation (now markers only, labels from the server); fixed similarity threshold 0.2 would have hidden a correct hit at 0.14 (now 0.10); stale search results were shown while a new search ran.
Not tested: see FEATURE-STATUS.md.

## Phase 0 — quality gates (feature/phase0-saas-foundation)
| Gate | Before (checkpoint `6800d00`) | After |
|---|---|---|
| `tsc --noEmit` | clean | clean |
| ESLint (`--max-warnings=0`, now also `tests-pg`, `e2e`) | clean | clean |
| `npm run build` | OK | OK |
| `npm test` (vitest) | 19 files / 199 tests | **20 files / 213 tests** (199 original untouched + 14 new security groups, ≈190 individual checks) |
| `npm run test:pg` (real local PostgreSQL 16) | — | 2 files / 8 tests (concurrency + staging SQL scripts) |
| `npm run e2e` (Playwright, Chromium desktop + Pixel 5) | — | 29 passed |
Test layers: **unit** (vitest, 199+) · **local DB simulation** (pglite: `db-organizations`, `db-org-security`) · **real local PostgreSQL** (`tests-pg`) · **real Supabase staging**: blocked (no project/approval) · **not implemented**: client-portal authorization, storage-policy, data-migration integrity, Edge Function auth.
Bug found by the real-PostgreSQL test (invisible to pglite): 0006's last-owner trigger could leave an organization with no owner when two owners left at the same moment → fixed in 0007 (row lock).
Known UI issue (not changed): at 768 px the top-bar action group overflows the page by ~9 px (Arabic) / ~22 px (English) on `/c/:id/overview`.
