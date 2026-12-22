# Feature Status
Legend: ✅ Implemented & tested in browser · 🧪 Demo-only (simulated) · 🔜 Future (not built)

| Area | Status | Notes |
|---|---|---|
| Agency dashboard, clients list/wizard, team | ✅ | Filters persist; client archive/duplicate |
| Annual / content / client calendars | ✅ | Year/month/week/list; drag-drop (mouse) + "Move to" select for touch |
| Tasks, approvals, performance, reports (agency) | ✅ | |
| Client overview, Business Strategy, Audience Analysis & Persona Development, Competitors | ✅ | SWOT, segments, VoC, confidence levels |
| Annual / quarterly / monthly strategy, Social strategy | ✅ | Mix validation, next-month draft |
| Creative Strategy Engine (Insight→…→Learning) | ✅ | Tree/table/board/gallery, priority score, editable weights |
| Content library, Production Kanban (11 stages) | ✅ | Workflow rules, overdue flags |
| Campaigns, Creative Testing | ✅ | Missing metrics shown as N/A; decision suggestion never from CTR/CPL alone; never auto-winner |
| Analytics, Learning & Decisions, Assets | ✅ | Assets are links only (no upload) |
| Reports + print/PDF | ✅ | PDF via browser print dialog |
| Settings (language, theme, export JSON, reset) | ✅ | |
| AI Assistant | 🧪 | Canned templates from client data; clearly labeled; no model |
| Roles & permissions | 🧪 | Demo matrix + user switcher; not security |
| Authentication, multi-user sync, real database | 🔜 | Supabase repository stub only |
| Ad-platform / analytics API integrations | 🔜 | Metrics entered manually |
| File uploads, comments/@mentions, email notifications | 🔜 | |

## Multi-product portfolio & AI Brief Import (added)
| Feature | Status | Notes |
|---|---|---|
| Product & Service Portfolio (offers, categories, revenue streams, variants/packages, 8-tab brief, financials, completion %, link to all modules, scope filter, legacy-text review, v3→v4 migration) | ✅ | QA'd in browser (`QA-REPORT.md`). TREE Furniture offers are labelled demo data |
| AI Brief Import – upload (PDF/DOCX/XLSX/CSV/TXT, multi-file, drag-drop, per-file type, instructions, signature/size/count validation) | ✅ | Files are read in the browser; bytes are never stored |
| Extraction engine (pdfjs-dist, mammoth, exceljs, own CSV/TXT) with page / paragraph / sheet / cell references | ✅ | Arabic shaped-PDF text is un-shaped (`fixVisualArabic`); tables keep product↔price↔cost per row |
| Scanned PDF | ⚠️ detected, **not extracted** | Reported as "needs OCR"; `extraction/ocr.ts` is the integration point, no OCR engine is shipped |
| `.doc` / `.xls` (legacy binary) | ❌ not supported | Reported with an explicit "convert to .docx/.xlsx" message |
| Rule-based analyzer ("demonstration mode") | 🧪 | Deterministic label/heading/table mapping, **not AI**; free-form prose is not understood. Labelled as such in the UI |
| AI analysis via server (Edge Function `supabase/functions/analyze-brief`) | 🔜 prepared | Client + schema validation + consent + error handling tested with a mocked endpoint; the function itself is **not deployed or tested against a live provider**. Keys live only server-side |
| Review (accept/edit/reject, alternatives for conflicts, filters, bulk-accept safe subset), merge/split/rename/remove records, duplicate detection | ✅ | |
| Gap analysis (grouped/prioritised, answer inline, save for later, copy, print-to-PDF, client-friendly, WhatsApp text) | ✅ | PDF = browser print |
| Merge modes (fill missing / review & merge / selected sections), import history, rollback | ✅ | Rollback only reverts what was not edited since |
| Role-based document access, org-level isolation, server-side document storage, audit log service | 🔜 | Client isolation by `clientId` is implemented; storage/audit need the backend |

