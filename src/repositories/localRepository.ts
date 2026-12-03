import type { DB, Repository } from './types';

const KEY = 'strategy-os:db:v1';
let timer: ReturnType<typeof setTimeout> | null = null;
let pending: DB | null = null;
let lastOk = true;
const write = (db: DB) => { try { localStorage.setItem(KEY, JSON.stringify(db)); lastOk = true; } catch (e) { lastOk = false; console.warn('Persist failed', e); try { window.dispatchEvent(new CustomEvent('strategy-os:storage-error')); } catch { /* non-browser */ } } };
/** A change made just before the tab closes or reloads must not be lost to the debounce. */
const flush = () => { if (timer) { clearTimeout(timer); timer = null; } if (pending) { const d = pending; pending = null; write(d); } };
if (typeof window !== 'undefined') { window.addEventListener('pagehide', flush); window.addEventListener('beforeunload', flush); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); }); }

/** Writes any pending change right now. Returns false when the browser refused it (storage full). */
export const persistNow = (): boolean => { flush(); return lastOk; };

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
    pending = db;
    timer = setTimeout(() => { timer = null; flush(); }, 150);
  },
  clear() { localStorage.removeItem(KEY); },
};
