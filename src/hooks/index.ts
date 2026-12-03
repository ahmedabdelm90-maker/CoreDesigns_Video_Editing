import { useMemo, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useUI } from '@/stores/uiStore';
import { useData } from '@/stores/dataStore';
import { translate } from '@/locales';
import { tx } from '@/lib/utils';
import { optLabel } from '@/lib/options';
import { getEntity } from '@/lib/entities';
import type { Bi, CollectionName, Rec } from '@/types';
import { can, type Module, type Action } from '@/services/permissions';

export function useT() {
  const lang = useUI((s) => s.lang);
  const t = useCallback((k: string) => translate(lang, k), [lang]);
  const L = useCallback((v: Bi | undefined | null) => tx(v, lang), [lang]);
  const opt = useCallback((name: string, v?: string) => optLabel(name, v, lang), [lang]);
  return { t, L, lang, opt, isRtl: lang === 'ar' };
}

export function useClientId(): string | undefined {
  return useParams().clientId;
}

export function useClient(): Rec | undefined {
  const id = useClientId();
  const clients = useData((s) => s.db.clients);
  return useMemo(() => clients.find((c) => c.id === id), [clients, id]);
}

/** Records of a collection. For scoped collections, pass clientId to enforce isolation. */
export function useCollection(col: CollectionName, clientId?: string): Rec[] {
  const rows = useData((s) => s.db[col]);
  return useMemo(() => (clientId ? rows.filter((r) => r.clientId === clientId) : rows), [rows, clientId]);
}

export function useRecordTitle() {
  const { lang } = useT();
  const db = useData((s) => s.db);
  return useCallback((col: CollectionName, id?: string) => {
    if (!id) return '';
    const r = db[col].find((x) => x.id === id);
    if (!r) return '';
    return tx(r[getEntity(col)?.titleKey ?? 'name'], lang);
  }, [db, lang]);
}

export function useCan() {
  const uid = useUI((s) => s.currentUserId);
  const team = useData((s) => s.db.team);
  const role = team.find((m) => m.id === uid)?.role ?? 'admin';
  const matrix = useUI((s) => s.matrix) ?? undefined;
  return { role, can: (m: Module, a: Action) => can(role, m, a, matrix) };
}

export function useCurrentUser() {
  const uid = useUI((s) => s.currentUserId);
  const team = useData((s) => s.db.team);
  return team.find((m) => m.id === uid);
}

export function useClientData() {
  const cid = useClientId();
  const db = useData((s) => s.db);
  return useMemo(() => {
    const by = (c: CollectionName) => db[c].filter((r) => r.clientId === cid);
    return { content: by('content'), concepts: by('concepts'), angles: by('angles'), topics: by('topics'), pillars: by('pillars'), tests: by('tests'), campaigns: by('campaigns'), learnings: by('learnings'), audiences: by('audiences'), insights: by('insights'), plans: by('plans'), events: by('events') };
  }, [db, cid]);
}
