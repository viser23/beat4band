import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { initAppData, LEGACY_SETTINGS_KEY } from '../src/data/app-data';
import { IndexedDatabase, MemoryDatabase, type Database } from '../src/data/db';
import { isNewer, nextTimestamp, type BaseRecord } from '../src/data/record';
import type { Song } from '../src/domain/types';

const song = (title: string): Omit<Song, keyof BaseRecord> => ({
  title,
  artist: '',
  bpm: 120,
  timeSignature: '4/4',
  key: '',
  toleranceBpm: null,
  sections: [],
  notes: '',
});

let dbCounter = 0;
const factories: [string, () => Promise<Database>][] = [
  ['memoria', async () => new MemoryDatabase()],
  ['IndexedDB', () => IndexedDatabase.open(`test-${++dbCounter}`)],
];

describe.each(factories)('local-data (%s)', (_name, makeDb) => {
  it('salva e rilegge un brano con i metadati', async () => {
    const data = await initAppData(await makeDb(), undefined, undefined);
    const saved = await data.songs.save(song('Alba'));
    expect(saved.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(saved.deviceId).toBe(data.deviceId);
    expect(saved.deletedAt).toBeNull();
    expect(await data.songs.get(saved.id)).toEqual(saved);
  });

  it('i dati sopravvivono alla riapertura con lo stesso deviceId', async () => {
    const db = await makeDb();
    const first = await initAppData(db, undefined, undefined);
    await first.songs.save(song('Alba'));
    const second = await initAppData(db, undefined, undefined);
    expect(second.deviceId).toBe(first.deviceId);
    expect((await second.songs.list()).map((s) => s.title)).toEqual(['Alba']);
  });

  it('eliminazione logica e ripristino', async () => {
    const data = await initAppData(await makeDb(), undefined, undefined);
    const s = await data.songs.save(song('Alba'));
    const removed = await data.songs.remove(s.id);
    expect(removed!.deletedAt).not.toBeNull();
    expect(removed!.updatedAt).toBeGreaterThan(s.updatedAt);
    expect(await data.songs.list()).toHaveLength(0);
    expect(await data.songs.list(true)).toHaveLength(1);
    await data.songs.restore(s.id);
    expect(await data.songs.list()).toHaveLength(1);
  });

  it('updatedAt cresce strettamente anche con salvataggi ravvicinati', async () => {
    const data = await initAppData(await makeDb(), undefined, undefined);
    const a = await data.songs.save(song('A'));
    const b = await data.songs.save({ ...a, title: 'B' });
    const c = await data.songs.save({ ...b, title: 'C' });
    expect(b.updatedAt).toBeGreaterThan(a.updatedAt);
    expect(c.updatedAt).toBeGreaterThan(b.updatedAt);
    expect(c.createdAt).toBe(a.createdAt);
  });

  it('merge last-writer-wins con rapporto', async () => {
    const data = await initAppData(await makeDb(), undefined, undefined);
    const local = await data.songs.save(song('Locale'));
    const stale = { ...local, title: 'Vecchio', updatedAt: local.updatedAt - 10 };
    const fresh = { ...local, id: 'other', title: 'Nuovo' };
    const report = await data.songs.merge([stale, fresh]);
    expect(report).toEqual({ added: 1, updated: 0, unchanged: 1 });
    expect((await data.songs.get(local.id))!.title).toBe('Locale');
    const newer = { ...local, title: 'Remoto', updatedAt: local.updatedAt + 1000 };
    expect(await data.songs.merge([newer])).toEqual({ added: 0, updated: 1, unchanged: 0 });
    expect((await data.songs.get(local.id))!.title).toBe('Remoto');
  });

  it('indice delle esecuzioni per sessione', async () => {
    const data = await initAppData(await makeDb(), undefined, undefined);
    const base = { songId: null, songTitle: 'x', toleranceBpm: 2, startedAt: 0, endedAt: 1, status: 'complete' as const, samples: [], stats: null };
    await data.performances.save({ ...base, sessionId: 's1' });
    await data.performances.save({ ...base, sessionId: 's1' });
    await data.performances.save({ ...base, sessionId: 's2' });
    expect(await data.performances.listByIndex('bySession', 's1')).toHaveLength(2);
  });
});

describe('local-data: regole', () => {
  const r = (updatedAt: number, deviceId: string): BaseRecord => ({ id: 'x', createdAt: 0, updatedAt, deletedAt: null, deviceId });

  it('a parità di updatedAt vince il deviceId maggiore', () => {
    expect(isNewer(r(5, 'b'), r(5, 'a'))).toBe(true);
    expect(isNewer(r(5, 'a'), r(5, 'b'))).toBe(false);
    expect(isNewer(r(6, 'a'), r(5, 'z'))).toBe(true);
  });

  it('nextTimestamp non torna mai indietro', () => {
    expect(nextTimestamp(1000, 900)).toBe(1001);
    expect(nextTimestamp(1000, 2000)).toBe(2000);
    expect(nextTimestamp(undefined, 5)).toBe(5);
  });

  it('migra le impostazioni del prototipo (target 96, tolleranza 3)', async () => {
    const legacy = { getItem: (k: string) => (k === LEGACY_SETTINGS_KEY ? JSON.stringify({ targetBpm: 96, toleranceBpm: 3 }) : null) };
    const data = await initAppData(new MemoryDatabase(), undefined, legacy);
    expect(await data.getSettings()).toMatchObject({ freeTargetBpm: 96, toleranceBpm: 3 });
  });
});
