import { create } from 'zustand';
import { COLLECTIONS, type CollectionName, type Rec } from '@/types';
import { repository, type DB } from '@/repositories';
import { buildSeed, SEED_VERSION } from '@/mocks/seed';
import { now, uid } from '@/lib/utils';

const emptyDB = (): DB => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB;

function init(): DB {
  const stored = repository.load() as (DB & { __v?: number }) | null;
  if (stored && (stored as any).__v === SEED_VERSION) {
    const db = { ...emptyDB(), ...stored };
    return db;
  }
  const seed = { ...emptyDB(), ...buildSeed() } as DB & { __v?: number };
  (seed as any).__v = SEED_VERSION;
  repository.save(seed);
  return seed;
}

interface DataState {
  db: DB;
  create: (col: CollectionName, data: Partial<Rec>) => Rec;
  update: (col: CollectionName, id: string, patch: Partial<Rec>) => void;
  remove: (col: CollectionName, id: string) => void;
  removeMany: (col: CollectionName, pred: (r: Rec) => boolean) => void;
  duplicate: (col: CollectionName, id: string, overrides?: Partial<Rec>) => Rec | undefined;
  reset: () => void;
}

const persist = (db: DB) => { (db as any).__v = SEED_VERSION; repository.save(db); };

export const useData = create<DataState>((set, get) => ({
  db: init(),
  create: (col, data) => {
    const rec = { ...data, id: data.id ?? uid(col.slice(0, 2)), createdAt: now(), updatedAt: now() } as Rec;
    const db = { ...get().db, [col]: [...get().db[col], rec] } as DB;
    set({ db }); persist(db); return rec;
  },
  update: (col, id, patch) => {
    const db = { ...get().db, [col]: get().db[col].map((r) => (r.id === id ? { ...r, ...patch, updatedAt: now() } : r)) } as DB;
    set({ db }); persist(db);
  },
  remove: (col, id) => {
    const db = { ...get().db, [col]: get().db[col].filter((r) => r.id !== id) } as DB;
    set({ db }); persist(db);
  },
  removeMany: (col, pred) => {
    const db = { ...get().db, [col]: get().db[col].filter((r) => !pred(r)) } as DB;
    set({ db }); persist(db);
  },
  duplicate: (col, id, overrides) => {
    const src = get().db[col].find((r) => r.id === id);
    if (!src) return undefined;
    const copy = { ...JSON.parse(JSON.stringify(src)), ...overrides, id: uid(col.slice(0, 2)), createdAt: now(), updatedAt: now() } as Rec;
    const db = { ...get().db, [col]: [...get().db[col], copy] } as DB;
    set({ db }); persist(db); return copy;
  },
  reset: () => {
    repository.clear();
    const seed = { ...emptyDB(), ...buildSeed() } as DB;
    persist(seed); set({ db: seed });
  },
}));
