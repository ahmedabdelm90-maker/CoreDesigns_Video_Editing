import { useMemo } from 'react';
import { useData } from '@/stores/dataStore';
import type { Rec } from '@/types';
import { DEFAULT_CATEGORIES, DEFAULT_SERVICES, type ServiceCategory, type ServiceDef } from './services';
import { emptyProvider, type ProviderProfile } from './types';
import { DEFAULT_TEMPLATE } from '../questionnaire/bank';
import type { QTemplate } from '../questionnaire/types';

/** Catalog = built-in defaults until an admin edits it; the first edit copies the defaults into the collections (so nothing is lost and defaults stay recoverable). */
export function useCatalog(): { categories: ServiceCategory[]; services: ServiceDef[]; customised: boolean } {
  const cats = useData((s) => s.db.serviceCategories); const svcs = useData((s) => s.db.serviceCatalog);
  return useMemo(() => {
    const customised = cats.length > 0 || svcs.length > 0;
    const categories = (customised ? (cats as unknown as ServiceCategory[]) : DEFAULT_CATEGORIES).slice().sort((a, b) => a.order - b.order);
    const services = (customised ? (svcs as unknown as ServiceDef[]) : DEFAULT_SERVICES).slice().sort((a, b) => a.order - b.order);
    return { categories, services, customised };
  }, [cats, svcs]);
}
export function materializeCatalog() {
  const st = useData.getState(); if (st.db.serviceCategories.length || st.db.serviceCatalog.length) return;
  const db = { ...st.db, serviceCategories: DEFAULT_CATEGORIES.map((c) => ({ ...c, createdAt: '', updatedAt: '' })), serviceCatalog: DEFAULT_SERVICES.map((s) => ({ ...s, createdAt: '', updatedAt: '' })) } as typeof st.db;
  st.applyDb(db);
}
export function useProvider(): ProviderProfile {
  const rows = useData((s) => s.db.providerProfiles);
  return useMemo(() => (rows[0] ? ({ ...emptyProvider(), ...rows[0] } as unknown as ProviderProfile) : emptyProvider()), [rows]);
}
export function saveProvider(p: Partial<ProviderProfile>) {
  const st = useData.getState(); const cur = st.db.providerProfiles[0];
  if (cur) st.update('providerProfiles', cur.id, p as Partial<Rec>); else st.create('providerProfiles', { ...emptyProvider(), ...p } as unknown as Partial<Rec>);
}
export function useQTemplates(): QTemplate[] {
  const rows = useData((s) => s.db.questionnaireTemplates);
  return useMemo(() => [DEFAULT_TEMPLATE, ...(rows as unknown as (QTemplate & Rec)[]).map((r) => ({ id: r.id, name: r.name, sections: r.sections, questions: r.questions, updatedAt: r.updatedAt }))], [rows]);
}
export const isProviderReady = (p: ProviderProfile) => !!(p.legalName || p.commercialName);
