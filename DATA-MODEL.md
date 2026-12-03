# Data Model
Collections: clients, team, audiences, insights, competitors, plans, pillars, topics, angles, concepts, content, campaigns, tests, learnings, events, assets, businessProfiles, socialPlans, reports.
Chain: Insight → Pillar → Topic → Angle → Concept (hook/script) → Content/Asset → Test → Learning. Each record: `id`, `clientId`, auto `code` (e.g. ELV-CR-001), `createdAt/updatedAt`.
Test metrics are raw nullable numbers (null = N/A); rates are derived in `services/metrics.ts`.
Supabase mapping: one table per collection, `client_id` FK with row-level security by client membership (Phase I).

## `briefImports` (AI Brief Import)
`ImportRecord`: id, clientId, status (`draft|analyzed|committed|rolledBack`), mode (`fill|review|selected`), provider (`local|remote`), files[] (name, ext, size, category, status — **no file bytes**), entities[] (`ProposedEntity`: entityType, name, action create/merge/skip, matchId), proposals[] (`Proposal`: entityType, entityId, fieldId, proposedValue, source{docId, page, paragraph, sheet, cell, excerpt ≤300 chars}, alternatives[], status `directly|inferred|missing|conflicting|review`, confidence = evidence quality, decision `pending|accepted|rejected`, edited), gapAnswers[], changeLog[] (col, id, create/update, before, after), warnings, userName, stats. Records created by an import carry `importId`. Approved data is written to the real collections (`businessProfiles`, `offers`, `offerCategories`, `audiences`, `competitors`, `revenueStreams`); there is no parallel store. Validation: zod `analysisResultSchema` (types.ts).
