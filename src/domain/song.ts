import { newId } from '../data/record';
import type { Draft } from '../data/repository';
import { TIME_SIGNATURES, TOLERANCE_OPTIONS, type Section, type Song, type TimeSignature } from './types';
import { BPM_MAX, BPM_MIN } from './values';

export const SECTION_NAME_SUGGESTIONS = ['Intro', 'Strofa', 'Pre-ritornello', 'Ritornello', 'Bridge', 'Solo', 'Finale'] as const;
export const TITLE_MAX = 120;

export function emptySong(): Draft<Song> {
  return { title: '', artist: '', bpm: 120, timeSignature: '4/4', key: '', toleranceBpm: null, sections: [], notes: '' };
}

export function newSection(name = 'Strofa', bpm = 120): Section {
  return { id: newId(), name, bpm };
}

/** Field → error message. Section errors use keys like "sections.1.bpm". */
export type SongErrors = Partial<Record<string, string>>;

function bpmError(bpm: unknown): string | undefined {
  if (typeof bpm !== 'number' || !Number.isFinite(bpm)) return 'Inserisci un numero';
  if (bpm < BPM_MIN || bpm > BPM_MAX) return `Il BPM deve essere tra ${BPM_MIN} e ${BPM_MAX}`;
  if (Math.round(bpm * 10) / 10 !== bpm) return 'Al massimo un decimale';
  return undefined;
}

export function validateSong(song: Draft<Song>): SongErrors {
  const errors: SongErrors = {};
  const title = song.title.trim();
  if (!title) errors.title = 'Il titolo è obbligatorio';
  else if (title.length > TITLE_MAX) errors.title = `Massimo ${TITLE_MAX} caratteri`;
  const bpm = bpmError(song.bpm);
  if (bpm) errors.bpm = bpm;
  if (!(TIME_SIGNATURES as readonly string[]).includes(song.timeSignature)) errors.timeSignature = 'Metro non valido';
  if (song.toleranceBpm !== null && !(TOLERANCE_OPTIONS as readonly number[]).includes(song.toleranceBpm)) {
    errors.toleranceBpm = 'Tolleranza non valida';
  }
  song.sections.forEach((s, i) => {
    if (!s.name.trim()) errors[`sections.${i}.name`] = 'Nome obbligatorio';
    const e = bpmError(s.bpm);
    if (e) errors[`sections.${i}.bpm`] = e;
  });
  return errors;
}

/** Trims text fields; keeps the data otherwise unchanged. */
export function cleanSong<T extends Draft<Song>>(song: T): T {
  return {
    ...song,
    title: song.title.trim(),
    artist: song.artist.trim(),
    key: song.key.trim(),
    notes: song.notes.trim(),
    timeSignature: song.timeSignature as TimeSignature,
    sections: song.sections.map((s) => ({ ...s, name: s.name.trim() })),
  };
}

/** Lower-case, accent-free text for searching. */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export function searchSongs<T extends Pick<Song, 'title' | 'artist'>>(songs: T[], query: string): T[] {
  const q = foldText(query.trim());
  if (!q) return songs;
  return songs.filter((s) => foldText(`${s.title} ${s.artist}`).includes(q));
}

export type SongSort = 'title' | 'bpm';

const collator = new Intl.Collator('it', { sensitivity: 'base', numeric: true });

export function sortSongs<T extends Pick<Song, 'title' | 'bpm'>>(songs: T[], by: SongSort): T[] {
  return [...songs].sort((a, b) => (by === 'bpm' ? a.bpm - b.bpm || collator.compare(a.title, b.title) : collator.compare(a.title, b.title)));
}

/** Moves the item at `index` by `delta` positions (clamped). Returns a new array. */
export function moveItem<T>(items: readonly T[], index: number, delta: number): T[] {
  const to = Math.max(0, Math.min(items.length - 1, index + delta));
  if (to === index) return [...items];
  const out = [...items];
  const [item] = out.splice(index, 1);
  out.splice(to, 0, item);
  return out;
}
