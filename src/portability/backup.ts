import type { AppData } from '../data/app-data';
import type { RecordStore, WriteBatch } from '../data/db';
import { isBaseRecord } from '../data/record';
import type { MergeReport } from '../data/repository';
import type { Performance, Session, Setlist, Song } from '../domain/types';

export const BACKUP_FORMAT = 'beat4band-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: number;
  deviceId: string;
  songs: Song[];
  setlists: Setlist[];
  sessions: Session[];
  performances: Performance[];
}

export class BackupError extends Error {}

const STORES: RecordStore[] = ['songs', 'setlists', 'sessions', 'performances'];
const LABEL: Record<RecordStore, string> = { songs: 'brani', setlists: 'scalette', sessions: 'sessioni', performances: 'esecuzioni' };

/** Full export, deleted records (tombstones) included so deletions propagate. */
export async function createBackup(d: AppData, now = Date.now()): Promise<Backup> {
  const [songs, setlists, sessions, performances] = await Promise.all([d.songs.list(true), d.setlists.list(true), d.sessions.list(true), d.performances.list(true)]);
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now, deviceId: d.deviceId, songs, setlists, sessions, performances };
}

export function backupFileName(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `beat4band-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

type Check = (v: unknown) => boolean;
const str: Check = (v) => typeof v === 'string';
const num: Check = (v) => typeof v === 'number' && Number.isFinite(v);
const numOrNull: Check = (v) => v === null || num(v);
const strOrNull: Check = (v) => v === null || str(v);
const arr =
  (item: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(item);
const obj =
  (shape: Record<string, Check>): Check =>
  (v) =>
    !!v && typeof v === 'object' && Object.entries(shape).every(([k, c]) => c((v as Record<string, unknown>)[k]));

const SHAPES: Record<RecordStore, Check> = {
  songs: obj({ title: str, artist: str, bpm: num, timeSignature: str, key: str, toleranceBpm: numOrNull, notes: str, sections: arr(obj({ id: str, name: str, bpm: num })) }),
  setlists: obj({ name: str, date: strOrNull, venue: str, notes: str, items: arr(obj({ id: str, songId: str })) }),
  sessions: obj({ kind: (v) => v === 'rehearsal' || v === 'gig' || v === 'practice', title: str, setlistId: strOrNull, startedAt: num, endedAt: numOrNull, notes: str }),
  performances: obj({
    sessionId: str,
    songId: strOrNull,
    songTitle: str,
    toleranceBpm: num,
    startedAt: num,
    endedAt: num,
    status: (v) => v === 'recording' || v === 'complete',
    samples: arr(obj({ t: num, bpm: numOrNull, level: (v) => v === 'low' || v === 'medium' || v === 'high', target: num, section: num })),
    stats: (v) => v === null || obj({ durationSec: num, validRatio: num, validSamples: num })(v),
  }),
};

/**
 * Parses and validates a whole backup file. Throws BackupError with an
 * Italian message on any problem; nothing is written before this succeeds.
 */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('Il file non è un JSON valido.');
  }
  const b = raw as Record<string, unknown>;
  if (!b || typeof b !== 'object' || b.format !== BACKUP_FORMAT) throw new BackupError('Il file non è un backup di beat4band.');
  if (b.version !== BACKUP_VERSION) {
    throw new BackupError(typeof b.version === 'number' && b.version > BACKUP_VERSION ? 'Il backup è stato creato da una versione più recente dell\'app: aggiornala e riprova.' : 'Versione del backup non supportata.');
  }
  for (const store of STORES) {
    const list = b[store];
    if (!Array.isArray(list)) throw new BackupError(`Il backup non contiene l'elenco delle ${LABEL[store]}.`);
    const ids = new Set<string>();
    list.forEach((r: unknown, i) => {
      if (!isBaseRecord(r) || !SHAPES[store](r)) throw new BackupError(`Record non valido in ${LABEL[store]} (n. ${i + 1}).`);
      if (ids.has(r.id)) throw new BackupError(`Identificatore duplicato in ${LABEL[store]} (n. ${i + 1}).`);
      ids.add(r.id);
    });
  }
  return b as unknown as Backup;
}

export type ImportReport = Record<RecordStore, MergeReport>;

/** Merges a validated backup (last-writer-wins) in one atomic write. */
export async function importBackup(d: AppData, backup: Backup): Promise<ImportReport> {
  const plans = {
    songs: await d.songs.planMerge(backup.songs),
    setlists: await d.setlists.planMerge(backup.setlists),
    sessions: await d.sessions.planMerge(backup.sessions),
    performances: await d.performances.planMerge(backup.performances),
  };
  const batches: WriteBatch[] = STORES.map((s) => plans[s].batch);
  await d.applyBatches(batches);
  return { songs: plans.songs.report, setlists: plans.setlists.report, sessions: plans.sessions.report, performances: plans.performances.report };
}

const FEMININE: Record<RecordStore, boolean> = { songs: false, setlists: true, sessions: true, performances: true };

/** "Brani: 1 aggiunto, 1 aggiornato, 10 invariati. Scalette: …" (stores with no records omitted). */
export function describeImport(report: ImportReport): string {
  const parts = STORES.filter((s) => report[s].added + report[s].updated + report[s].unchanged > 0).map((s) => {
    const r = report[s];
    const end = (count: number) => (FEMININE[s] ? (count === 1 ? 'a' : 'e') : count === 1 ? 'o' : 'i');
    const label = LABEL[s][0].toUpperCase() + LABEL[s].slice(1);
    return `${label}: ${r.added} aggiunt${end(r.added)}, ${r.updated} aggiornat${end(r.updated)}, ${r.unchanged} invariat${end(r.unchanged)}.`;
  });
  return parts.length ? parts.join(' ') : 'Il backup non contiene dati.';
}
