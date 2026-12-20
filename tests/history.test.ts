import { describe, expect, it } from 'vitest';
import { initAppData } from '../src/data/app-data';
import { MemoryDatabase } from '../src/data/db';
import { deletePerformance, deleteSession, reassignPerformance } from '../src/domain/history';
import { emptySong } from '../src/domain/song';
import type { Performance, PerformanceSample, PerformanceStats, Session, Song } from '../src/domain/types';
import { bpmChartSummary, overview, pooledInTolerance, songStats, trendChartSummary } from '../src/stats/history';
import { performanceStats } from '../src/stats/performance';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 20, 12);

function stats(partial: Partial<PerformanceStats>): PerformanceStats {
  return {
    durationSec: 120,
    validRatio: 1,
    validSamples: 100,
    meanBpm: 120,
    stdBpm: 1,
    meanDeviation: 0,
    meanAbsDeviation: 1,
    inTolerance: 1,
    driftBpm: null,
    ...partial,
  };
}

let seq = 0;
function perf(partial: Partial<Performance> & { dev?: number; abs?: number }): Performance {
  seq++;
  const { dev, abs, ...rest } = partial;
  return {
    id: `p${seq}`,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    deviceId: 'd',
    sessionId: 's1',
    songId: 'a',
    songTitle: 'A',
    toleranceBpm: 2,
    startedAt: NOW - DAY + seq * 1000,
    endedAt: NOW - DAY + seq * 1000 + 120_000,
    status: 'complete',
    samples: [],
    stats: stats({ meanDeviation: dev ?? 0, meanAbsDeviation: abs ?? Math.abs(dev ?? 0) }),
    ...rest,
  };
}

describe('statistics: per brano', () => {
  it('ultime 4 esecuzioni +1,5 +2 +1 +2,5 con tolleranza 2 → tende ad accelerare', () => {
    const st = songStats([1.5, 2, 1, 2.5].map((dev) => perf({ dev })), 2);
    expect(st.meanDeviation).toBeCloseTo(1.75, 10);
    expect(st.trend).toBe('faster');
  });

  it('scarto medio sotto −T/2 → tende a rallentare; dentro ±T/2 → stabile', () => {
    expect(songStats([-2, -1.5, -1].map((dev) => perf({ dev })), 2).trend).toBe('slower');
    expect(songStats([1, -1, 0.5].map((dev) => perf({ dev })), 2).trend).toBe('stable');
  });

  it('meno di 3 esecuzioni → dati insufficienti', () => {
    expect(songStats([perf({ dev: 5 }), perf({ dev: 5 })], 2).trend).toBe('insufficient');
    expect(songStats([], 2).meanDeviation).toBeNull();
  });

  it('considera solo le ultime 10 esecuzioni complete con metriche', () => {
    const old = Array.from({ length: 5 }, () => perf({ dev: 10 }));
    const recent = Array.from({ length: 10 }, () => perf({ dev: 0 }));
    const recording = perf({ dev: 50, status: 'recording' });
    const noData = perf({ stats: stats({ meanDeviation: null, meanAbsDeviation: null }) });
    const st = songStats([...old, ...recent, recording, noData], 2);
    expect(st.count).toBe(15);
    expect(st.recent).toHaveLength(10);
    expect(st.meanDeviation).toBe(0);
    expect(st.trend).toBe('stable');
  });

  it('% in tolleranza complessiva pesata sui campioni validi', () => {
    const a = perf({ stats: stats({ inTolerance: 1, validSamples: 30 }) });
    const b = perf({ stats: stats({ inTolerance: 0.5, validSamples: 90 }) });
    expect(pooledInTolerance([a, b])).toBeCloseTo((30 + 45) / 120, 10);
    expect(pooledInTolerance([])).toBeNull();
  });
});

