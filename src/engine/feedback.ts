import type { ConfidenceLevel } from './types';

export type FeedbackColor = 'green' | 'yellow' | 'red' | 'gray';

export interface FeedbackInput {
  /** Detected (smoothed) tempo, or null when unavailable. */
  detectedBpm: number | null;
  level: ConfidenceLevel;
  targetBpm: number;
  /** Tolerance T in BPM: green within ±T, yellow within ±2T, red beyond. */
  toleranceBpm: number;
}

export interface Feedback {
  color: FeedbackColor;
  label: string;
  /** detected − target, or null when there is no reliable detection. */
  delta: number | null;
}

export function classifyTempo({ detectedBpm, level, targetBpm, toleranceBpm }: FeedbackInput): Feedback {
  if (detectedBpm === null) return { color: 'gray', label: 'Nessuna stima', delta: null };
  const delta = detectedBpm - targetBpm;
  if (level === 'low') return { color: 'gray', label: 'Stima non affidabile', delta };
  const abs = Math.abs(delta);
  if (abs <= toleranceBpm) return { color: 'green', label: 'In tempo', delta };
  const label = delta > 0 ? 'Troppo veloce' : 'Troppo lento';
  return { color: abs <= 2 * toleranceBpm ? 'yellow' : 'red', label, delta };
}

const signedFormat = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const plainFormat = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Formats a BPM delta with sign and one decimal, Italian style ("+5,0"). */
export function formatDelta(delta: number): string {
  // Avoid "-0,0" for tiny negative values.
  const rounded = Math.round(delta * 10) / 10;
  return rounded === 0 ? '0,0' : signedFormat.format(rounded);
}

/** Formats a BPM value with one decimal, Italian style ("120,5"). */
export function formatBpm(bpm: number): string {
  return plainFormat.format(bpm);
}
