import { describe, expect, it } from 'vitest';
import { emptySong, moveItem, newSection, searchSongs, sortSongs, validateSong } from '../src/domain/song';
import { TapTempo } from '../src/domain/tap-tempo';

describe('repertoire: validazione', () => {
  it('brano valido: "Alba" a 96 BPM, metro predefinito 4/4', () => {
    const s = { ...emptySong(), title: 'Alba', bpm: 96 };
    expect(validateSong(s)).toEqual({});
    expect(s.timeSignature).toBe('4/4');
  });

  it('BPM fuori intervallo', () => {
    expect(validateSong({ ...emptySong(), title: 'X', bpm: 400 }).bpm).toBeDefined();
    expect(validateSong({ ...emptySong(), title: 'X', bpm: Number.NaN }).bpm).toBeDefined();
    expect(validateSong({ ...emptySong(), title: 'X', bpm: 120.55 }).bpm).toBeDefined();
  });

  it('titolo mancante o troppo lungo', () => {
    expect(validateSong({ ...emptySong(), title: '   ' }).title).toBeDefined();
    expect(validateSong({ ...emptySong(), title: 'x'.repeat(121) }).title).toBeDefined();
  });

  it('errori sulle sezioni', () => {
    const s = { ...emptySong(), title: 'X', sections: [newSection('Intro', 90), newSection('', 500)] };
    const e = validateSong(s);
    expect(e['sections.0.bpm']).toBeUndefined();
    expect(e['sections.1.name']).toBeDefined();
    expect(e['sections.1.bpm']).toBeDefined();
  });
});

describe('repertoire: sezioni e ordinamento', () => {
  it('riordino: Finale sopra Strofa', () => {
    const names = ['Intro', 'Strofa', 'Finale'];
    expect(moveItem(names, 2, -1)).toEqual(['Intro', 'Finale', 'Strofa']);
    expect(moveItem(names, 0, -1)).toEqual(names);
  });

  it('ricerca senza accenti e maiuscole, anche per artista', () => {
    const songs = [
      { title: 'Perché no', artist: 'Gruppo', bpm: 100 },
      { title: 'Alba', artist: 'Città Vuota', bpm: 90 },
    ];
    expect(searchSongs(songs, 'perche').map((s) => s.title)).toEqual(['Perché no']);
    expect(searchSongs(songs, 'CITTA').map((s) => s.title)).toEqual(['Alba']);
    expect(searchSongs(songs, '')).toHaveLength(2);
  });

  it('ordine per titolo e per BPM', () => {
    const songs = [
      { title: 'b', bpm: 140 },
      { title: 'A', bpm: 90 },
      { title: 'c', bpm: 60 },
    ];
    expect(sortSongs(songs, 'title').map((s) => s.title)).toEqual(['A', 'b', 'c']);
    expect(sortSongs(songs, 'bpm').map((s) => s.bpm)).toEqual([60, 90, 140]);
  });
});

describe('repertoire: tap tempo', () => {
  it('8 tocchi ogni 500 ms → 120 BPM', () => {
    const t = new TapTempo();
    let bpm: number | null = null;
    for (let i = 0; i < 8; i++) bpm = t.tap(1000 + i * 500);
    expect(bpm).toBe(120);
  });

  it('servono almeno 4 tocchi', () => {
    const t = new TapTempo();
    expect(t.tap(0)).toBeNull();
    expect(t.tap(500)).toBeNull();
    expect(t.tap(1000)).toBeNull();
    expect(t.tap(1500)).toBe(120);
  });

  it('una pausa di 3 s riavvia la misura', () => {
    const t = new TapTempo();
    for (let i = 0; i < 5; i++) t.tap(i * 500);
    t.tap(2000 + 3000);
    expect(t.count).toBe(1);
    expect(t.bpm()).toBeNull();
  });

  it('robusto a un tocco mancato (mediana)', () => {
    const t = new TapTempo();
    const times = [0, 500, 1000, 1500, 2500, 3000, 3500, 4000];
    let bpm: number | null = null;
    for (const x of times) bpm = t.tap(x);
    expect(bpm).toBe(120);
  });
});
