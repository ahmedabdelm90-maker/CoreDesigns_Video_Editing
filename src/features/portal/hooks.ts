import { useCallback } from 'react';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { useProvider } from '@/features/agreements/store';
import type { DB } from '@/repositories';
import type { Actor } from './approval';
import type { EmailBrand } from '@/features/communication/emailTemplates';

/** The signed-in team member as an audit actor. */
export function useActor(): Actor {
  const id = useUI((s) => s.currentUserId) ?? 'user'; const m = useData((s) => s.db.team.find((t) => t.id === id));
  return { kind: 'team', id, name: typeof m?.name === 'string' ? m.name : m?.name?.en ?? id, role: String(m?.role ?? 'team') };
}
/** Applies a pure engine function to the store (one persisted write). */
export function useApply() { const applyDb = useData((s) => s.applyDb); return useCallback((fn: (db: DB) => DB) => applyDb(fn(useData.getState().db)), [applyDb]); }
export function useBrand(): EmailBrand { const p = useProvider(); return { name: p.commercialName || p.legalName || 'STRATEGY OS', email: p.email, phone: p.phone }; }
export const origin = () => (typeof window === 'undefined' ? '' : window.location.origin);
