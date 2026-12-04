import { useSyncExternalStore } from 'react';
import type { PortalSession } from './types';
/** DEMO ONLY: the session lives in sessionStorage of this browser. Not production security (production = Supabase Auth). */
const KEY = 'strategyos.portal.session';
const subs = new Set<() => void>();
export const getSession = (): PortalSession | null => { try { const s = sessionStorage.getItem(KEY); return s ? (JSON.parse(s) as PortalSession) : null; } catch { return null; } };
export const setSession = (s: PortalSession | null) => { try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch { /* storage blocked */ } subs.forEach((f) => f()); };
export const useSession = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => sessionStorage.getItem(KEY));
export const inviteUrl = (origin: string, clientId: string, token: string) => `${origin}/portal/${clientId}/join/${token}`;
