import { signal } from '@preact/signals';
import { DEFAULT_SETTINGS, initAppData, type AppData, type AppSettings } from '../../data/app-data';
import { openDatabase, RECORD_STORES, type RecordStore } from '../../data/db';

export const dataReady = signal(false);
/** True when data cannot be persisted (IndexedDB unavailable). */
export const storageVolatile = signal(false);
/** Persistent-storage grant from the browser (null = unknown). */
export const storagePersisted = signal<boolean | null>(null);
export const settings = signal<AppSettings>({ ...DEFAULT_SETTINGS });
/** Incremented on every write to a store; views re-query when it changes. */
export const storeVersion = signal<Record<RecordStore, number>>(
  Object.fromEntries(RECORD_STORES.map((s) => [s, 0])) as Record<RecordStore, number>,
);

let appData: AppData | null = null;

export function data(): AppData {
  if (!appData) throw new Error('Data not initialised');
  return appData;
}

export async function bootData(): Promise<AppData> {
  const db = await openDatabase();
  storageVolatile.value = !db.persistent;
  appData = await initAppData(db, (store) => {
    storeVersion.value = { ...storeVersion.value, [store]: storeVersion.value[store] + 1 };
  });
  settings.value = await appData.getSettings();
  if (db.persistent && navigator.storage?.persist) {
    navigator.storage
      .persist()
      .then((granted) => (storagePersisted.value = granted))
      .catch(() => (storagePersisted.value = false));
  }
  dataReady.value = true;
  return appData;
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  settings.value = { ...settings.value, ...patch };
  await data().saveSettings(settings.value);
}
