import { describe, expect, it } from 'vitest';
import { BpmEngine, type TempoEstimate } from '../src/engine';
import { clickTrack, drumPattern, withNoise } from './support/signals';

const SR = 48_000;
/** 60 → 198.7 BPM in non-round steps, to avoid testing only "nice" tempos. */
const TEMPOS = Array.from({ length: 20 }, (_, i) => +(60 + i * 7.3).toFixed(1));

function lastEstimate(signal: Float32Array, targetBpm: number | null): TempoEstimate | undefined {
  const engine = new BpmEngine({ sampleRate: SR, targetBpm });
  let last: TempoEstimate | undefined;
  for (let i = 0; i < signal.length; i += 2048) {
    for (const e of engine.process(signal.subarray(i, i + 2048))) if (e.bpm !== null) last = e;
  }
  return last;
}

describe('robustezza su tutto l\'intervallo 60–200 BPM', () => {
  it.each(TEMPOS)('click a %d BPM senza target', (tempo) => {
    expect(Math.abs(lastEstimate(clickTrack(tempo, 12, SR), null)!.bpm! - tempo)).toBeLessThanOrEqual(1);
  });

  it.each(TEMPOS)('batteria a %d BPM con target vicino (+1,5)', (tempo) => {
    expect(Math.abs(lastEstimate(drumPattern(tempo, 12, SR), tempo + 1.5)!.bpm! - tempo)).toBeLessThanOrEqual(1);
  });

  it.each(TEMPOS)('batteria a %d BPM, rumore SNR 0 dB, target vicino (−1,5)', (tempo) => {
    const e = lastEstimate(withNoise(drumPattern(tempo, 12, SR), 0), tempo - 1.5)!;
    expect(Math.abs(e.bpm! - tempo)).toBeLessThanOrEqual(1);
    // The estimate is right and stable, so it must not be discarded as unreliable.
    expect(e.level).not.toBe('low');
  });
});
