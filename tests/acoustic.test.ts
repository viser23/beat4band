import { describe, expect, it } from 'vitest';
import { BpmEngine, type TempoEstimate } from '../src/engine';
import { drumPattern, guitar, HUMAN_NONE, HUMAN_TYPICAL, whiteNoise, type GuitarStyle } from './support/signals';

const SR = 48_000;

function run(signal: Float32Array, targetBpm: number | null): TempoEstimate[] {
  const engine = new BpmEngine({ sampleRate: SR, targetBpm });
  const out: TempoEstimate[] = [];
  for (let i = 0; i < signal.length; i += 2048) out.push(...engine.process(signal.subarray(i, i + 2048)));
  return out;
}

/** Estimates after the first 8 s, when the window is full. */
const settled = (estimates: TempoEstimate[]) => estimates.filter((e) => e.time > 8 && e.bpm !== null);

describe('chitarra sola (strumenti non percussivi)', () => {
  const cases: [GuitarStyle, number][] = [
    ['strum8', 80],
    ['strum8', 110],
    ['strum16', 80],
    ['strum16', 110],
    ['arpeggio', 80],
    ['arpeggio', 110],
  ];

  it.each(cases)('%s a %d BPM, esecuzione umana, target vicino: stima entro ±1,5 e non grigia', (style, bpm) => {
    const late = settled(run(guitar(bpm, 16, SR, style, HUMAN_TYPICAL), bpm + 1));
    expect(late.length).toBeGreaterThan(10);
    const accurate = late.filter((e) => Math.abs(e.bpm! - bpm) <= 1.5).length;
    const usable = late.filter((e) => e.level !== 'low').length;
    expect(accurate / late.length).toBeGreaterThanOrEqual(0.9);
    expect(usable / late.length).toBeGreaterThanOrEqual(0.75);
  });
});

describe('pulsazione rada (accordi su 1 e 3)', () => {
  it.each([80, 110])('accordi lasciati suonare a %d BPM con target vicino → tempo del battito', (bpm) => {
    const late = settled(run(guitar(bpm, 16, SR, 'sparse', HUMAN_NONE), bpm - 1));
    expect(late.length).toBeGreaterThan(10);
    expect(Math.abs(late.at(-1)!.bpm! - bpm)).toBeLessThanOrEqual(2);
  });

  it('accordi radi con esecuzione umana a 90 BPM → entro ±2 nella maggior parte delle stime', () => {
    const late = settled(run(guitar(90, 16, SR, 'sparse', { ...HUMAN_TYPICAL, skip: 0 }), 92));
    const accurate = late.filter((e) => Math.abs(e.bpm! - 90) <= 2).length;
    expect(accurate / late.length).toBeGreaterThanOrEqual(0.75);
  });

  it('valzer a 120 BPM con un accordo per battuta (ogni 3 battiti) e target 119', () => {
    // 'sparse' strikes every 2 beats of its grid: at 80 BPM that is every 1.5 s = 3 beats at 120.
    const late = settled(run(guitar(80, 16, SR, 'sparse', HUMAN_NONE), 119));
    expect(Math.abs(late.at(-1)!.bpm! - 120)).toBeLessThanOrEqual(2);
  });

  it.each([
    [140, 96],
    [140, 120],
    [100, 140],
    [126, 96],
  ])('batteria a %d BPM con target %d (brano diverso): stima del tempo reale', (bpm, target) => {
    const late = settled(run(drumPattern(bpm, 14, SR), target));
    expect(Math.abs(late.at(-1)!.bpm! - bpm)).toBeLessThanOrEqual(1.5);
  });

  it('il target non inventa il tempo: band a 67 BPM con target 90 non viene letta 90', () => {
    const late = settled(run(guitar(67, 16, SR, 'strum8', HUMAN_TYPICAL), 90));
    expect(Math.abs(late.at(-1)!.bpm! - 67)).toBeLessThanOrEqual(1.5);
  });
});

describe('nessun falso positivo dopo la ricalibrazione', () => {
  it('rumore bianco con target: confidenza sempre bassa', () => {
    for (const e of run(whiteNoise(12, SR, 0.1), 100)) expect(e.level).toBe('low');
  });
});
