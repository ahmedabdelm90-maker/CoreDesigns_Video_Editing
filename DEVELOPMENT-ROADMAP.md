# Development roadmap
1. **Backend**: Supabase auth/RLS, repository implementation, deploy `analyze-brief`, test against a live provider, model-quality evaluation set.
2. **Import**: OCR (server-side), secure document storage + retention job + audit log, role-based document access, `.doc/.xls` conversion service, comparing prices across currencies.
3. **Portfolio**: product-level performance import from ad platforms; role-based financial visibility enforced server-side.
4. **Quality**: Playwright suite in CI, accessibility audit, Safari/Firefox testing.

5. **Catalog**: move product storage to IndexedDB/Supabase (removes the ~5,000-product browser limit); Web Worker parsing; verify Salla / Zid / Easy Orders adapters against real exports; optional AI-assisted ambiguous column mapping and category suggestions (must never invent data); live API sync (Shopify, WooCommerce, Salla, Zid) as a separate feature distinct from file import; product-level performance attribution.

6. **Agreements / contracts** (not built yet): e-signature or Supabase Storage for signed files (now browser IndexedDB), email sending of contracts and reminders (now in-app banners only), proposed recurring tasks from the scope with confirmation, role-based visibility of financial data, a second human review of contract wording by a lawyer, multi-currency contracts, server-side PDF/DOCX generation for very large documents.

7. **Portal & communication to production**: redesign the portal schema on top of 0006/0007 (the old `0001_client_portal.sql` is archived as obsolete) and write RLS tests (cross-client reads, revoked members, expired links, internal feedback never visible); implement `portal-invite` (Supabase Auth magic link) and `portal-decide` (only writer of decisions); connect a verified email provider + SPF/DKIM/DMARC and deploy `dispatch-notifications`; schedule `run-reminders` (port `dueReminders`); private storage + signed URLs for assets and shared documents; optional WhatsApp Cloud API (Meta Business, approved templates, signed webhook); move the demo session out of sessionStorage.
