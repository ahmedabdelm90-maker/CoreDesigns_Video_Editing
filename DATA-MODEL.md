# Data Model
Collections: clients, team, audiences, insights, competitors, plans, pillars, topics, angles, concepts, content, campaigns, tests, learnings, events, assets, businessProfiles, socialPlans, reports.
Chain: Insight → Pillar → Topic → Angle → Concept (hook/script) → Content/Asset → Test → Learning. Each record: `id`, `clientId`, auto `code` (e.g. ELV-CR-001), `createdAt/updatedAt`.
Test metrics are raw nullable numbers (null = N/A); rates are derived in `services/metrics.ts`.
Supabase mapping: one table per collection, `client_id` FK with row-level security by client membership (Phase I).

## `briefImports` (AI Brief Import)
`ImportRecord`: id, clientId, status (`draft|analyzed|committed|rolledBack`), mode (`fill|review|selected`), provider (`local|remote`), files[] (name, ext, size, category, status — **no file bytes**), entities[] (`ProposedEntity`: entityType, name, action create/merge/skip, matchId), proposals[] (`Proposal`: entityType, entityId, fieldId, proposedValue, source{docId, page, paragraph, sheet, cell, excerpt ≤300 chars}, alternatives[], status `directly|inferred|missing|conflicting|review`, confidence = evidence quality, decision `pending|accepted|rejected`, edited), gapAnswers[], changeLog[] (col, id, create/update, before, after), warnings, userName, stats. Records created by an import carry `importId`. Approved data is written to the real collections (`businessProfiles`, `offers`, `offerCategories`, `audiences`, `competitors`, `revenueStreams`); there is no parallel store. Validation: zod `analysisResultSchema` (types.ts).

## Smart onboarding & offering fields
**`businessProfiles` (new/changed)**: `offerModel` = `products | services | both` (legacy values still displayed), `offerOverview` (Bi/text), `currency` (EGP default in the UI, editable), `minPrice` / `avgPrice` / `maxPrice` (number or `null` = not specified, never 0), `pricingNotes`, plus `positioning`, `challenges[]`, `previousPerformance` written by onboarding. `products` / `pricing` free text remains as legacy.
Rules: `minPrice <= avgPrice <= maxPrice`; the average is never derived from min/max or AOV; the portfolio can only *suggest* values (`services/pricing.ts` → `portfolioPricing`).
**`onboardingDrafts`** (`clientId`-less, agency level): `{ id, name, source: 'manual'|'brief', step, values, orig, meta, offers[{id,name,kind,include}], imp }`. `values` = wizard answers, `orig` = values as extracted (to show "edited manually"), `meta[field] = { state: extracted|review|missing, source, note }`, `imp` = the analysis record (excerpts + proposals only, never file bytes). Deleted when the client is created.
On approval: `clients`, `businessProfiles`, `audiences`, `socialPlans`, `plans` as before; accepted offers / extra audiences / competitors are created by `commitImport` and a committed `briefImports` record keeps the change log.

## E-commerce catalog (added)
- `offers` (existing) gain catalog fields: `sku, barcode, brand, tags, shortDescription, stock, catalogStatus (active/draft/archived/outOfStock/discontinued), stockStatus, externalId, handle, productType, currency, source {platform, store, importId, fileName}, imported:'yes'`. Variants live in `offers[].variants[]` (own `sku, price, cost, stock, size, color, material, attrs`).
- `offerCategories` gain `parentId` (hierarchy; `imported:'yes'` when created by an import).
- `productGroups` `{clientId, name, type: manual|rule, offerIds[], rules[] {field, op, value, value2}, description}` — rule groups are evaluated live (all rules must match; missing numeric data never matches).
- `catalogImports` `{clientId, status: importing|completed|cancelled|failed|rolledBack, platform, store, fileName, files[], mode, userName, totals, counts {created, updated, skipped, failed}, changes {created[], updated[{id,before,after}], createdCategories[]}, failed[], retrySheets[], createdAt, finishedAt}` — the change-log makes rollback possible.
- `catalogMappings` `{clientId, name, platform, map {normalizedHeader: fieldId | 'attr:<name>'}}` — saved column-mapping templates.
- Strategy-like collections already carry `targetType` (brand/category/offers/group) + `offerCategoryId` / `productGroupId` / `offerIds`; `matchesScope` resolves category descendants and group members. Scope strings: `cat:<id>`, `grp:<id>`.
- Repository interface unchanged (Supabase-ready); `persistNow()` is local-only and flushes the debounced write.

## Advanced onboarding, agreements and contracts (added)
All collections below carry `clientId` except the catalog/templates/provider ones (agency level).
- `onboardings` `{ id, step, visited[], data: OnboardingData, clientId? , status }` — the draft. `data` = contacts, business (+legal), services, brief (method + `answers` by question id), financial, contract draft, activation settings. Autosaved; the client is created only by `activateOnboarding`.
- `clientContacts` `{ clientId, fullName, jobTitle, phone, whatsapp, email, roles[], isPrimary, isSignatory, … }` — many per client; primary and signatory are independent.
- `businessLegal` `{ clientId, legalName, country, city, address, website, social, commercialReg, taxReg }` — separate from the brand name (`clients.name`).
- `providerProfiles` (agency) — your legal identity, representative, payment info, default terms/footer, `remindDays`.
- `serviceCategories`, `serviceCatalog` (agency; empty = built-in defaults of 44 services in 6 categories; first edit copies them), `clientServices` `{ clientId, serviceId, custom, name, categoryId, scope, pricing }`.
- `scopeTemplates`, `questionnaireTemplates`, `contractTemplates` (agency), `questionnaireResponses`.
- `financialAgreements` `{ clientId, input, result, schedule, currency, startDate, endDate }` — `result` separates fixed/contractual from estimated; missing values are `null`.
- `contracts` `{ clientId, ref, type, lang, status, version, currentVersionId, approvedVersionId, startDate, endDate, value|null, remindDays, renewOfId }`, `contractVersions` `{ contractId, version, content (ProseMirror clauses), snapshot (frozen on approval), approved }`, `contractAttachments` (metadata; the file is in IndexedDB under `blobKey`), `contractStatusHistory` (activity log).
- `clients` gain: `modules[]` (workspace modules; the sidebar hides unlisted ones only when defined), `lifecycle` (manual stage), `onboardingId`.
