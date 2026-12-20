import { computeConfidence } from './confidence';
import { OnsetDetector } from './onset';
import { estimateTempo } from './tempo';
import { DEFAULT_ENGINE_CONFIG, type EngineConfig, type TempoEstimate } from './types';

/**
 * Streaming tempo estimator. Feed mono samples with `process()`; it returns
 * the estimates produced during that call (one every `updateIntervalSeconds`).
 * Pure TypeScript: no DOM or Web Audio dependency.
 */
export class BpmEngine {
  readonly config: EngineConfig;
  private readonly onset: OnsetDetector;
  private readonly maxEnvelope: number;
  private readonly minEnvelope: number;
  private readonly updateHops: number;
  private readonly levelHops: number;
  private envelope: number[] = [];
  private energies: number[] = [];
  private recentRaw: number[] = [];
  private hopsSinceUpdate = 0;
  private hopCount = 0;
  private lastEstimate: TempoEstimate | null = null;

  constructor(config: Partial<EngineConfig> & { sampleRate: number }) {
    this.config = { ...DEFAULT_ENGINE_CONFIG, ...config };
    const c = this.config;
    if (!(c.minBpm > 0 && c.maxBpm > c.minBpm)) throw new Error('Invalid BPM range');
    this.onset = new OnsetDetector(c.sampleRate, c.frameSize, c.hopSize);
    const rate = this.onset.envelopeRate;
    this.maxEnvelope = Math.round(c.windowSeconds * rate);
    this.minEnvelope = Math.round(c.minWindowSeconds * rate);
    this.updateHops = Math.max(1, Math.floor(c.updateIntervalSeconds * rate));
    this.levelHops = Math.max(1, Math.round(rate));
  }

  get envelopeRate(): number {
    return this.onset.envelopeRate;
  }

  get latest(): TempoEstimate | null {
    return this.lastEstimate;
  }

  setTargetBpm(bpm: number | null): void {
    this.config.targetBpm = bpm && Number.isFinite(bpm) && bpm > 0 ? bpm : null;
  }

  reset(): void {
    this.onset.reset();
    this.envelope = [];
    this.energies = [];
    this.recentRaw = [];
    this.hopsSinceUpdate = 0;
    this.hopCount = 0;
    this.lastEstimate = null;
  }

  process(samples: ArrayLike<number>): TempoEstimate[] {
    const flux: number[] = [];
    const energy: number[] = [];
    this.onset.push(samples, flux, energy);
    const out: TempoEstimate[] = [];
    for (let i = 0; i < flux.length; i++) {
      this.envelope.push(flux[i]);
      this.energies.push(energy[i]);
      this.hopCount++;
      this.hopsSinceUpdate++;
      if (this.hopsSinceUpdate >= this.updateHops) {
        this.hopsSinceUpdate = 0;
        this.trim();
        out.push(this.estimate());
      }
    }
    this.trim();
    if (out.length) this.lastEstimate = out[out.length - 1];
    return out;
  }

  private trim(): void {
    if (this.envelope.length > this.maxEnvelope) this.envelope.splice(0, this.envelope.length - this.maxEnvelope);
    if (this.energies.length > this.levelHops) this.energies.splice(0, this.energies.length - this.levelHops);
  }

  private estimate(): TempoEstimate {
    const c = this.config;
    // Time at the end of the last emitted hop, including the priming frame.
    const time = (this.hopCount * c.hopSize + c.frameSize) / c.sampleRate;
    let meanSquare = 0;
    for (const e of this.energies) meanSquare += e;
    meanSquare /= Math.max(1, this.energies.length);
    const rmsDb = 10 * Math.log10(meanSquare + 1e-20);
    const empty = { rawBpm: null, bpm: null, confidence: 0, level: 'low' as const, salience: 0, stability: 0 };

    if (rmsDb < c.silenceThresholdDb) {
      this.recentRaw = [];
      return { time, status: 'weak-signal', rmsDb, ...empty };
    }
    if (this.envelope.length < this.minEnvelope) {
      return { time, status: 'warming-up', rmsDb, ...empty };
    }

    const result = estimateTempo(this.envelope, this.onset.envelopeRate, {
      minBpm: c.minBpm,
      maxBpm: c.maxBpm,
      targetBpm: c.targetBpm,
    });
    if (!result) return { time, status: 'tracking', rmsDb, ...empty };

    this.recentRaw.push(result.bpm);
    if (this.recentRaw.length > c.smoothingCount) this.recentRaw.shift();
    const bpm = median(this.recentRaw);
    const { confidence, stability, level } = computeConfidence(result.salience, this.recentRaw, bpm);
    return {
      time,
      status: 'tracking',
      bpm,
      rawBpm: result.bpm,
      confidence,
      level,
      salience: result.salience,
      stability,
      rmsDb,
    };
  }
}

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