## Smart Client Onboarding & Business Offering Brief (added)
| Feature | Status | Notes |
|---|---|---|
| "Add new client" method selection (manual / import ready brief) | ✅ | `features/clients/ClientOnboarding.tsx`; manual = the existing wizard |
| Brief upload for onboarding (Word, PDF, Excel, CSV, TXT; multi-file; drag-drop; remove; status; instructions) | ✅ | Reuses the Brief Import upload/extraction components; analysis runs on an **empty workspace** (no data of other clients is read) |
| Analysis → pre-filled questionnaire (name, industry, overview, model, offering & pricing, objectives, challenges, performance, USP, positioning, tone, audience, competitors, channels, budget, KPIs) | 🧪 | Rule-based (**not AI**) and labelled so; works for labelled fields, headings, lists, tables and the stated-price sentence. Free-form prose is not understood. AI path = same Edge Function (prepared, not deployed) |
| Analysis summary (answered / unanswered / needs review / products / services / completion %) and the four actions | ✅ | Completion % = required fields only |
| Field indicators (extracted / needs review / not available / edited manually) + source reference | ✅ | "Edited" = differs from the extracted value; kept in drafts |
| Detected products & services → independent portfolio records on approval (per-item include/skip), extra segments, competitors | ✅ | Created through `commitImport` (audited, import record kept for rollback in Brief Import history) |
| Drafts (save, list, resume, delete) | ✅ | `onboardingDrafts` collection; the client workspace is created **only** on final approval |
| Offering section refactor (7 simple fields) + Pricing Summary card (range bar, average marker, "Not specified", never 0) | ✅ | Business page + wizard; legacy `products`/`pricing` text kept and flagged |
| Pricing validation (min ≤ avg ≤ max, non-negative) | ✅ | Wizard, editor and `services/pricing.ts` |
| Portfolio price suggestion | ✅ | Needs ≥ 3 comparable fixed prices in the chosen currency; subscriptions, quotations, archived and other currencies excluded; never auto-applied |
| Pricing extraction: stated min/max/avg, never computed average | ✅ | "30 ألف إلى 45 ألف جنيه" → min 30000, max 45000, EGP, average empty |
| Scanned PDFs, legacy .doc/.xls, real AI analysis, server-side storage | ❌ / 🔜 | Same limits as Brief Import |

## E-commerce Bulk Product Import & Catalog Management (added)
| Feature | Status | Notes |
|---|---|---|
| Products & Services page options (add product, add service, import from online store, download template) + link to catalog | ✅ | Manual flows unchanged |
| Upload: .xlsx, .xls, .csv, UTF-8 Arabic/English, several files, several sheets, drag-drop, size/format validation, corrupt/password files rejected | ✅ | 25 MB / 20,000 rows / 200 columns per file. Windows-1256 CSV is decoded with a visible warning |
| Platform adapters: Shopify, WooCommerce | ✅ | Built from the documented export formats; tested with realistic fixtures |
| Platform adapters: Salla, Zid, Easy Orders | 🧪 best effort | Common column names only — **not verified against real exports**; the UI says so. Custom files work for any platform |
| Auto-detect platform + auto column mapping (EN/AR synonyms) + manual correction + saved mapping templates | ✅ | Confidence badges; unmapped columns ignored; custom variant attributes supported |
| Validation (missing name, invalid/negative/missing price, duplicate SKU/ID, missing category, invalid image URL, invalid stock, unsupported status, mixed currency, orphan variants) | ✅ | Errors skip only the bad record; warnings never block |
| Variants: group by handle / parent id / external id; own SKU, price, cost, stock, attributes; split/merge in preview | ✅ | Never grouped by name |
| Categories: hierarchy detection, create / use existing / merge / rename / add parent-child, uncategorized fix, bulk assign | ✅ | |
| Duplicate prevention: external ID+platform+store → SKU → handle; Skip (default), Update selected field groups, Review & Merge | ✅ | Review is per product × field group (not per single field) |
| Preview: 8 stats, search, filters, inline edit, include/exclude, error report CSV | ✅ | Virtualised table |
| Large files: batches of 250, progress, cancel, retry failed rows, storage pre-check, undo of a batch the browser refuses | ✅ | Tested 1,000 / 5,000 / 7,000 / 20,000 rows. **Practical limit ≈ 4,000–5,000 products in the demo (localStorage ~5 MB)**; bigger files import "what fits" and say so |
| Import history, reports, retry failed, rollback | ✅ | Rollback keeps products that are linked to strategies or edited since; restores updated fields only if unchanged |
| Catalog page: table, grid, by-category views; search/filter/sort/pagination; bulk category, priority, classification, status, archive; export CSV/Excel; N/A for missing values | ✅ | Product detail = existing product page |
| Marketing classification (Hero, Best Seller, High-Margin, Entry, Premium, New, Seasonal, Cross-Sell, Upsell, Low-Priority, Not selected) | ✅ | Always manual / bulk — never auto-assigned |
| Marketing product groups (manual + rule-based) and category/group-level strategy targeting + scope filter (`cat:` / `grp:`) | ✅ | Group & category scope covered by unit tests; one browser check for group creation |
| Business Brief pricing proposal from the catalog (min, max, average, median, active products, categories) | ✅ | Proposal only; applied to the form fields and still needs Save. Parent price = cheapest variant; average needs ≥ 3 prices |
| Template download (Excel + CSV) with samples, instructions, required/optional, AR/EN names | ✅ | Only Product Name is required |
| Storage full → visible error + batch undone; pending save flushed on page hide | ✅ | |
| AI-assisted mapping / categorisation | ❌ not built | Optional in the brief; deterministic only |
| Live API sync with stores | ❌ / 🔜 | Not built, no fake connection |
| Web Worker parsing | ❌ | Chunked + fast; fine up to the limits above |
| Real multi-user attribution (`user`) | 🧪 | Uses the demo "viewing as" user

