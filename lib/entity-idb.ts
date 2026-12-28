/**
 * Browser IndexedDB for entity file blobs and CMS bodies.
 * Never call this during SSR — every helper checks for indexedDB first.
 */

const DB_NAME = "macrum_entity_workspace"
const DB_VERSION = 1

export const FILES_STORE = "files"
export const CMS_STORE = "cms"

export function canUseIndexedDb(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined"
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!canUseIndexedDb()) {
      reject(new Error("IndexedDB is not available."))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(FILES_STORE)) {
        const files = db.createObjectStore(FILES_STORE, { keyPath: "id" })
        files.createIndex("userId", "userId", { unique: false })
        files.createIndex("scope", ["userId", "entityType", "entityId"], { unique: false })
      }
      if (!db.objectStoreNames.contains(CMS_STORE)) {
        const cms = db.createObjectStore(CMS_STORE, { keyPath: "id" })
        cms.createIndex("userId", "userId", { unique: false })
        cms.createIndex("scope", ["userId", "entityType", "entityId"], { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("Could not open IndexedDB."))
  })
}

function run<T>(store: string, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode)
        const request = work(tx.objectStore(store))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."))
        tx.oncomplete = () => db.close()
        tx.onerror = () => {
          db.close()
          reject(tx.error ?? new Error("IndexedDB transaction failed."))
        }
      }),
  )
}

export function idbGetAll<T>(store: string): Promise<T[]> {
  return run(store, "readonly", (objectStore) => objectStore.getAll() as IDBRequest<T[]>)
}

export function idbGet<T>(store: string, id: string): Promise<T | undefined> {
  return run(store, "readonly", (objectStore) => objectStore.get(id) as IDBRequest<T | undefined>)
}

export function idbPut<T>(store: string, value: T): Promise<void> {
  return run(store, "readwrite", (objectStore) => objectStore.put(value) as IDBRequest<IDBValidKey>).then(() => undefined)
}

export function idbDelete(store: string, id: string): Promise<void> {
  return run(store, "readwrite", (objectStore) => objectStore.delete(id)).then(() => undefined)
}
