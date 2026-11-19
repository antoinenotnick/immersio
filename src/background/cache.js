// Small persistent key/value cache (IndexedDB) for translations and grammar tips,
// so revisiting a page or re-selecting a sentence doesn't cost another API call.

const DB_NAME = 'immersion';
const STORE = 'cache';
const MAX_ENTRIES = 50_000;

let dbPromise;

function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

const settle = (req) =>
  new Promise((resolve) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(undefined);
  });

/** Look up several keys at once. Missing keys come back as undefined. */
export async function getMany(keys) {
  try {
    const store = (await openDb()).transaction(STORE).objectStore(STORE);
    return await Promise.all(keys.map((key) => settle(store.get(key))));
  } catch {
    return keys.map(() => undefined); // a broken cache must never break translation
  }
}

/** Store [key, value] pairs. Fire-and-forget. */
export async function putMany(entries) {
  try {
    const store = (await openDb()).transaction(STORE, 'readwrite').objectStore(STORE);
    for (const [key, value] of entries) store.put(value, key);
  } catch {
    /* ignore */
  }
}

export async function clear() {
  const store = (await openDb()).transaction(STORE, 'readwrite').objectStore(STORE);
  await settle(store.clear());
}

/** Keep the cache bounded: once it grows past MAX_ENTRIES, start fresh. */
export async function trim() {
  try {
    const store = (await openDb()).transaction(STORE).objectStore(STORE);
    if ((await settle(store.count())) > MAX_ENTRIES) await clear();
  } catch {
    /* ignore */
  }
}
