import type { Repository } from './types';

/**
 * PLACEHOLDER — not implemented in v1.0 demo.
 * Future: per-collection async CRUD against Supabase tables described in docs/DATA-MODEL.md,
 * always scoped by organization_id + client_id and protected by Row Level Security.
 * Never ship a service-role key in the browser.
 */
export const supabaseRepository: Repository = {
  kind: 'supabase',
  load() { throw new Error('Supabase repository is not implemented yet. See docs/ARCHITECTURE.md'); },
  save() { throw new Error('Supabase repository is not implemented yet.'); },
  clear() { throw new Error('Supabase repository is not implemented yet.'); },
};
