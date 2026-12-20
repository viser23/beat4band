export type ConfidenceLevel = 'low' | 'medium' | 'high';

/** Engine state for a given estimate. */
export type EngineStatus =
  /** Not enough signal accumulated yet to estimate a tempo. */
  | 'warming-up'
  /** Input level is below the silence threshold: no estimate is produced. */
  | 'weak-signal'
  /** Normal operation: `bpm` may still be null if no periodicity was found. */
  | 'tracking';

export interface EngineConfig {
  /** Input sample rate in Hz. */
  sampleRate: number;
  /** Lowest tempo the engine may report. */
  minBpm: number;
  /** Highest tempo the engine may report. */
  maxBpm: number;
  /** Expected tempo; biases octave choice towards it. Null = generic prior. */
  targetBpm: number | null;
  /** FFT frame length in samples (power of two). */
  frameSize: number;
  /** Hop between frames in samples; sets the onset envelope rate. */
  hopSize: number;
  /** Length of the sliding analysis window in seconds. */
  windowSeconds: number;
  /** Minimum amount of signal before the first estimate, in seconds. */
  minWindowSeconds: number;
  /** Time between estimates in seconds. */
  updateIntervalSeconds: number;
  /** RMS level (dBFS, over the last second) below which the input is treated as silence. */
  silenceThresholdDb: number;
  /** Number of raw estimates combined by the median smoother. */
  smoothingCount: number;
}

export const DEFAULT_ENGINE_CONFIG: Omit<EngineConfig, 'sampleRate'> = {
  minBpm: 60,
  maxBpm: 200,
  targetBpm: null,
  frameSize: 1024,
  hopSize: 256,
  windowSeconds: 8,
  minWindowSeconds: 4,
  updateIntervalSeconds: 0.5,
  silenceThresholdDb: -60,
  smoothingCount: 5,
};

export interface TempoEstimate {
  /** Seconds of input processed when this estimate was produced. */
  time: number;
  status: EngineStatus;
  /** Smoothed tempo (median of recent raw estimates), or null. */
  bpm: number | null;
  /** Tempo from the current window only, or null. */
  rawBpm: number | null;
  /** Heuristic confidence in [0, 1]; NOT a statistical probability. */
  confidence: number;
  level: ConfidenceLevel;
  /** Normalised autocorrelation at the chosen period, in [0, 1]. */
  salience: number;
  /** Share of recent raw estimates that agree with the median, in [0, 1]. */
  stability: number;
  /** Input RMS over the last second, dBFS. */
  rmsDb: number;
}
