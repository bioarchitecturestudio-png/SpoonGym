import { DesignState, Quote } from "../types/design";

const DB_NAME = "spoon_generator_db";
const DB_VERSION = 1;
const STORE_DESIGNS = "designs";
const STORE_DRAFT = "active_draft";
const STORE_QUOTES = "quotes";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_DESIGNS)) {
        const store = db.createObjectStore(STORE_DESIGNS, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
        store.createIndex("category", "category", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_DRAFT)) {
        db.createObjectStore(STORE_DRAFT, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_QUOTES)) {
        db.createObjectStore(STORE_QUOTES, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDesignToDb(design: DesignState): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DESIGNS, "readwrite");
    const store = tx.objectStore(STORE_DESIGNS);
    const request = store.put({
      ...design,
      updatedAt: new Date().toISOString(),
    });

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getDesignFromDb(id: string): Promise<DesignState | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DESIGNS, "readonly");
    const store = tx.objectStore(STORE_DESIGNS);
    const request = store.get(id);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllSavedDesigns(): Promise<DesignState[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DESIGNS, "readonly");
    const store = tx.objectStore(STORE_DESIGNS);
    const request = store.getAll();

    request.onsuccess = () => {
      const results: DesignState[] = request.result || [];
      results.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      resolve(results);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function listAllDesignsFromDb(): Promise<DesignState[]> {
  return getAllSavedDesigns();
}

export async function deleteDesignFromDb(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DESIGNS, "readwrite");
    const store = tx.objectStore(STORE_DESIGNS);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function saveDraftToDb(design: DesignState): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DRAFT, "readwrite");
    const store = tx.objectStore(STORE_DRAFT);
    const request = store.put({ key: "current_draft", design });

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getDraftFromDb(): Promise<DesignState | null> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_DRAFT, "readonly");
      const store = tx.objectStore(STORE_DRAFT);
      const request = store.get("current_draft");

      request.onsuccess = () => resolve(request.result?.design || null);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return null;
  }
}

export async function saveQuoteToDb(quote: Quote): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUOTES, "readwrite");
    const store = tx.objectStore(STORE_QUOTES);
    const request = store.put(quote);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getAllQuotesFromDb(): Promise<Quote[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_QUOTES, "readonly");
      const store = tx.objectStore(STORE_QUOTES);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}
