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
