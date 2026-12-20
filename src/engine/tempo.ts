/** Default tempo prior centre (BPM) when no target is set. */
export const DEFAULT_PRIOR_CENTER_BPM = 120;
/** Width of the generic tempo prior, in octaves. */
export const DEFAULT_PRIOR_SIGMA_OCTAVES = 0.6;
/** Width of the prior centred on the target tempo, in octaves. */
export const TARGET_PRIOR_SIGMA_OCTAVES = 0.35;
/**
 * Without a target, a period half as long is preferred when its
 * autocorrelation is at least this fraction of the chosen one: the pulse is
 * the fundamental, not a multiple of it.
 */
const FUNDAMENTAL_RATIO = 0.8;
/** Largest number of beats a detected periodicity may span (sparse playing). */
const MAX_FOLD = 4;
/**
 * Score multiplier per extra beat spanned. Strong enough that a periodicity
 * present at beat level always wins; folding only matters for sparse playing.
 */
const FOLD_PENALTY = 0.5;
/** Guided and generic readings within this many octaves of a power of two agree. */
const OCTAVE_MATCH_TOLERANCE = 0.1;
/** Salience advantage a non-octave guided reading needs to beat the generic one. */
const GUIDED_SALIENCE_MARGIN = 0.15;
/** Slowest periodicity ever searched, BPM. */
const MIN_SEARCH_BPM = 15;
/** Fraction of the window that may be used as autocorrelation lag. */
const MAX_LAG_FRACTION = 0.6;
/** Width of the moving average used to detrend the envelope, in seconds. */
const DETREND_SECONDS = 0.25;
/**
 * With a target, the range of the guided reading is widened to include the
 * target times/divided by this ratio, so a song at 220 or 55 BPM can be read.
 */
const TARGET_RANGE_RATIO = 1.3;
/** Hard limits of the widened range (same as the song editor). */
const ABSOLUTE_MIN_BPM = 30;
const ABSOLUTE_MAX_BPM = 300;

export interface TempoOptions {
  minBpm: number;
  maxBpm: number;
  targetBpm?: number | null;
}

export interface PeriodicityResult {
  /** Estimated tempo in BPM, within [minBpm, maxBpm]. */
  bpm: number;
  /** Raw normalised autocorrelation at the chosen period, clipped to [0, 1]. */
  salience: number;
  /** Beat period in envelope samples (fractional). */
  lag: number;
  /** Beats spanned by the detected periodicity (1 = beat level, >1 = sparse playing). */
  fold: number;
}

/**
 * Estimates the dominant beat period of an onset envelope via autocorrelation
 * weighted by a log-Gaussian tempo prior (centred on the target, if any),
 * refined with parabolic interpolation and the peaks at multiples of the period.
 */
export function estimateTempo(
  envelope: ArrayLike<number>,
  envelopeRate: number,
  options: TempoOptions,
): PeriodicityResult | null {
  const z = detrend(envelope, envelopeRate);
  if (!z) return null;
  const acLimit = Math.floor(z.length * MAX_LAG_FRACTION);
  const ac = autocorrelation(z, acLimit);
  const generic = periodicity(ac, envelopeRate, { ...options, targetBpm: null });
  if (!options.targetBpm) return generic;
  const guided = periodicity(ac, envelopeRate, targetRange(options, options.targetBpm));
  if (!guided || !generic) return guided ?? generic;
  // The target resolves octave ambiguity (same tempo, double or half).
  const octaves = Math.log2(guided.bpm / generic.bpm);
  if (Math.abs(octaves - Math.round(octaves)) <= OCTAVE_MATCH_TOLERANCE) return guided;
  // Otherwise the band is likely not playing the target tempo: keep the
  // generic reading unless the guided periodicity is clearly stronger
  // (sparse playing, where the beat itself is absent from the signal).
  return guided.salience >= generic.salience + GUIDED_SALIENCE_MARGIN ? guided : generic;
}

/** The configured range, widened to include the target with some margin. */
function targetRange(options: TempoOptions, target: number): TempoOptions {
  return {
    ...options,
    minBpm: Math.max(ABSOLUTE_MIN_BPM, Math.min(options.minBpm, target / TARGET_RANGE_RATIO)),
    maxBpm: Math.min(ABSOLUTE_MAX_BPM, Math.max(options.maxBpm, target * TARGET_RANGE_RATIO)),
  };
}

