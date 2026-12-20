import type { Draft } from '../data/repository';
import { emptySong, foldText, validateSong } from '../domain/song';
import { SESSION_KIND_LABEL, TIME_SIGNATURES, type Performance, type Session, type Song, type TimeSignature } from '../domain/types';
import { parseDecimal } from '../domain/values';
import { csvDateTime, csvNumber, parseCsv, toCsv, type Cell } from './csv';

const pct = (ratio: number | null | undefined) => (ratio == null ? null : Math.round(ratio * 1000) / 10);

/** Repertoire: one row per song; sections as "Strofa 90 | Ritornello 120". */
export function songsCsv(songs: readonly Song[]): string {
  const rows: Cell[][] = [['titolo', 'artista', 'bpm', 'metro', 'tonalita', 'tolleranza', 'sezioni', 'note']];
  for (const s of songs) {
    rows.push([s.title, s.artist, s.bpm, s.timeSignature, s.key, s.toleranceBpm, s.sections.map((x) => `${x.name} ${csvNumber(x.bpm, 1)}`).join(' | '), s.notes]);
  }
  return toCsv(rows);
}

/** Performances with their metrics (one row each). */
export function performancesCsv(perfs: readonly Performance[], sessions: readonly Session[]): string {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const rows: Cell[][] = [
    ['data', 'tipo_sessione', 'sessione', 'brano', 'target', 'tolleranza', 'durata_s', 'bpm_medio', 'dev_std', 'scarto_medio', 'scarto_medio_assoluto', 'in_tolleranza_pct', 'deriva', 'campioni_validi_pct'],
  ];
  for (const p of [...perfs].sort((a, b) => a.startedAt - b.startedAt)) {
    const s = byId.get(p.sessionId);
    const st = p.stats;
    const targets = [...new Set(p.samples.map((x) => x.target))];
    rows.push([
      csvDateTime(p.startedAt),
      s ? SESSION_KIND_LABEL[s.kind] : '',
      s?.title ?? '',
      p.songTitle,
      targets.map((t) => csvNumber(t, 1)).join(' → '),
      p.toleranceBpm,
      st ? Math.round(st.durationSec) : null,
      st?.meanBpm,
      st?.stdBpm,
      st?.meanDeviation,
      st?.meanAbsDeviation,
      pct(st?.inTolerance),
      st?.driftBpm,
      pct(st?.validRatio),
    ]);
  }
  return toCsv(rows);
}

/** One row per second of each performance. */
export function samplesCsv(perfs: readonly Performance[]): string {
  const rows: Cell[][] = [['data_esecuzione', 'brano', 'secondo', 'bpm', 'confidenza', 'target', 'sezione']];
  const LEVEL = { low: 'bassa', medium: 'media', high: 'alta' } as const;
  for (const p of [...perfs].sort((a, b) => a.startedAt - b.startedAt)) {
    const when = csvDateTime(p.startedAt);
    for (const s of p.samples) rows.push([when, p.songTitle, s.t, s.bpm, LEVEL[s.level], s.target, s.section + 1]);
  }
  return toCsv(rows);
}

export interface SongImport {
  songs: Draft<Song>[];
  /** Rows that could not be imported, with the CSV line number. */
  errors: { line: number; message: string }[];
  /** Rows skipped because a song with the same title and artist exists. */
  duplicates: { line: number; title: string }[];
}

const COLUMN_ALIASES: Record<string, string[]> = {
  title: ['titolo', 'title', 'brano'],
  bpm: ['bpm', 'tempo'],
  artist: ['artista', 'artist', 'autore'],
  timeSignature: ['metro', 'tempo_musicale', 'time_signature'],
  key: ['tonalita', 'key'],
  notes: ['note', 'notes'],
};

const songKey = (title: string, artist: string) => `${foldText(title.trim())}\u0000${foldText(artist.trim())}`;

/**
 * Reads songs from a CSV with a header containing at least "titolo" and "bpm"
 * (optional: artista, metro, tonalita, note); `;` or `,` separated.
 */
export function parseSongsCsv(text: string, existing: readonly Pick<Song, 'title' | 'artist'>[]): SongImport {
  const rows = parseCsv(text);
  const result: SongImport = { songs: [], errors: [], duplicates: [] };
  if (!rows.length) {
    result.errors.push({ line: 1, message: 'Il file è vuoto.' });
    return result;
  }
  const header = rows[0].cells.map((h) => foldText(h.trim()).replace(/\s+/g, '_'));
  const col: Partial<Record<string, number>> = {};
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    const i = header.findIndex((h) => aliases.includes(h));
    if (i >= 0) col[field] = i;
  }
  if (col.title === undefined || col.bpm === undefined) {
    result.errors.push({ line: rows[0].line, message: 'Intestazione senza le colonne obbligatorie "titolo" e "bpm".' });
    return result;
  }
  const seen = new Set(existing.map((s) => songKey(s.title, s.artist)));
  for (const { line, cells } of rows.slice(1)) {
    const get = (field: string) => (col[field] === undefined ? '' : (cells[col[field]!] ?? '').trim());
    const rawBpm = parseDecimal(get('bpm'));
    const meter = get('timeSignature');
    const song: Draft<Song> = {
      ...emptySong(),
      title: get('title'),
      artist: get('artist'),
      bpm: Number.isFinite(rawBpm) ? Math.round(rawBpm * 10) / 10 : Number.NaN,
      timeSignature: meter ? (meter as TimeSignature) : '4/4',
      key: get('key'),
      notes: get('notes'),
    };
    const errors = validateSong(song);
    const message = errors.title ?? (errors.bpm ? `BPM non valido ("${get('bpm')}")` : errors.timeSignature ? `Metro non valido ("${meter}"); valori ammessi: ${TIME_SIGNATURES.join(', ')}` : undefined);
    if (message) {
      result.errors.push({ line, message });
      continue;
    }
    const key = songKey(song.title, song.artist);
    if (seen.has(key)) {
      result.duplicates.push({ line, title: song.title });
      continue;
    }
    seen.add(key);
    result.songs.push(song);
  }
  return result;
}
