import type { Role } from '@/types';

/**
 * DEMO PERMISSION MATRIX — UI-level only.
 * This is NOT security: it runs in the browser and can be bypassed by anyone.
 * Production enforcement = Supabase Row Level Security + server-side checks (see docs/ARCHITECTURE.md).
 */
export const MODULES = ['clients', 'business', 'audience', 'strategy', 'creative', 'content', 'production', 'campaigns', 'testing', 'analytics', 'learning', 'team', 'reports', 'settings', 'finance'] as const;
export type Module = (typeof MODULES)[number];
export const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve'] as const;
export type Action = (typeof ACTIONS)[number];

const all = (a: Action[]) => Object.fromEntries(MODULES.map((m) => [m, a])) as Record<Module, Action[]>;
const V: Action[] = ['view'], VC: Action[] = ['view', 'create', 'edit'], FULL: Action[] = ['view', 'create', 'edit', 'delete', 'approve'];

export const DEFAULT_MATRIX: Record<Role, Record<Module, Action[]>> = {
  admin: all(FULL),
  director: { ...all(FULL), settings: V, team: VC },
  accountManager: { ...all(['view', 'create', 'edit', 'approve']), team: V, settings: [] },
  socialStrategist: { ...all(VC), clients: V, team: V, settings: [], reports: VC, testing: V },
  creativeStrategist: { ...all(VC), clients: V, team: V, settings: [], campaigns: V, reports: V },
  contentCreator: { ...all(V), content: VC, production: VC, creative: V, settings: [], team: [], reports: [] },
  designer: { ...all(V), content: VC, production: VC, settings: [], team: [], reports: [], business: V },
  videoEditor: { ...all(V), content: VC, production: VC, settings: [], team: [], reports: [], business: V },
  mediaBuyer: { ...all(V), campaigns: VC, testing: VC, analytics: VC, learning: VC, settings: [], team: [], business: V },
  sales: { ...all([]), audience: VC, clients: V, content: V, learning: V },
  client: { ...all([]), content: ['view', 'approve'], production: ['view', 'approve'], reports: V, analytics: V, campaigns: V, clients: V },
};

// Confidential product / service financials (cost, margin, CAC). Prepared for role-based visibility.
const FINANCE: Record<Role, Action[]> = { admin: FULL, director: FULL, accountManager: V, socialStrategist: V, creativeStrategist: V, mediaBuyer: V, contentCreator: [], designer: [], videoEditor: [], sales: [], client: [] };
for (const r of Object.keys(DEFAULT_MATRIX) as Role[]) DEFAULT_MATRIX[r].finance = FINANCE[r];

export const can = (role: Role, module: Module, action: Action, matrix = DEFAULT_MATRIX) => matrix[role]?.[module]?.includes(action) ?? false;
