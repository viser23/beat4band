import type { AppData } from '../data/app-data';
import type { Performance, Session } from './types';

export type HistoryData = Pick<AppData, 'sessions' | 'performances' | 'songs'>;

/**
 * Deletes a session and its performances (logical delete).
 * Returns an undo function that restores exactly what was deleted.
 */
export async function deleteSession(d: HistoryData, sessionId: string): Promise<() => Promise<void>> {
  const perfs = await d.performances.listByIndex('bySession', sessionId);
  for (const p of perfs) await d.performances.remove(p.id);
  await d.sessions.remove(sessionId);
  return async () => {
    await d.sessions.restore(sessionId);
    for (const p of perfs) await d.performances.restore(p.id);
  };
}

/** Deletes one performance; returns its undo. */
export async function deletePerformance(d: HistoryData, perfId: string): Promise<() => Promise<void>> {
  await d.performances.remove(perfId);
  return async () => {
    await d.performances.restore(perfId);
  };
}

/**
 * Assigns a performance to another song (or to free listening with null).
 * Samples and their targets are kept as recorded, so the metrics do not change;
 * per-song statistics count it under the new song.
 */
export async function reassignPerformance(d: HistoryData, perfId: string, songId: string | null, freeTitle = 'Ascolto libero'): Promise<Performance | undefined> {
  const perf = await d.performances.get(perfId);
  if (!perf) return undefined;
  let songTitle = freeTitle;
  if (songId) {
    const song = await d.songs.get(songId);
    if (!song) return undefined;
    songTitle = song.title;
  }
  return d.performances.save({ ...perf, songId, songTitle });
}

/** Display title of a session. */
export function sessionTitle(session: Session, setlistName: string | undefined, kindLabel: string): string {
  return session.title.trim() || setlistName || kindLabel;
}
