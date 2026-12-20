import { openDB, type IDBPDatabase } from 'idb';

export const DB_NAME = 'beat4band';
export const DB_VERSION = 1;

export type RecordStore = 'songs' | 'setlists' | 'sessions' | 'performances';
export type StoreName = RecordStore | 'meta';
export const RECORD_STORES: readonly RecordStore[] = ['songs', 'setlists', 'sessions', 'performances'];

/** Secondary indexes: store → index name → indexed property. */
export const INDEXES: Partial<Record<StoreName, Record<string, string>>> = {
  performances: { bySession: 'sessionId', bySong: 'songId' },
};

export interface WriteBatch {
  store: StoreName;
  values: { id: string }[];
}

/** Minimal storage API implemented by IndexedDB and by an in-memory store. */
export interface Database {
  readonly persistent: boolean;
  getAll<T>(store: StoreName): Promise<T[]>;
  get<T>(store: StoreName, id: string): Promise<T | undefined>;
  getAllByIndex<T>(store: StoreName, index: string, key: string): Promise<T[]>;
  put<T extends { id: string }>(store: StoreName, value: T): Promise<void>;
  /** Writes all batches atomically (single transaction where supported). */
  putAll(batches: WriteBatch[]): Promise<void>;
  /** Physical delete: only for device-local data (meta), never for synced records. */
  hardDelete(store: StoreName, id: string): Promise<void>;
}

const clone = <T>(v: T): T => structuredClone(v);

export class MemoryDatabase implements Database {
  readonly persistent = false;
  private readonly stores = new Map<StoreName, Map<string, unknown>>();

  private store(name: StoreName): Map<string, unknown> {
    let s = this.stores.get(name);
    if (!s) this.stores.set(name, (s = new Map()));
    return s;
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    return [...this.store(store).values()].map((v) => clone(v) as T);
  }

  async get<T>(store: StoreName, id: string): Promise<T | undefined> {
    const v = this.store(store).get(id);
    return v === undefined ? undefined : (clone(v) as T);
  }

  async getAllByIndex<T>(store: StoreName, index: string, key: string): Promise<T[]> {
    const prop = INDEXES[store]?.[index];
    if (!prop) throw new Error(`Unknown index ${store}.${index}`);
    return (await this.getAll<Record<string, unknown>>(store)).filter((v) => v[prop] === key) as T[];
  }

  async put<T extends { id: string }>(store: StoreName, value: T): Promise<void> {
    this.store(store).set(value.id, clone(value));
  }

  async putAll(batches: WriteBatch[]): Promise<void> {
    for (const b of batches) for (const v of b.values) this.store(b.store).set(v.id, clone(v));
  }

  async hardDelete(store: StoreName, id: string): Promise<void> {
    this.store(store).delete(id);
  }
}

export class IndexedDatabase implements Database {
  readonly persistent = true;
  private constructor(private readonly db: IDBPDatabase) {}

  static async open(name = DB_NAME): Promise<IndexedDatabase> {
    const db = await openDB(name, DB_VERSION, {
      upgrade(database, oldVersion) {
        // Cumulative migrations: each block brings the schema from version N to N+1.
        if (oldVersion < 1) {
          for (const store of [...RECORD_STORES, 'meta'] as StoreName[]) {
            const os = database.createObjectStore(store, { keyPath: 'id' });
            for (const [index, prop] of Object.entries(INDEXES[store] ?? {})) os.createIndex(index, prop);
          }
        }
      },
      blocked() {
        // Another tab holds an older version open; it will reload on versionchange.
      },
    });
    db.addEventListener('versionchange', () => db.close());
    return new IndexedDatabase(db);
  }

  getAll<T>(store: StoreName): Promise<T[]> {
    return this.db.getAll(store) as Promise<T[]>;
  }

  get<T>(store: StoreName, id: string): Promise<T | undefined> {
    return this.db.get(store, id) as Promise<T | undefined>;
  }

  getAllByIndex<T>(store: StoreName, index: string, key: string): Promise<T[]> {
    return this.db.getAllFromIndex(store, index, key) as Promise<T[]>;
  }

  async put<T extends { id: string }>(store: StoreName, value: T): Promise<void> {
    await this.db.put(store, value);
  }

  async putAll(batches: WriteBatch[]): Promise<void> {
    const names = [...new Set(batches.map((b) => b.store))];
    if (!names.length) return;
    const tx = this.db.transaction(names, 'readwrite');
    for (const b of batches) {
      const os = tx.objectStore(b.store);
      for (const v of b.values) void os.put(v);
    }
    await tx.done;
  }

  async hardDelete(store: StoreName, id: string): Promise<void> {
    await this.db.delete(store, id);
  }
}

/** Opens IndexedDB, falling back to memory (with `persistent: false`) if unavailable. */
export async function openDatabase(): Promise<Database> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('IndexedDB unavailable');
    return await IndexedDatabase.open();
  } catch {
    return new MemoryDatabase();
  }
}
