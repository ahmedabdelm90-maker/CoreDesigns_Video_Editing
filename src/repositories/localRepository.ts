import type { DB, Repository } from './types';

const KEY = 'strategy-os:db:v1';
let timer: ReturnType<typeof setTimeout> | null = null;

export const localRepository: Repository = {
  kind: 'local',
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as DB) : null;
    } catch { return null; }
  },
  save(db) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('Persist failed', e); }
    }, 150);
  },
  clear() { localStorage.removeItem(KEY); },
};