## Advanced Client Onboarding, Brief Builder & Contract Generator
| Feature | Status | Notes |
|---|---|---|
| 8-step onboarding wizard (autosave draft, previous/next, step indicators, edit completed steps, resume from Clients, save & exit) | ✅ | Classic wizard kept at `/clients/new/classic` |
| Multiple contacts with roles; primary and signatory chosen independently; legal profile separate from brand | ✅ | |
| Service catalog (44 default services / 6 categories) + custom services; admin manager in Settings (add / edit / archive / reorder / re-categorise / restore defaults) | ✅ | Edits never change existing clients' agreements |
| Business Brief: A manual, B import (reuses brief-import), C generated questionnaire | ✅ | B in onboarding reuses the existing extraction/analysis; AI mode needs the (not deployed) Edge Function |
| Questionnaire: 22 sections, service-specific de-duplicated questions, builder (add/edit/delete/duplicate/reorder/hide/required/help/example/custom/templates/preview) | ✅ | Every question has a stable id and a target field |
| Questionnaire export DOCX / PDF (fillable) / XLSX, AR + EN; deterministic re-import with apply-empty / overwrite and issue report | ✅ | Re-import is rule-based (no AI). A heavily re-formatted Word file can be read incompletely — it reports this |
| Scope of Work builder, templates, export alone or as contract appendix | ✅ | |
| Financial agreement: 7 pricing models, fixed vs estimated separated, ad budget separate, expenses, payment schedule, N/A for missing | ✅ | Commissions never shown as guaranteed |
| Contract generator: 7 types, AR/EN, 28 editable clauses, rich-text editor, split preview, DOCX + PDF export | ✅ | Template text, not legal advice; missing data shown as `________` |
| Provider profile (Settings) | ✅ | |
| Contracts section per client: list, statuses, approval snapshot, versions, signed-file upload (IndexedDB), explicit "signed" confirmation, termination note, renewal draft, activity log | ✅ | Files live in the browser, not a server |
| Expiry / renewal reminders | 🧪 | In-app banners only; no email/push |
| 13-stage client lifecycle (derived + manual stages), separate from marketing status | ✅ | Shown on the client overview |
| Module recommendation from services; activation requirements configurable; hidden sidebar modules | ✅ | Admin UI to change modules after activation: 🔜 |
| Proposed recurring tasks generated from the scope (with confirmation for large counts) | ❌ not built | |
| Reusable scope/contract/questionnaire templates list in Settings | ✅ | Rename/edit of saved templates: 🔜 (delete only) |
| E-signature, contract emailing, server-side storage | ❌ / 🔜 | Not built |

## Client Portal, content approval, email & WhatsApp (this update)
| Capability | Status | Notes |
|---|---|---|
| Portal admin: enable, contacts, invite link, email invite (queued), resend, revoke, preview as client | ✅ browser demo | Session = sessionStorage; **not production security**. Real auth: 🔜 Supabase Auth + RLS (SQL prepared) |
| 18 visibility sections, deny by default, always-private list | ✅ | Enforced in the portal data view (`portalView`) and tested; DB-level RLS prepared, not deployed |
| Portal pages: overview, plan, calendar, approvals, service progress, reports, documents, notifications | ✅ demo data | Performance numbers are manual entries, labelled with period/source; no fictional metrics. Shared-document upload: ❌ not built |
| Approval policies (4 modes, 4 levels, any/all/primary), logged changes, approver reassignment with history | ✅ tested | |
| 14-status derived view, gate for approved/scheduled/published, version binding, invalidation on edit, compare | ✅ tested | Gate also blocks legacy moves when a policy exists |
| Client review: explicit approve, change request with categories, structured feedback, internal/client separation, revision task, bulk approval of exact versions | ✅ browser-tested | |
| Reminders (24h/48h/before deadline/custom/max/stop rules, manager alert) | ✅ logic tested | Scheduler (cron) not deployed: runs only when invoked; Edge Function is a skeleton |
| Email templates A–E (AR/EN) + preview | ✅ | **Actual sending: ❌ no provider connected** (status `notConfigured`); Edge Function adapters for Resend/Postmark/SendGrid written, untested |
| WhatsApp Click-to-Chat (wa.me), preview/edit, templates manager, consent, per-event switches | ✅ | Opening ≠ sent. Cloud API (Mode B): interfaces + signed webhook skeleton only 🔜 |
| Notification center (email/WhatsApp/in-app), communication history, retry | ✅ | Retry cannot succeed without a provider |
| Supabase migration + RLS, Edge Functions, SPF/DKIM/DMARC doc | 🧪 prepared, **not applied/deployed/tested** | See API-SPECIFICATION.md for the missing-dependencies list |

