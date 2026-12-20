import { newId } from '../data/record';
import type { Draft } from '../data/repository';
import type { Setlist, SetlistItem, Song } from './types';

export const SETLIST_NAME_MAX = 120;

export function emptySetlist(): Draft<Setlist> {
  return { name: '', date: null, venue: '', notes: '', items: [] };
}

export function validateSetlistName(name: string): string | undefined {
  const n = name.trim();
  if (!n) return 'Il nome è obbligatorio';
  if (n.length > SETLIST_NAME_MAX) return `Massimo ${SETLIST_NAME_MAX} caratteri`;
  return undefined;
}

export function addSongs(items: readonly SetlistItem[], songIds: readonly string[]): SetlistItem[] {
  return [...items, ...songIds.map((songId) => ({ id: newId(), songId }))];
}

/** Copy with "(copia)" suffix, new item ids, same order; no id (will be created). */
export function duplicateSetlist(s: Setlist): Draft<Setlist> {
  return {
    name: `${s.name} (copia)`,
    date: s.date,
    venue: s.venue,
    notes: s.notes,
    items: s.items.map((i) => ({ id: newId(), songId: i.songId })),
  };
}

export interface ResolvedItem {
  item: SetlistItem;
  /** Null when the song was deleted or is unknown. */
  song: Song | null;
}

export function resolveItems(items: readonly SetlistItem[], songs: readonly Song[]): ResolvedItem[] {
  const byId = new Map(songs.map((s) => [s.id, s]));
  return items.map((item) => {
    const song = byId.get(item.songId);
    return { item, song: song && song.deletedAt === null ? song : null };
  });
}
