import { describe, expect, it } from 'vitest';
import type { PerformanceSample } from '../src/domain/types';
import { performanceStats } from '../src/stats/performance';

const s = (t: number, bpm: number | null, target = 100, level: PerformanceSample['level'] = 'high'): PerformanceSample => ({ t, bpm, level, target, section: 0 });

describe('statistics: metriche di esecuzione', () => {
  it('target 100, tolleranza 2, campioni 99, 101, 103, 105', () => {
    const st = performanceStats([s(0, 99), s(1, 101), s(2, 103), s(3, 105)], 2);
    expect(st.meanBpm).toBe(102);
    expect(st.meanDeviation).toBe(2);
    expect(st.meanAbsDeviation).toBe(2.5);
    expect(st.inTolerance).toBe(0.5);
    expect(st.durationSec).toBe(4);
    expect(st.stdBpm).toBeCloseTo(Math.sqrt(5), 10);
  });

  it('i campioni a confidenza bassa sono esclusi ma contano nella % di validi', () => {
    const st = performanceStats([s(0, 100), s(1, 150, 100, 'low'), s(2, null, 100, 'low'), s(3, 100)], 2);
    expect(st.meanBpm).toBe(100);
    expect(st.validSamples).toBe(2);
    expect(st.validRatio).toBe(0.5);
  });

  it('scarto rispetto al target di ciascun campione (sezioni)', () => {
    const st = performanceStats([s(0, 92, 90), s(1, 92, 90), s(2, 118, 120), s(3, 118, 120)], 2);
    expect(st.meanDeviation).toBe(0);
    expect(st.meanAbsDeviation).toBe(2);
  });

  it('deriva: 3 minuti, media 118 nei primi 30 s e 124 negli ultimi 30 s → +6', () => {
    const samples = Array.from({ length: 180 }, (_, t) => s(t, t < 30 ? 118 : t >= 150 ? 124 : 121, 120));
    expect(performanceStats(samples, 2).driftBpm).toBeCloseTo(6, 10);
  });

  it('sezioni suonate a tempo: deriva e deviazione standard nulle', () => {
    const samples = Array.from({ length: 180 }, (_, t) => (t < 90 ? s(t, 110, 110) : s(t, 124, 124)));
    const st = performanceStats(samples, 2);
    expect(st.driftBpm).toBe(0);
    expect(st.stdBpm).toBe(0);
    expect(st.meanBpm).toBe(117);
  });

  it('niente deriva sotto i 60 s validi', () => {
    const samples = Array.from({ length: 50 }, (_, t) => s(t, 120));
    expect(performanceStats(samples, 2).driftBpm).toBeNull();
  });

  it('esecuzione senza campioni validi', () => {
    const st = performanceStats([s(0, null, 100, 'low')], 2);
    expect(st.meanBpm).toBeNull();
    expect(st.inTolerance).toBeNull();
    expect(st.validRatio).toBe(0);
  });
});
