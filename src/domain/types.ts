import type { BaseRecord } from '../data/record';
import type { ConfidenceLevel } from '../engine/types';

export const TIME_SIGNATURES = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'] as const;
export type TimeSignature = (typeof TIME_SIGNATURES)[number];
export const TOLERANCE_OPTIONS = [1, 2, 3, 5] as const;

export interface Section {
  id: string;
  name: string;
  bpm: number;
}

export interface Song extends BaseRecord {
  title: string;
  artist: string;
  /** Reference tempo of the song. */
  bpm: number;
  timeSignature: TimeSignature;
  key: string;
  /** Overrides the default tolerance when set. */
  toleranceBpm: number | null;
  /** Ordered tempo sections; empty = single tempo (`bpm`). */
  sections: Section[];
  notes: string;
}

export interface SetlistItem {
  /** Item id, distinct from the song id (a song may appear twice). */
  id: string;
  songId: string;
}

export interface Setlist extends BaseRecord {
  name: string;
  /** ISO date (YYYY-MM-DD) or null. */
  date: string | null;
  venue: string;
  notes: string;
  items: SetlistItem[];
}

export type SessionKind = 'rehearsal' | 'gig' | 'practice';
export const SESSION_KIND_LABEL: Record<SessionKind, string> = { rehearsal: 'Prova', gig: 'Concerto', practice: 'Studio' };

export interface Session extends BaseRecord {
  kind: SessionKind;
  title: string;
  setlistId: string | null;
  startedAt: number;
  endedAt: number | null;
  notes: string;
}

/** One sample per second of a performance. */
export interface PerformanceSample {
  /** Seconds since the performance start. */
  t: number;
  bpm: number | null;
  level: ConfidenceLevel;
  /** Target in effect at that moment (section-aware). */
  target: number;
  /** Section index in effect (0 when the song has no sections). */
  section: number;
}

export interface PerformanceStats {
  durationSec: number;
  /** Share of samples with confidence ≥ medium, 0–1. */
  validRatio: number;
  validSamples: number;
  meanBpm: number | null;
  stdBpm: number | null;
  /** Mean of (bpm − target), signed. */
  meanDeviation: number | null;
  meanAbsDeviation: number | null;
  /** Share of valid samples within tolerance, 0–1. */
  inTolerance: number | null;
  /** Mean of the last 30 s minus mean of the first 30 s (≥ 60 s of valid samples). */
  driftBpm: number | null;
}

export interface Performance extends BaseRecord {
  sessionId: string;
  /** Null for free-mode listening. */
  songId: string | null;
  /** Title at recording time (kept if the song is renamed or deleted). */
  songTitle: string;
  toleranceBpm: number;
  startedAt: number;
  endedAt: number;
  status: 'recording' | 'complete';
  samples: PerformanceSample[];
  stats: PerformanceStats | null;
}