## SMART AI Marketing Assistant — Phase 1 (see AI-INTEGRATION.md)
| Capability | Status |
|---|---|
| Supabase Auth (sign up / sign in), `profiles` table + trigger | Implemented (migration 0003 + UI); not yet applied to a live project |
| `ai-chat` Edge Function (JWT, OpenAI (gpt-5-mini) streaming, limit, usage log) | **Deployed and verified live** (real request, stop, usage log); daily limit and cross-user isolation not yet exercised |
| Chat UI: client selector, history, search, streaming, stop, copy, Markdown + tables, source refs | Implemented |
| Marketing Consultant mode, Egyptian Arabic default | Implemented |
| Other 5 modes, AI Actions, regenerate, attachments, panel, RAG, memory, credits, admin dashboard | Planned (Phases 2–4) |

## Knowledge library for the AI assistant (this update)
- Page `/knowledge`: upload PDF/DOCX/TXT/MD (drag & drop, real per-batch progress), kind (book/summary/other), list with status, delete with confirmation (chunks cascade + storage object removed), "try searching" box with similarity. Source-mode selector in the assistant (library + client / library only / client only) and expandable source excerpts.
- Verified live (deployed `kb` v3, `ai-chat` v6, migration 0005): upload of MD/TXT/DOCX/PDF, duplicate rejection, scanned-PDF rejection, search, chat answers in all modes with page citations, "not in the library" short-circuit, delete cascade + storage cleanup, no access without a session. See QA-REPORT.md.
- NOT verified live: the 20 MB / 50-file limits and the daily embedding budget (unit/code only), a second user's isolation (RLS policies + anonymous access were checked, not a second account), the Anthropic path, very large books (HNSW size on the free-tier DB), Arabic PDFs from generators other than Chromium, OCR (not supported).

## Phase 09 — slice 1 (this update)
- Product renamed to NASAQ — نسق in the UI, documents, exports and README (saved-data storage keys deliberately keep the old `strategy-os:` prefix so existing browser data is not lost).
- `0006_organizations_roles.sql` written; checked only against a local Postgres emulator (pglite), NOT applied to the real Supabase project.
- Checkpoint: local git tag `pre-phase09` at 8440783 (pushing the tag was refused by the environment; that commit is on the remote branch).

## Phase 0 — SaaS foundation (branch `feature/phase0-saas-foundation`)
| Item | Status | Notes |
|---|---|---|
| `0007_org_security_revision.sql` (single platform-admin authority, invitations, org limits, ownership transfer, immutable fields, audit hardening, race-safe last-owner) | 🧪 | Checked on pglite + a **real local PostgreSQL 16**; **NOT applied to any Supabase project** (production or staging) |
| `0001` obsolete portal draft | archived | `supabase/archive/` — never applied, cannot be applied on a real DB |
| App code (`src/`) | unchanged | No route, module, style or locale changed; data is still localStorage |
| Playwright E2E (29 tests: smoke, all routes, RTL/LTR, responsive, export, auth pages) | ✅ local | Supabase blocked in the fixture; known UI issue: top-bar overflows ~9–22 px at 768 px width |
| Backup/verify/restore-test scripts | ✅ on local PostgreSQL | Not run against Supabase; CLI-dependent parts untested |
| Staging package (`docs/STAGING.md`, `supabase/staging/*.sql`, `.env.staging.example`) | 🔜 prepared | No staging project reference was supplied; nothing deployed |
| Staging-validated tests (real Supabase stack) | ⛔ blocked | Needs the staging project + approval |
