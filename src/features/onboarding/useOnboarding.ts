import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '@/stores/dataStore';
import type { Rec } from '@/types';
import { emptyOnboardingData, type OnboardingData, type OnboardingRecord } from './model';

/** Autosaving onboarding draft: every change is written to the `onboardings` collection (debounced) and flushed when the page is left. */
export function useOnboarding(id: string | null) {
  const rec = useData((s) => (id ? (s.db.onboardings.find((o) => o.id === id) as unknown as OnboardingRecord | undefined) : undefined));
  const update = useData((s) => s.update);
  const [data, setDataState] = useState<OnboardingData>(() => ({ ...emptyOnboardingData(), ...(rec?.data ?? {}) }));
  const [step, setStepState] = useState<number>(rec?.step ?? 0);
  const [visited, setVisited] = useState<OnboardingRecord['visited']>(rec?.visited ?? {});
  const [savedAt, setSavedAt] = useState<string | null>(null); const [dirty, setDirty] = useState(false);
  const latest = useRef({ data, step, visited }); latest.current = { data, step, visited };
  const flush = useCallback(() => { if (!id) return; const { data: d, step: s, visited: v } = latest.current; const name = d.business.brandName.trim() || d.contacts[0]?.fullName?.trim() || ''; update('onboardings', id, { data: d, step: s, visited: v, name } as unknown as Partial<Rec>); setSavedAt(new Date().toISOString()); setDirty(false); }, [id, update]);
  useEffect(() => { if (!dirty) return; const t = setTimeout(flush, 700); return () => clearTimeout(t); }, [dirty, data, step, visited, flush]);
  useEffect(() => { const h = () => { if (dirtyRef.current) flush(); }; window.addEventListener('pagehide', h); return () => { window.removeEventListener('pagehide', h); h(); }; }, [flush]);
  const dirtyRef = useRef(false); dirtyRef.current = dirty;
  const setData = useCallback((f: (d: OnboardingData) => OnboardingData) => { setDataState((d) => f(d)); setDirty(true); }, []);
  const setStep = useCallback((s: number | ((x: number) => number)) => { setStepState((x) => (typeof s === 'function' ? s(x) : s)); setVisited((v) => v); setDirty(true); }, []);
  const markVisited = useCallback((k: string) => setVisited((v) => (v[k as keyof typeof v] ? v : { ...v, [k]: true })), []);
  return useMemo(() => ({ rec, data, setData, step, setStep, visited, markVisited, savedAt, dirty, flush }), [rec, data, setData, step, setStep, visited, markVisited, savedAt, dirty, flush]);
}
