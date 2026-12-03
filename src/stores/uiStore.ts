import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Lang } from '@/types';
import type { Module, Action } from '@/services/permissions';
import type { Role } from '@/types';

interface UIState {
  lang: Lang; theme: 'light' | 'dark'; collapsed: boolean; mobileNav: boolean;
  year: number; month: number; // 0-11
  currentUserId: string; // demo "viewing as"
  filters: Record<string, Record<string, string>>;
  views: Record<string, string>;
  /** Product & service scope per client: 'all' | '__brand' | offer id */
  offerScope: Record<string, string>; setOfferScope: (clientId: string, v: string) => void;
  /** days to keep un-approved import proposals/excerpts (0 = keep) */
  importRetentionDays: number; setImportRetentionDays: (d: number) => void;
  readNotifs: string[]; matrix: Record<Role, Record<Module, Action[]>> | null;
  setMatrix: (m: Record<Role, Record<Module, Action[]>> | null) => void;
  setLang: (l: Lang) => void; setTheme: (t: 'light' | 'dark') => void; toggleCollapsed: () => void; setMobileNav: (v: boolean) => void;
  setYear: (y: number) => void; setMonth: (m: number) => void; setCurrentUser: (id: string) => void;
  setFilter: (scope: string, key: string, value: string) => void; clearFilters: (scope: string) => void;
  setView: (scope: string, v: string) => void; markRead: (ids: string[]) => void;
}

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      lang: 'ar', theme: 'light', collapsed: false, mobileNav: false, year: 2026, month: 11, currentUserId: 'u_ahmed',
      filters: {}, views: {}, offerScope: {}, setOfferScope: (clientId, v) => set((s) => ({ offerScope: { ...s.offerScope, [clientId]: v } })), importRetentionDays: 0, setImportRetentionDays: (importRetentionDays) => set({ importRetentionDays }), readNotifs: [], matrix: null, setMatrix: (matrix) => set({ matrix }),
      setLang: (lang) => set({ lang }), setTheme: (theme) => set({ theme }),
      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })), setMobileNav: (mobileNav) => set({ mobileNav }),
      setYear: (year) => set({ year }), setMonth: (month) => set({ month }), setCurrentUser: (currentUserId) => set({ currentUserId }),
      setFilter: (scope, key, value) => set((s) => ({ filters: { ...s.filters, [scope]: { ...(s.filters[scope] ?? {}), [key]: value } } })),
      clearFilters: (scope) => set((s) => ({ filters: { ...s.filters, [scope]: {} } })),
      setView: (scope, v) => set((s) => ({ views: { ...s.views, [scope]: v } })),
      markRead: (ids) => set((s) => ({ readNotifs: Array.from(new Set([...s.readNotifs, ...ids])) })),
    }),
    { name: 'strategy-os:ui:v1' },
  ),
);
