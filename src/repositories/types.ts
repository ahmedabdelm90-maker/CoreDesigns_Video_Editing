import type { CollectionName, Rec } from '@/types';

export type DB = Record<CollectionName, Rec[]>;

/**
 * Persistence contract. The demo uses LocalRepository (localStorage).
 * A Supabase implementation must satisfy the same interface — every client-scoped
 * query is filtered by clientId (enforced server-side by RLS in production).
 */
export interface Repository {
  load(): DB | null;
  save(db: DB): void;
  clear(): void;
  /** Reserved for the future async backend; the demo store works on the in-memory snapshot. */
  readonly kind: 'local' | 'supabase';
}
