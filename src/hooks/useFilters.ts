import { useUI } from '@/stores/uiStore';
import { useCallback } from 'react';

/** Filter persistence: filters survive navigation and refresh (stored per scope). */
export function useFilters(scope: string) {
  const f = useUI((s) => s.filters[scope]) ?? EMPTY;
  const setFilter = useUI((s) => s.setFilter);
  const clearFilters = useUI((s) => s.clearFilters);
  const set = useCallback((k: string, v: string) => setFilter(scope, k, v), [scope, setFilter]);
  const clear = useCallback(() => clearFilters(scope), [scope, clearFilters]);
  const active = Object.values(f).filter((v) => v && v !== 'all').length;
  return { f, set, clear, active };
}
const EMPTY: Record<string, string> = {};

export function useView(scope: string, def: string) {
  const v = useUI((s) => s.views[scope]) ?? def;
  const setView = useUI((s) => s.setView);
  return [v, (x: string) => setView(scope, x)] as const;
}
