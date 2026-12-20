import { describe, expect, it } from 'vitest';
import { initAppData } from '../src/data/app-data';
import { MemoryDatabase } from '../src/data/db';
import type { ConfidenceLevel, TempoEstimate } from '../src/engine';
import { DEFAULT_LIVE_OPTIONS, LiveController, type LiveEvent } from '../src/live/controller';
import { PerformanceRecorder, recoverPerformances } from '../src/live/recorder';

const est = (time: number, bpm: number | null, level: ConfidenceLevel = 'high'): TempoEstimate => ({
  time, status: 'tracking', bpm, rawBpm: bpm, confidence: 0.9, level, salience: 0.5, stability: 1, rmsDb: -20,
});

async function setup() {
  const data = await initAppData(new MemoryDatabase(), undefined, undefined);
  let clock = 1_000_000;
  let engineTime = 0;
  const recorder = new PerformanceRecorder(data, () => 'session-1', () => 2, () => clock);
  const ctrl = new LiveController('song', [{ songId: 's1', title: 'A', bpm: 120, sections: [], toleranceBpm: null }], DEFAULT_LIVE_OPTIONS, (e: LiveEvent) =>
    recorder.handle(e, engineTime),
  );
  const feed = (seconds: number, bpm: number | null, level: ConfidenceLevel = 'high') => {
    for (let i = 0; i < seconds * 2; i++) {
      engineTime += 0.5;
      clock += 500;
      ctrl.handle(est(engineTime, bpm, level));
    }
  };
  return { data, recorder, ctrl, feed };
}

describe('live-performance: registrazione', () => {
  it('niente salvataggi prima dei 15 s; poi salvataggio progressivo', async () => {
    const { data, recorder, feed } = await setup();
    feed(10, 120);
    await recorder.flush();
    expect(await data.performances.list()).toHaveLength(0);
    feed(30, 120);
    await recorder.flush();
    const [p] = await data.performances.list();
    expect(p.status).toBe('recording');
    expect(p.samples.length).toBeGreaterThanOrEqual(25);
  });

  it('chiusura imprevista dopo 95 s: al riavvio almeno 85 s recuperati', async () => {
    const { data, recorder, feed } = await setup();
    feed(95, 120);
    await recorder.flush();
    // the tab is closed here: no 'end' event
    expect(await recoverPerformances(data)).toBe(1);
    const [p] = await data.performances.list();
    expect(p.status).toBe('complete');
    expect(p.samples.length).toBeGreaterThanOrEqual(85);
    expect(p.stats?.meanBpm).toBe(120);
  });

  it('fine regolare: esecuzione completa con statistiche', async () => {
    const { data, recorder, feed } = await setup();
    feed(60, 121);
    feed(8, 97, 'low');
    await recorder.flush();
    const [p] = await data.performances.list();
    expect(p).toMatchObject({ status: 'complete', sessionId: 'session-1', songId: 's1', songTitle: 'A', toleranceBpm: 2 });
    expect(p.stats?.meanDeviation).toBe(1);
    expect(p.endedAt - p.startedAt).toBeGreaterThanOrEqual(58_000);
  });

  it('falso inizio: nessun record', async () => {
    const { data, recorder, feed } = await setup();
    feed(8, 120);
    feed(10, null, 'low');
    await recorder.flush();
    expect(await data.performances.list(true)).toHaveLength(0);
  });
});
