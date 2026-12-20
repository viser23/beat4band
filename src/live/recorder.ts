import type { AppData } from '../data/app-data';
import type { Performance } from '../domain/types';
import { performanceStats } from '../stats/performance';
import type { ActivePerformance, LiveEvent } from './controller';

/** How often a confirmed performance is persisted while recording, ms. */
export const SAVE_INTERVAL_MS = 10_000;

interface Tracked {
  recordId: string | null;
  /** Set synchronously on confirmation; the record id arrives asynchronously. */
  persisting: boolean;
  startedAt: number;
  toleranceBpm: number;
  lastSave: number;
}

/**
 * Persists performances from controller events. A performance is written only
 * once confirmed (≥ minimum duration), then every 10 s and at the end, so a
 * crash loses at most ~10 s.
 */
export class PerformanceRecorder {
  private readonly tracked = new Map<number, Tracked>();
  /** Serialises writes so saves of the same record never interleave. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly data: AppData,
    private readonly sessionId: () => string | null,
    private readonly defaultTolerance: () => number,
    private readonly now: () => number = Date.now,
  ) {}

  handle(event: LiveEvent, engineNow: number): void {
    const perf = event.perf;
    switch (event.type) {
      case 'start':
        this.tracked.set(perf.seq, {
          recordId: null,
          persisting: false,
          startedAt: this.now() - Math.max(0, engineNow - perf.startTime) * 1000,
          toleranceBpm: perf.song.toleranceBpm ?? this.defaultTolerance(),
          lastSave: 0,
        });
        break;
      case 'confirmed':
        this.save(perf, 'recording');
        break;
      case 'sample': {
        const t = this.tracked.get(perf.seq);
        if (t?.persisting && this.now() - t.lastSave >= SAVE_INTERVAL_MS) this.save(perf, 'recording');
        break;
      }
      case 'reassigned': {
        const t = this.tracked.get(perf.seq);
        if (t) t.toleranceBpm = perf.song.toleranceBpm ?? this.defaultTolerance();
        if (t?.persisting) this.save(perf, 'recording');
        break;
      }
      case 'end':
        if (!event.discarded) this.save(perf, 'complete');
        this.tracked.delete(perf.seq);
        break;
    }
  }

  /** Resolves when all pending writes are done. */
  flush(): Promise<unknown> {
    return this.queue;
  }

  private save(perf: ActivePerformance, status: Performance['status']): void {
    const t = this.tracked.get(perf.seq);
    const sessionId = this.sessionId();
    if (!t || !sessionId) return;
    t.persisting = true;
    t.lastSave = this.now();
    const samples = perf.samples.map((s) => ({ ...s }));
    const last = samples.at(-1);
    const record = {
      sessionId,
      songId: perf.song.songId,
      songTitle: perf.song.title,
      toleranceBpm: t.toleranceBpm,
      startedAt: t.startedAt,
      endedAt: t.startedAt + (last ? (last.t + 1) * 1000 : 0),
      status,
      samples,
      stats: status === 'complete' ? performanceStats(samples, t.toleranceBpm) : null,
    };
    this.queue = this.queue.then(async () => {
      const saved = await this.data.performances.save(t.recordId ? { ...record, id: t.recordId } : record);
      t.recordId = saved.id;
    });
  }
}

/** Closes performances left in "recording" by a crash or a closed tab. */
export async function recoverPerformances(data: AppData): Promise<number> {
  const open = (await data.performances.list()).filter((p) => p.status === 'recording');
  for (const p of open) {
    const last = p.samples.at(-1);
    await data.performances.save({
      ...p,
      status: 'complete',
      endedAt: p.startedAt + (last ? (last.t + 1) * 1000 : 0),
      stats: performanceStats(p.samples, p.toleranceBpm),
    });
  }
  return open.length;
}
