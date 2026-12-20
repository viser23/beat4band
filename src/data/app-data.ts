import type { Performance, Session, Setlist, Song } from '../domain/types';
import type { Database, RecordStore, WriteBatch } from './db';
import { newId } from './record';
import { Repository, type ChangeListener } from './repository';

/** Device-local preferences (never synchronised). */
export interface AppSettings {
  /** Target used in free listening mode. */
  freeTargetBpm: number;
  /** Default tolerance when a song has none. */
  toleranceBpm: number;
  /** Seconds without reliable pulse that end a performance. */
  songGapSeconds: number;
  /** Advance to the next setlist song when a performance ends. */
  autoAdvance: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  freeTargetBpm: 120,
  toleranceBpm: 2,
  songGapSeconds: 6,
  autoAdvance: true,
};

/** localStorage key used by the prototype (v0.1). */
export const LEGACY_SETTINGS_KEY = 'beat4band.settings.v1';

interface MetaValue<T> {
  id: string;
  value: T;
}

export interface AppData {
  db: Database;
  deviceId: string;
  songs: Repository<Song>;
  setlists: Repository<Setlist>;
  sessions: Repository<Session>;
  performances: Repository<Performance>;
  /** Writes batches atomically (e.g. a planned backup import) and notifies the stores. */
  applyBatches(batches: WriteBatch[]): Promise<void>;
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
  /** Device-local key/value (not synchronised). */
  getLocal<T>(key: string): Promise<T | undefined>;
  setLocal<T>(key: string, value: T | undefined): Promise<void>;
}

async function getMeta<T>(db: Database, id: string): Promise<T | undefined> {
  return (await db.get<MetaValue<T>>('meta', id))?.value;
}

async function setMeta<T>(db: Database, id: string, value: T): Promise<void> {
  await db.put<MetaValue<T>>('meta', { id, value });
}

/** Reads prototype settings from localStorage, if any (one-time migration). */
function readLegacySettings(storage: Pick<Storage, 'getItem'> | undefined): Partial<AppSettings> {
  try {
    const raw = storage?.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) return {};
    const p = JSON.parse(raw) as { targetBpm?: unknown; toleranceBpm?: unknown };
    const out: Partial<AppSettings> = {};
    if (typeof p.targetBpm === 'number' && p.targetBpm >= 30 && p.targetBpm <= 300) out.freeTargetBpm = p.targetBpm;
    if (typeof p.toleranceBpm === 'number' && [1, 2, 3, 5].includes(p.toleranceBpm)) out.toleranceBpm = p.toleranceBpm;
    return out;
  } catch {
    return {};
  }
}

export async function initAppData(
  db: Database,
  onChange: ChangeListener = () => {},
  legacyStorage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage,
): Promise<AppData> {
  let deviceId = await getMeta<string>(db, 'deviceId');
  if (!deviceId) {
    deviceId = newId();
    await setMeta(db, 'deviceId', deviceId);
  }
  if ((await getMeta<AppSettings>(db, 'settings')) === undefined) {
    await setMeta(db, 'settings', { ...DEFAULT_SETTINGS, ...readLegacySettings(legacyStorage) });
  }
  const id = deviceId;
  const repo = <T extends Song | Setlist | Session | Performance>(store: RecordStore) =>
    new Repository<T>(db, store, () => id, onChange);
  return {
    db,
    deviceId,
    songs: repo<Song>('songs'),
    setlists: repo<Setlist>('setlists'),
    sessions: repo<Session>('sessions'),
    performances: repo<Performance>('performances'),
    async applyBatches(batches) {
      const used = batches.filter((b) => b.values.length);
      if (!used.length) return;
      await db.putAll(used);
      for (const b of used) onChange(b.store as RecordStore);
    },
    async getSettings() {
      return { ...DEFAULT_SETTINGS, ...(await getMeta<AppSettings>(db, 'settings')) };
    },
    async saveSettings(settings) {
      await setMeta(db, 'settings', settings);
    },
    getLocal: (key) => getMeta(db, `local:${key}`),
    async setLocal(key, value) {
      if (value === undefined) await db.hardDelete('meta', `local:${key}`);
      else await setMeta(db, `local:${key}`, value);
    },
  };
}