/** Tempo choice on a precomputed autocorrelation, with or without target prior. */
function periodicity(ac: Float64Array, envelopeRate: number, options: TempoOptions): PeriodicityResult | null {
  const acLimit = ac.length - 1;
  const target = options.targetBpm ?? null;
  const center = target ?? DEFAULT_PRIOR_CENTER_BPM;
  const sigma = target ? TARGET_PRIOR_SIGMA_OCTAVES : DEFAULT_PRIOR_SIGMA_OCTAVES;
  // With a target, periodicities slower than the range are searched too:
  // sparse playing (e.g. chords on beats 1 and 3) only shows a multiple of
  // the beat period. Without a target there is no reference to fold towards.
  const slowestBpm = target ? Math.max(MIN_SEARCH_BPM, Math.min(options.minBpm, target) / MAX_FOLD) : options.minBpm;

  const lagMin = Math.max(2, Math.floor((60 * envelopeRate) / options.maxBpm));
  const lagMax = Math.min(acLimit - 2, Math.ceil((60 * envelopeRate) / slowestBpm));
  if (lagMax <= lagMin + 2) return null;

  const weighted = new Float64Array(lagMax + 2);
  const foldOf = new Uint8Array(lagMax + 2);
  for (let lag = lagMin - 1; lag <= lagMax + 1; lag++) {
    const periodBpm = (60 * envelopeRate) / lag;
    const fold = chooseFold(periodBpm, options, target);
    if (!fold) continue;
    const octaves = Math.log2((periodBpm * fold) / center) / sigma;
    weighted[lag] = Math.max(0, ac[lag]) * Math.exp(-0.5 * octaves * octaves) * FOLD_PENALTY ** (fold - 1);
    foldOf[lag] = fold;
  }

  let best = -1;
  let bestValue = 0;
  for (let lag = lagMin; lag <= lagMax; lag++) {
    // At the edges of the range the weighting is cut off: a lag there is a
    // peak only if the autocorrelation itself does not keep rising beyond it.
    if (lag === lagMin && ac[lag - 1] > ac[lag]) continue;
    if (lag === lagMax && ac[lag + 1] > ac[lag]) continue;
    if (weighted[lag] > bestValue && weighted[lag] >= weighted[lag - 1] && weighted[lag] >= weighted[lag + 1]) {
      bestValue = weighted[lag];
      best = lag;
    }
  }
  if (best < 0) return null;
  let fold = foldOf[best];
  if (!target && fold === 1) best = preferFundamental(ac, best, lagMin);
  fold = foldOf[best] || fold;

  const lag = refinePeriod(ac, best, acLimit) / fold;
  const bpm = clamp((60 * envelopeRate) / lag, options.minBpm, options.maxBpm);
  const salience = clamp(Math.max(ac[best - 1], ac[best], ac[best + 1]), 0, 1);
  return { bpm, salience, lag, fold };
}

/**
 * How many beats a periodicity spans. With a target: the multiple (1–4)
 * whose tempo is closest to the target. Without: 1 inside the range.
 * 0 = not usable.
 */
function chooseFold(periodBpm: number, options: TempoOptions, target: number | null): number {
  const inRange = (bpm: number) => bpm >= options.minBpm && bpm <= options.maxBpm;
  if (target) {
    let best = 0;
    let bestDistance = Infinity;
    for (let k = 1; k <= MAX_FOLD; k++) {
      const bpm = periodBpm * k;
      const distance = Math.abs(Math.log2(bpm / target));
      if (inRange(bpm) && distance < bestDistance) {
        bestDistance = distance;
        best = k;
      }
    }
    return best;
  }
  return inRange(periodBpm) ? 1 : 0;
}

/** Removes the local mean, half-wave rectifies and zero-centres the envelope. */
function detrend(envelope: ArrayLike<number>, envelopeRate: number): Float64Array | null {
  const n = envelope.length;
  if (n < 8) return null;
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + envelope[i];
  const half = Math.max(1, Math.round((DETREND_SECONDS * envelopeRate) / 2));
  const y = new Float64Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - half);
    const b = Math.min(n, i + half + 1);
    const local = (prefix[b] - prefix[a]) / (b - a);
    y[i] = Math.max(0, envelope[i] - local);
    mean += y[i];
  }
  mean /= n;
  let energy = 0;
  for (let i = 0; i < n; i++) {
    y[i] -= mean;
    energy += y[i] * y[i];
  }
  return energy / n > 1e-12 ? y : null;
}

/** Unbiased autocorrelation normalised by the zero-lag value, for lags [0, maxLag). */
function autocorrelation(z: Float64Array, maxLag: number): Float64Array {
  const n = z.length;
  const ac = new Float64Array(maxLag + 1);
  let e0 = 0;
  for (let i = 0; i < n; i++) e0 += z[i] * z[i];
  e0 /= n;
  for (let lag = 0; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < n; i++) sum += z[i] * z[i + lag];
    ac[lag] = sum / (n - lag) / e0;
  }
  return ac;
}

/** Moves to half the period while the shorter lag is about as periodic. */
function preferFundamental(ac: Float64Array, lag: number, lagMin: number): number {
  for (;;) {
    const half = Math.round(lag / 2);
    if (half - 1 < lagMin) return lag;
    const peak = localMax(ac, half - 1, half + 1);
    if (ac[peak] < FUNDAMENTAL_RATIO * ac[lag]) return lag;
    lag = peak;
  }
}

function localMax(values: Float64Array, from: number, to: number): number {
  let best = from;
  for (let i = from + 1; i <= to; i++) if (values[i] > values[best]) best = i;
  return best;
}

/** Sub-sample peak position by parabolic interpolation around integer index i. */
function parabolicPeak(values: Float64Array, i: number): number {
  const a = values[i - 1];
  const b = values[i];
  const c = values[i + 1];
  const denom = a - 2 * b + c;
  if (denom >= 0) return i;
  return i + clamp((0.5 * (a - c)) / denom, -0.5, 0.5);
}

/**
 * Refines the period using the autocorrelation peaks at k·lag (k = 1..4):
 * longer lags give finer resolution, so the period is the weighted mean of
 * peak_k / k, weighting each multiple by k.
 */
function refinePeriod(ac: Float64Array, lag: number, acLimit: number): number {
  let weightedSum = parabolicPeak(ac, lag);
  let weightTotal = 1;
  for (let k = 2; k <= 4; k++) {
    const expected = Math.round(k * (weightedSum / weightTotal));
    const radius = Math.max(2, Math.round(0.03 * expected));
    if (expected + radius + 1 >= acLimit) break;
    let peak = -1;
    for (let j = expected - radius; j <= expected + radius; j++) {
      if (ac[j] >= ac[j - 1] && ac[j] >= ac[j + 1] && (peak < 0 || ac[j] > ac[peak])) peak = j;
    }
    // Ignore weak or missing multiples: they would only add noise.
    if (peak < 0 || ac[peak] < 0.5 * ac[lag]) continue;
    weightedSum += parabolicPeak(ac, peak);
    weightTotal += k;
  }
  return weightedSum / weightTotal;
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}