describe('statistics: panoramica', () => {
  const song = (id: string): Song => ({ ...emptySong(), id, title: id.toUpperCase(), createdAt: 0, updatedAt: 0, deletedAt: null, deviceId: 'd' });
  const session = (id: string, startedAt: number): Session => ({ id, kind: 'rehearsal', title: id, setlistId: null, startedAt, endedAt: startedAt + 1000, notes: '', createdAt: 0, updatedAt: 0, deletedAt: null, deviceId: 'd' });

  it('classifica: 7 brani con almeno 2 esecuzioni → i 5 con scarto assoluto più alto, decrescenti', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const perfs = ids.flatMap((id, i) => [perf({ songId: id, abs: i + 1, dev: i + 1 }), perf({ songId: id, abs: i + 1, dev: -(i + 1) })]);
    perfs.push(perf({ songId: 'h', abs: 99 })); // una sola esecuzione: esclusa
    const ov = overview([], perfs, ids.map(song), NOW);
    expect(ov.ranking.map((r) => r.songId)).toEqual(['g', 'f', 'e', 'd', 'c']);
    expect(ov.ranking[0].meanAbsDeviation).toBe(7);
    expect(ov.ranking[0].title).toBe('G');
  });

  it('sessioni e tempo suonato degli ultimi 30 giorni', () => {
    const sessions = [session('s1', NOW - DAY), session('s2', NOW - 10 * DAY), session('old', NOW - 40 * DAY)];
    const perfs = [
      perf({ stats: stats({ durationSec: 200, meanDeviation: 2, validSamples: 100 }) }),
      perf({ stats: stats({ durationSec: 100, meanDeviation: -1, validSamples: 100 }) }),
      perf({ startedAt: NOW - 40 * DAY, stats: stats({ durationSec: 999 }) }),
    ];
    const ov = overview(sessions, perfs, [], NOW);
    expect(ov.sessions).toBe(2);
    expect(ov.playedSeconds).toBe(300);
    expect(ov.meanDeviation).toBeCloseTo(0.5, 10);
  });
});

describe('statistics: grafici accessibili', () => {
  const s = (t: number, bpm: number | null, target = 120, level: PerformanceSample['level'] = 'high'): PerformanceSample => ({ t, bpm, level, target, section: 0 });

  it('riassunto del grafico di un\'esecuzione', () => {
    const samples = [s(0, 117), s(1, 120.2), s(2, 124), s(3, 120.4), s(4, 300, 120, 'low')];
    expect(bpmChartSummary(samples)).toBe('BPM da 117 a 124, media 120,4, target 120');
  });

  it('riassunto con sezioni e senza stime affidabili', () => {
    expect(bpmChartSummary([s(0, 91, 90), s(1, 119, 120)])).toBe('BPM da 91 a 119, media 105, target 90 → 120');
    expect(bpmChartSummary([s(0, null, 90, 'low')])).toBe('Nessuna stima affidabile, target 90');
  });

  it('riassunto dell\'andamento per brano', () => {
    expect(trendChartSummary([perf({ dev: -1.5 }), perf({ dev: 2 }), perf({ dev: 0.5 })])).toBe('3 esecuzioni, scarto medio da -1,5 a +2 BPM, ultima +0,5');
  });
});

describe('performance-history: modifica ed eliminazione', () => {
  async function setup() {
    const d = await initAppData(new MemoryDatabase(), undefined, undefined);
    const a = await d.songs.save({ ...emptySong(), title: 'A', bpm: 100 });
    const b = await d.songs.save({ ...emptySong(), title: 'B', bpm: 140 });
    const ses = await d.sessions.save({ kind: 'gig', title: 'Concerto', setlistId: null, startedAt: NOW, endedAt: NOW + 1, notes: '' });
    const samples: PerformanceSample[] = [100, 101, 103].map((bpm, t) => ({ t, bpm, level: 'high', target: 100, section: 0 }));
    const base = { sessionId: ses.id, songId: a.id, songTitle: 'A', toleranceBpm: 2, startedAt: NOW, endedAt: NOW + 3000, status: 'complete' as const, samples, stats: performanceStats(samples, 2) };
    const p1 = await d.performances.save(base);
    const p2 = await d.performances.save(base);
    return { d, a, b, ses, p1, p2 };
  }

  it('eliminare una sessione elimina anche le sue esecuzioni; Annulla ripristina tutto', async () => {
    const { d, ses } = await setup();
    const undo = await deleteSession(d, ses.id);
    expect(await d.sessions.list()).toHaveLength(0);
    expect(await d.performances.listByIndex('bySession', ses.id)).toHaveLength(0);
    await undo();
    expect(await d.sessions.list()).toHaveLength(1);
    expect(await d.performances.listByIndex('bySession', ses.id)).toHaveLength(2);
  });

  it('Annulla di una sessione non resuscita esecuzioni eliminate prima', async () => {
    const { d, ses, p1 } = await setup();
    await deletePerformance(d, p1.id);
    const undo = await deleteSession(d, ses.id);
    await undo();
    expect((await d.performances.listByIndex('bySession', ses.id)).map((p) => p.id)).not.toContain(p1.id);
  });

  it('riassegnazione: metriche invariate, conteggiata sotto il nuovo brano', async () => {
    const { d, a, b, p1 } = await setup();
    const moved = await reassignPerformance(d, p1.id, b.id);
    expect(moved?.songId).toBe(b.id);
    expect(moved?.songTitle).toBe('B');
    expect(moved?.stats).toEqual(p1.stats);
    expect(moved?.samples.every((s) => s.target === 100)).toBe(true);
    expect(await d.performances.listByIndex('bySong', b.id)).toHaveLength(1);
    expect(await d.performances.listByIndex('bySong', a.id)).toHaveLength(1);
  });
});
