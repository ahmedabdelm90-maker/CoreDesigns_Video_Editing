# NASAQ — نسق · Marketing Business Operating System (an endorsed product of SMART TOOLS; formerly "STRATEGY OS")

Multi-client marketing & creative strategy workspace (front-end demo build **v0.9, review build**).
React 18 · TypeScript (strict) · Vite · Tailwind · Radix · Recharts · React Router · React Hook Form + Zod · Zustand · localStorage.

> **All data is fictional demo data** (CORE Designs, ELEVEN, SMART TOOLS, TREE Furniture). No backend, no auth, no real AI.

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck && npm run lint && npm test && npm run build
```
Settings → "Reset demo data" restores the seed. Arabic (RTL) is the default; switch language/theme from the header.

## Where things are
| Path | Purpose |
|---|---|
| `src/features/*` | One folder per module (dashboard, clients, creative-strategy, production…) |
| `src/lib/entities.ts` | Schema for every entity → generates forms, tables, filters, validation |
| `src/repositories/` | Data-access layer (`localRepository` live, `supabaseRepository` stub) |
| `src/services/` | Scoring, metrics (N/A handling), decision suggestions, permissions (demo), planning, reports, AI demo |
| `src/mocks/` | Seed data per demo client |
| `src/locales/` | Arabic / English strings |
Docs: `DESIGN-SYSTEM.md`, `ARCHITECTURE.md`, `DATA-MODEL.md`, `FEATURE-STATUS.md`, `QA-REPORT.md`, `docs/STRATEGY-OS-Product-User-Guide.pdf`.
