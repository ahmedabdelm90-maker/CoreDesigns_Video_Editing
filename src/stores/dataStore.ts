import { create } from 'zustand';
import { COLLECTIONS, type CollectionName, type Rec } from '@/types';
import { repository, type DB } from '@/repositories';
import { buildSeed, SEED_VERSION } from '@/mocks/seed';
import { now, uid } from '@/lib/utils';
import { gate, onContentEdited } from '@/features/portal/approval';
import { treeOffers, applyTreeLinks, treeExtraCampaign } from '@/mocks/offers';

const emptyDB = (): DB => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as DB;

/**
 * Safe, additive migration. Existing user data is never deleted or overwritten:
 *  v3 → v4: adds the offer collections (empty) and the demonstration furniture portfolio for the demo client c_tree only if it has none.
 *  Legacy business-profile text (products / pricing / revenueStreams) is kept untouched and surfaced in the Legacy Review UI.
 */
const PAIR_KEYS = ['name', 'offer', 'hypothesis', 'nextAction', 'observed', 'learning', 'title', 'hook', 'mainMessage', 'cta', 'expected', 'actual'];
const isPair = (v: unknown): v is [string, string] => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'string');
/** Repairs demo text that an earlier seed stored as [en, ar] arrays (rendered blank). Touches only demo clients' known text keys. */
function repairDemoText(db: DB) {
  for (const col of ['campaigns', 'tests', 'learnings', 'concepts', 'plans'] as CollectionName[]) {
    db[col] = db[col].map((r) => {
      if (!['c_core', 'c_smart', 'c_tree'].includes(r.clientId ?? '')) return r;
      let out: Rec | null = null;
      for (const k of PAIR_KEYS) if (isPair(r[k])) { out ??= { ...r }; out[k] = { en: r[k][0], ar: r[k][1] }; }
      if (Array.isArray(r.objectives) && r.objectives.some(isPair)) { out ??= { ...r }; out.objectives = r.objectives.map((x: unknown) => (isPair(x) ? { en: x[0], ar: x[1] } : x)); }
      if (typeof r.testId === 'string' && r.testId.startsWith(`${r.clientId}_`) && col === 'tests') { out ??= { ...r }; out.testId = r.testId.slice((r.clientId as string).length + 1); }
      return out ?? r;
    });
  }
}

export function migrate(stored: DB & { __v?: number }): DB {
  const db = { ...emptyDB(), ...stored } as DB & { __v?: number };
  if ((stored.__v ?? 0) < 4) {
    repairDemoText(db);
    if (db.clients.some((c) => c.id === 'c_tree') && !db.offers.some((o) => o.clientId === 'c_tree')) {
      const t = treeOffers();
      db.offerCategories = [...db.offerCategories, ...t.offerCategories]; db.offers = [...db.offers, ...t.offers]; db.revenueStreams = [...db.revenueStreams, ...t.revenueStreams];
      if (!db.campaigns.some((c) => c.id === 'c_tree_ca_custom')) db.campaigns = [...db.campaigns, treeExtraCampaign()];
      applyTreeLinks(db as unknown as Record<string, Rec[]>);
      db.businessProfiles = db.businessProfiles.map((bp) => (bp.clientId === 'c_tree' && !bp.offerModel ? { ...bp, offerModel: 'both' } : bp));
    }
  }
  return db;
}

function init(): DB {
  const stored = repository.load() as (DB & { __v?: number }) | null;
  if (stored && stored.__v === SEED_VERSION) return { ...emptyDB(), ...stored };
  if (stored && (stored.__v ?? 0) >= 3 && Array.isArray(stored.clients)) { const m = migrate(stored); (m as any).__v = SEED_VERSION; repository.save(m); return m; }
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
  /** Deletes an offer without silently losing history: linked records keep a snapshot in `deletedOffers`. */
  removeOffer: (id: string) => void;
  /** Replaces the whole database (used by the import commit / rollback, which compute a full new state). */
  applyDb: (db: DB) => void;
  reset: () => void;
}

import { stripPlatformBrandKeys } from '@/lib/brand';
const persist = (db: DB) => { (db as any).__v = SEED_VERSION; repository.save(db); };

export const useData = create<DataState>((set, get) => ({
  db: init(),
  applyDb: (db) => { set({ db }); persist(db); },
  create: (col, data) => {
    const rec = { ...stripPlatformBrandKeys(data), id: data.id ?? uid(col.slice(0, 2)), createdAt: now(), updatedAt: now() } as Rec;
    const db = { ...get().db, [col]: [...get().db[col], rec] } as DB;
    set({ db }); persist(db); return rec;
  },
  update: (col, id, rawPatch) => {
    const patch = stripPlatformBrandKeys(rawPatch) as Partial<Rec>; // platform identity can never be overridden through workspace data
    const cur = get().db[col].find((r) => r.id === id);
    // Approval gate enforced at the data layer (not only in the UI): no approved/scheduled/published without the required, current approval.
    if (col === 'content' && cur && patch.stage && patch.stage !== cur.stage && !gate(get().db, { ...cur, ...patch }, patch.stage).ok) return;
    let db = { ...get().db, [col]: get().db[col].map((r) => (r.id === id ? { ...r, ...patch, updatedAt: now() } : r)) } as DB;
    if (col === 'content') db = onContentEdited(db, id); // an edit after submission supersedes open requests; approvals stay bound to their version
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
  removeOffer: (id) => {
    const cur = get().db; const offer = cur.offers.find((o) => o.id === id); if (!offer) return;
    const snap = { id: offer.id, name: offer.name };
    const next: DB = { ...cur, offers: cur.offers.filter((o) => o.id !== id).map((o) => (o.includedOfferIds?.includes(id) ? { ...o, includedOfferIds: o.includedOfferIds.filter((x: string) => x !== id) } : o)) };
    for (const col of COLLECTIONS) {
      if (col === 'offers') continue;
      if (!cur[col].some((r) => r.offerIds?.includes(id))) continue;
      next[col] = cur[col].map((r) => (r.offerIds?.includes(id) ? { ...r, offerIds: r.offerIds.filter((x: string) => x !== id), ...(col === 'revenueStreams' ? {} : { deletedOffers: [...(r.deletedOffers ?? []), snap] }), updatedAt: now() } : r));
    }
    set({ db: next }); persist(next);
  },
  reset: () => {
    repository.clear();
    const seed = { ...emptyDB(), ...buildSeed() } as DB;
    persist(seed); set({ db: seed });
  },
}));
