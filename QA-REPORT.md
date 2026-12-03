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
