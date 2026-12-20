import { describe, expect, it } from 'vitest';
import { BpmEngine, type EngineConfig, type TempoEstimate } from '../src/engine';
import { clickTrack, drumPattern, tempoChangeClick, whiteNoise, withNoise } from './support/signals';

const SR = 48_000;
const CHUNK = 2048;

function run(signal: Float32Array, config: Partial<EngineConfig> = {}, sampleRate = SR): TempoEstimate[] {
  const engine = new BpmEngine({ sampleRate, ...config });
  const out: TempoEstimate[] = [];
  for (let i = 0; i < signal.length; i += CHUNK) out.push(...engine.process(signal.subarray(i, i + CHUNK)));
  return out;
}

function lastBpm(estimates: TempoEstimate[]): number {
  const withBpm = estimates.filter((e) => e.bpm !== null);
  expect(withBpm.length).toBeGreaterThan(0);
  return withBpm[withBpm.length - 1].bpm!;
}

describe('tempo-detection: intervallo supportato', () => {
  it('click a 90 BPM → 89–91', () => {
    const bpm = lastBpm(run(clickTrack(90, 12, SR)));
    expect(bpm).toBeGreaterThanOrEqual(89);
    expect(bpm).toBeLessThanOrEqual(91);
  });

  it.each([45, 240])('stime confinate a 60–200 anche per un click a %d BPM', (tempo) => {
    for (const e of run(clickTrack(tempo, 12, SR))) {
      if (e.bpm !== null) {
        expect(e.bpm).toBeGreaterThanOrEqual(60);
        expect(e.bpm).toBeLessThanOrEqual(200);
      }
    }
  });
});

describe('tempo-detection: target fuori dall\'intervallo predefinito', () => {
  it.each([
    [220, 220],
    [240, 230],
    [50, 52],
  ])('click a %d BPM con target %d → errore ≤ 1,5 BPM', (tempo, target) => {
    expect(Math.abs(lastBpm(run(clickTrack(tempo, 12, SR), { targetBpm: target })) - tempo)).toBeLessThanOrEqual(1.5);
  });

  it('nessuna stima fissata sul bordo: click a 214 con target 220 non dà 200', () => {
    for (const e of run(clickTrack(214, 12, SR), { targetBpm: 220 })) {
      if (e.bpm !== null) expect(e.bpm).toBeGreaterThan(205);
    }
  });
});

describe('tempo-detection: precisione su segnali controllati', () => {
  it.each([60, 120, 128.5, 160, 190])('click a %d BPM, errore ≤ 1 BPM', (tempo) => {
    expect(Math.abs(lastBpm(run(clickTrack(tempo, 12, SR))) - tempo)).toBeLessThanOrEqual(1);
  });

  it.each([100, 140])('pattern di batteria a %d BPM, errore ≤ 1 BPM', (tempo) => {
    expect(Math.abs(lastBpm(run(drumPattern(tempo, 12, SR))) - tempo)).toBeLessThanOrEqual(1);
  });

  it('click a 120 BPM con rumore bianco a SNR 10 dB, errore ≤ 1 BPM', () => {
    expect(Math.abs(lastBpm(run(withNoise(clickTrack(120, 12, SR), 10))) - 120)).toBeLessThanOrEqual(1);
  });

  it('funziona anche a 44,1 kHz', () => {
    const sr = 44_100;
    expect(Math.abs(lastBpm(run(clickTrack(120, 12, sr), {}, sr)) - 120)).toBeLessThanOrEqual(1);
  });
});

describe('tempo-detection: aggiornamento continuo', () => {
  it('prima stima entro 6 s, tra 119 e 121', () => {
    const first = run(clickTrack(120, 8, SR)).find((e) => e.bpm !== null);
    expect(first).toBeDefined();
    expect(first!.time).toBeLessThanOrEqual(6);
    expect(first!.bpm).toBeGreaterThanOrEqual(119);
    expect(first!.bpm).toBeLessThanOrEqual(121);
  });

  it('aggiorna almeno ogni 0,5 s', () => {
    const estimates = run(clickTrack(120, 8, SR));
    for (let i = 1; i < estimates.length; i++) {
      expect(estimates[i].time - estimates[i - 1].time).toBeLessThanOrEqual(0.5 + 1e-3);
    }
  });

  it('segue un cambio da 100 a 120 BPM entro 10 s', () => {
    const estimates = run(tempoChangeClick(100, 120, 10, 22, SR));
    const at20 = estimates.filter((e) => e.time <= 20 && e.bpm !== null).at(-1);
    expect(at20).toBeDefined();
    expect(Math.abs(at20!.bpm! - 120)).toBeLessThanOrEqual(1);
  });
});

describe('tempo-detection: confidenza preliminare', () => {
  it('click stabile: confidenza ≥ 0,6 (alta) dopo 8 s', () => {
    const late = run(clickTrack(120, 12, SR)).filter((e) => e.time >= 8);
    expect(late.length).toBeGreaterThan(0);
    for (const e of late) {
      expect(e.confidence).toBeGreaterThanOrEqual(0.6);
      expect(e.level).toBe('high');
    }
  });

  it('solo rumore: confidenza < 0,35 (bassa)', () => {
    const estimates = run(whiteNoise(10, SR, 0.1));
    for (const e of estimates) {
      expect(e.confidence).toBeLessThan(0.35);
      expect(e.level).toBe('low');
    }
  });

  it('la confidenza resta tra 0 e 1', () => {
    for (const e of run(drumPattern(120, 10, SR))) {
      expect(e.confidence).toBeGreaterThanOrEqual(0);
      expect(e.confidence).toBeLessThanOrEqual(1);
    }
  });
});

describe('tempo-detection: silenzio', () => {
  it.each([
    ['silenzio digitale', new Float32Array(6 * SR)],
    ['rumore a −70 dBFS', whiteNoise(6, SR, 10 ** (-70 / 20))],
  ])('%s → "segnale debole" senza BPM', (_name, signal) => {
    const estimates = run(signal as Float32Array);
    expect(estimates.length).toBeGreaterThan(0);
    for (const e of estimates) {
      expect(e.status).toBe('weak-signal');
      expect(e.bpm).toBeNull();
    }
  });
});

describe('tempo-detection: correzione di ottava con target', () => {
  it('batteria a 140 BPM con target 138 → 139–141', () => {
    const bpm = lastBpm(run(drumPattern(140, 12, SR), { targetBpm: 138 }));
    expect(bpm).toBeGreaterThanOrEqual(139);
    expect(bpm).toBeLessThanOrEqual(141);
  });

  it('il target non trascina la stima: click a 125 con target 120 → 124–126', () => {
    const bpm = lastBpm(run(clickTrack(125, 12, SR), { targetBpm: 120 }));
    expect(bpm).toBeGreaterThanOrEqual(124);
    expect(bpm).toBeLessThanOrEqual(126);
  });

  it('batteria a 75 BPM con target 76 → non raddoppia', () => {
    const bpm = lastBpm(run(drumPattern(75, 12, SR), { targetBpm: 76 }));
    expect(Math.abs(bpm - 75)).toBeLessThanOrEqual(1);
  });
});
