/** Signed-contract files are real binaries: they live in IndexedDB (localStorage is too small); the record in `contractAttachments` keeps only metadata + the blob key. */
const DB = 'strategy-os-files'; const STORE = 'blobs';
const open = (): Promise<IDBDatabase> => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => { const d = await open(); return new Promise((res, rej) => { const q = f(d.transaction(STORE, mode).objectStore(STORE)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
export const putBlob = (key: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, key));
export const getBlob = (key: string) => tx<Blob | undefined>('readonly', (s) => s.get(key) as IDBRequest<Blob | undefined>);
export const delBlob = (key: string) => tx('readwrite', (s) => s.delete(key));
