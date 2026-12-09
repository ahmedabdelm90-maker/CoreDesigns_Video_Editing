# QA Checklist (honest status)
Legend: ✅ Passed (executed) · ❌ Failed · ⬜ Not tested · 🏭 Requires production environment

| Area | Status | Notes |
|---|---|---|
| Landing page renders, headline exact | ✅ | headless Chromium |
| Survey: Q1–Q12 flow, required, review, submit, thank-you | ✅ | scripted run |
| Max selections (Q4 ≤3, Q7 ≤5) | ✅ Q4 verified | Q7 ⬜ |
| Exclusive options (Q6) | ✅ | |
| Consent requires contact method | ✅ | |
| Conditional thank-you message | ✅ | |
| New response updates admin KPIs | ✅ | started 56→57 |
| All 13 admin pages render without console errors | ✅ | |
| Mobile landing: no horizontal overflow | ✅ | 390px |
| Mobile survey/dashboard (drawers, tables) | ⬜ | visual pass needed |
| Filters affect KPIs/charts/reports | ⬜ | manual |
| Survey builder edit/publish/versioning | ⬜ | manual |
| XLSX export (real file, 10 sheets) | ⬜ | CDN blocked in test sandbox; run in published artifact |
| PDF export (Arabic shaping) | 🏭 | HTML print layout only |
| Arabic RTL, number/percent bidi | ✅ (fixed with isolates) | |
| Authentication / RLS / rate limiting | 🏭 | SQL provided, not executed |
| Data privacy / deletion on request | ⬜ UI | 🏭 enforcement |
