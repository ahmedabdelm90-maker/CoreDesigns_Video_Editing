# SMART TOOLS — Market Validation Platform (Phase 01: Interactive Preview)

Interactive Arabic/RTL preview: public 12-question survey + admin analytics dashboard, running on **Demo Data** (56 fictional sessions, flagged `Demo`).
Open `index.html` through any static server (or publish as a Claude Artifact). Libraries load from CDN: Lucide (icons), ExcelJS (real XLSX).

## Structure (maps 1:1 to the production layers)
| File | Production layer |
|---|---|
| `js/survey-def.js` | `survey_versions` + questions seed (`supabase/seed.sql` is generated from it) |
| `js/seed.js` | Demo data (**never ship**) |
| `js/store.js` | Data adapter — Demo (localStorage) ↔ Supabase (same method names) |
| `js/analytics.js` | Analytics utilities (all KPIs computed; missing → `غير متاح`) |
| `js/charts.js` | Charts (production: Recharts) |
| `js/export.js` | XLSX (ExcelJS) + report builder |
| `js/public.js`, `js/admin-*.js` | Pages / components |
| `supabase/migrations/*.sql` | Schema, RLS, `submit_survey()` RPC |

## Calculation rules (as specified)
Completion = complete ÷ started sessions · Feature/Pain % = selected ÷ answered · Beta interest = both "yes" answers ÷ Q11 answered ("maybe" separate) · Avg usefulness = Σ ratings ÷ valid ratings · multi-choice sums may exceed 100% · groups with n<10 are flagged.

## Production setup (Lovable + Supabase)
1. Create a Supabase project; run `0001_schema.sql`, `0002_rls_and_functions.sql`, then `seed.sql`.
2. Create users in Supabase Auth and insert roles into `user_roles` (`super_admin | research_analyst | beta_manager | viewer`).
3. Copy `.env.example` → `.env` (anon key only). **Never** put the service-role key or AI keys in the frontend.
4. Implement the `store.js` interface against Supabase (`submit_survey` RPC for submission, RLS-protected selects for admin). Replace Demo Admin Access with Supabase Auth + protected routes; remove `seed.js` and the preview bar.
5. Put an Edge Function (rate limit, honeypot/Turnstile) in front of `submit_survey`. Show the success page only after the RPC resolves.
6. PDF: server-side (Edge Function + Chromium) or pdfmake/@react-pdf with embedded IBM Plex Sans Arabic (OFL). Preview here is an HTML print layout.
7. AI Insights (optional): Edge Function receives aggregated stats only (no names/phones/emails), keys in secrets, output labelled as draft.
8. Deploy: GitHub → Lovable import (or paste `docs/LOVABLE_PROMPT.md`), connect Supabase, set env vars, publish.

## Honest limits of the preview
Auth is a demo role switcher (not security) · data lives in this browser · PDF = printable HTML · SheetJS/ExcelJS needs CDN access · no real rate limiting/RLS here (they are in the SQL).
