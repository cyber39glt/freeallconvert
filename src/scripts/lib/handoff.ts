// Carries files from the homepage dropzone to a tool page. They are held in this
// browser's own storage (IndexedDB) for the moment it takes to change pages, and
// are deleted as soon as the tool reads them. Nothing is sent anywhere.

const DATABASE = 'file-handoff';
const STORE = 'pending';
const KEY = 'files';
const LIFETIME = 2 * 60 * 1000;

interface Pending {
  slug: string;
  files: File[];
  savedAt: number;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(work: (store: IDBObjectStore) => () => T): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const active = database.transaction(STORE, 'readwrite');
      const result = work(active.objectStore(STORE));
      active.oncomplete = () => resolve(result());
      active.onerror = active.onabort = () => reject(active.error);
    });
  } finally {
    database.close();
  }
}

export async function saveHandoff(slug: string, files: File[]): Promise<void> {
  await transaction((store) => {
    store.put({ slug, files, savedAt: Date.now() } satisfies Pending, KEY);
    return () => undefined;
  });
}

/** Removes anything waiting, for example if a visitor never reached the tool. */
export async function clearHandoff(): Promise<void> {
  await transaction((store) => {
    store.delete(KEY);
    return () => undefined;
  });
}

/** Returns and deletes the files waiting for this tool. Old ones are discarded. */
export async function takeHandoff(slug: string): Promise<File[]> {
  return transaction((store) => {
    let files: File[] = [];
    const request = store.get(KEY);
    request.onsuccess = () => {
      const pending = request.result as Pending | undefined;
      if (!pending) return;
      const expired = Date.now() - pending.savedAt > LIFETIME;
      if (!expired && pending.slug === slug) files = pending.files;
      if (expired || pending.slug === slug) store.delete(KEY);
    };
    return () => files;
  });
}
