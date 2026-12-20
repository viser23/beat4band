import type { ConfidenceLevel } from './types';

/**
 * Heuristic thresholds. They are provisional and calibrated on synthetic
 * signals only; real rehearsal recordings must be used to recalibrate them.
 */
export const SALIENCE_LOW = 0.08;
export const SALIENCE_HIGH = 0.35;
export const STABILITY_TOLERANCE = 0.02;
export const LEVEL_MEDIUM = 0.35;
export const LEVEL_HIGH = 0.6;
/** Below this many raw estimates the stability is scaled down. */
const MIN_ESTIMATES_FOR_STABILITY = 3;

export interface ConfidenceResult {
  confidence: number;
  stability: number;
  level: ConfidenceLevel;
}

export function confidenceLevel(confidence: number): ConfidenceLevel {
  if (confidence >= LEVEL_HIGH) return 'high';
  if (confidence >= LEVEL_MEDIUM) return 'medium';
  return 'low';
}

/**
 * confidence = salienceScore × stability², both in [0, 1]. Soft-attack
 * instruments (guitar) give low salience even when the tempo is right, so
 * agreement over time (stability) weighs more. Heuristic, not a probability.
 */
export function computeConfidence(salience: number, recentRaw: readonly number[], median: number): ConfidenceResult {
  const salienceScore = clamp01((salience - SALIENCE_LOW) / (SALIENCE_HIGH - SALIENCE_LOW));
  let agreeing = 0;
  for (const bpm of recentRaw) {
    if (Math.abs(bpm - median) <= STABILITY_TOLERANCE * median) agreeing++;
  }
  const stability = recentRaw.length ? agreeing / Math.max(recentRaw.length, MIN_ESTIMATES_FOR_STABILITY) : 0;
  const confidence = salienceScore * stability * stability;
  return { confidence, stability, level: confidenceLevel(confidence) };
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
