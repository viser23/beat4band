import { useEffect, useState } from 'preact/hooks';
import type { AppData } from '../data/app-data';
import type { RecordStore } from '../data/db';
import { data, storeVersion } from './services/data';

/**
 * Runs an async query against the app data and re-runs it whenever one of
 * the given stores changes (or `deps` change). Returns undefined while loading.
 */
export function useQuery<T>(query: (d: AppData) => Promise<T>, stores: RecordStore[], deps: unknown[] = []): T | undefined {
  const versions = stores.map((s) => storeVersion.value[s]).join(',');
  const [result, setResult] = useState<T | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void query(data()).then((value) => {
      if (!cancelled) setResult(() => value);
    });
    return () => {
      cancelled = true;
    };
  }, [versions, ...deps]);
  return result;
}
