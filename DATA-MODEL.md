# Data Model
Collections: clients, team, audiences, insights, competitors, plans, pillars, topics, angles, concepts, content, campaigns, tests, learnings, events, assets, businessProfiles, socialPlans, reports.
Chain: Insight → Pillar → Topic → Angle → Concept (hook/script) → Content/Asset → Test → Learning. Each record: `id`, `clientId`, auto `code` (e.g. ELV-CR-001), `createdAt/updatedAt`.
Test metrics are raw nullable numbers (null = N/A); rates are derived in `services/metrics.ts`.
Supabase mapping: one table per collection, `client_id` FK with row-level security by client membership (Phase I).
