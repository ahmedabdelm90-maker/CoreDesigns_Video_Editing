# Feature Status
Legend: ✅ Implemented & tested in browser · 🧪 Demo-only (simulated) · 🔜 Future (not built)

| Area | Status | Notes |
|---|---|---|
| Agency dashboard, clients list/wizard, team | ✅ | Filters persist; client archive/duplicate |
| Annual / content / client calendars | ✅ | Year/month/week/list; drag-drop (mouse) + "Move to" select for touch |
| Tasks, approvals, performance, reports (agency) | ✅ | |
| Client overview, Business Intelligence, Audience, Competitors | ✅ | SWOT, segments, VoC, confidence levels |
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
