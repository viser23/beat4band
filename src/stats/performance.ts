import type { PerformanceSample, PerformanceStats } from '../domain/types';

/** Window used for the drift (start vs end) comparison, seconds. */
export const DRIFT_WINDOW_SECONDS = 30;
/** Minimum valid samples (≈ seconds) for the drift to be meaningful. */
export const DRIFT_MIN_SECONDS = 60;

export const isValidSample = (s: PerformanceSample): boolean => s.bpm !== null && s.level !== 'low';

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Metrics of one performance over the samples with confidence ≥ medium.
 * Each deviation is measured against the sample's own target (section-aware).
 */
export function performanceStats(samples: readonly PerformanceSample[], toleranceBpm: number): PerformanceStats {
  const valid = samples.filter(isValidSample);
  const durationSec = samples.length ? samples[samples.length - 1].t + 1 : 0;
  const base: PerformanceStats = {
    durationSec,
    validRatio: samples.length ? valid.length / samples.length : 0,
    validSamples: valid.length,
    meanBpm: null,
    stdBpm: null,
    meanDeviation: null,
    meanAbsDeviation: null,
    inTolerance: null,
    driftBpm: null,
  };
  if (!valid.length) return base;
  const bpms = valid.map((s) => s.bpm!);
  const devs = valid.map((s) => s.bpm! - s.target);
  const m = mean(bpms);
  let driftBpm: number | null = null;
  if (valid.length >= DRIFT_MIN_SECONDS) {
    const t0 = valid[0].t;
    const t1 = valid[valid.length - 1].t;
    const first = valid.filter((s) => s.t < t0 + DRIFT_WINDOW_SECONDS).map((s) => s.bpm!);
    const last = valid.filter((s) => s.t > t1 - DRIFT_WINDOW_SECONDS).map((s) => s.bpm!);
    driftBpm = mean(last) - mean(first);
  }
  return {
    ...base,
    meanBpm: m,
    stdBpm: Math.sqrt(mean(bpms.map((b) => (b - m) ** 2))),
    meanDeviation: mean(devs),
    meanAbsDeviation: mean(devs.map(Math.abs)),
    inTolerance: devs.filter((d) => Math.abs(d) <= toleranceBpm + 1e-9).length / devs.length,
    driftBpm,
  };
}
