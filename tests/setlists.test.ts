import { describe, expect, it } from 'vitest';
import { MemoryDatabase } from '../src/data/db';
import { initAppData } from '../src/data/app-data';
import { emptySong, moveItem } from '../src/domain/song';
import { addSongs, duplicateSetlist, emptySetlist, resolveItems, validateSetlistName } from '../src/domain/setlist';

async function setup() {
  const data = await initAppData(new MemoryDatabase(), undefined, undefined);
  const [a, b, c] = await Promise.all(
    [['A', 120], ['B', 96], ['C', 142]].map(([title, bpm]) => data.songs.save({ ...emptySong(), title: title as string, bpm: bpm as number })),
  );
  return { data, a, b, c };
}

describe('setlists', () => {
  it('nuova scaletta con A, B, C in ordine', async () => {
    const { data, a, b, c } = await setup();
    const s = await data.setlists.save({ ...emptySetlist(), name: 'Prova giovedì', items: addSongs([], [a.id, b.id, c.id]) });
    const songs = await data.songs.list();
    expect(resolveItems(s.items, songs).map((r) => r.song?.title)).toEqual(['A', 'B', 'C']);
  });

  it('nome obbligatorio', () => {
    expect(validateSetlistName('  ')).toBeDefined();
    expect(validateSetlistName('Concerto')).toBeUndefined();
  });

  it('lo stesso brano può comparire due volte con voci distinte', async () => {
    const { a } = await setup();
    const items = addSongs([], [a.id, a.id]);
    expect(items[0].id).not.toBe(items[1].id);
  });

  it('spostamento: C su due volte → C, A, B, persistente', async () => {
    const { data, a, b, c } = await setup();
    let s = await data.setlists.save({ ...emptySetlist(), name: 'X', items: addSongs([], [a.id, b.id, c.id]) });
    let items = moveItem(s.items, 2, -1);
    items = moveItem(items, 1, -1);
    s = await data.setlists.save({ ...s, items });
    const reloaded = await data.setlists.get(s.id);
    expect(resolveItems(reloaded!.items, await data.songs.list()).map((r) => r.song?.title)).toEqual(['C', 'A', 'B']);
  });

  it('duplicazione con "(copia)" e stesse voci', async () => {
    const { data, a, b } = await setup();
    const s = await data.setlists.save({ ...emptySetlist(), name: 'Concerto estate', items: addSongs([], [a.id, b.id]) });
    const copy = await data.setlists.save(duplicateSetlist(s));
    expect(copy.name).toBe('Concerto estate (copia)');
    expect(copy.id).not.toBe(s.id);
    expect(copy.items.map((i) => i.songId)).toEqual([a.id, b.id]);
  });

  it('brano eliminato → voce non disponibile', async () => {
    const { data, a, b, c } = await setup();
    const s = await data.setlists.save({ ...emptySetlist(), name: 'X', items: addSongs([], [a.id, b.id, c.id]) });
    await data.songs.remove(b.id);
    const resolved = resolveItems(s.items, await data.songs.list(true));
    expect(resolved.map((r) => r.song?.title ?? null)).toEqual(['A', null, 'C']);
  });

  it('eliminare una scaletta non elimina i brani', async () => {
    const { data, a } = await setup();
    const s = await data.setlists.save({ ...emptySetlist(), name: 'X', items: addSongs([], [a.id]) });
    await data.setlists.remove(s.id);
    expect(await data.setlists.list()).toHaveLength(0);
    expect(await data.songs.list()).toHaveLength(3);
  });
});
