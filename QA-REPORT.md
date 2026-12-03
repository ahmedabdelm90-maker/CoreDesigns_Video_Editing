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
