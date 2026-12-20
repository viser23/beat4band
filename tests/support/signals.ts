/** Deterministic synthetic test signals for the tempo engine. */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Approximately Gaussian noise (sum of uniforms), unit variance. */
function gaussian(rand: () => number): number {
  let s = 0;
  for (let i = 0; i < 6; i++) s += rand();
  return (s - 3) * Math.SQRT2;
}

type Voice = (out: Float32Array, start: number, sampleRate: number, rand: () => number) => void;

function renderAt(out: Float32Array, times: number[], sampleRate: number, voice: Voice, seed: number): void {
  const rand = mulberry32(seed);
  for (const t of times) voice(out, Math.round(t * sampleRate), sampleRate, rand);
}

const clickVoice =
  (amplitude: number): Voice =>
  (out, start, sr, rand) => {
    const len = Math.round(0.02 * sr);
    for (let i = 0; i < len && start + i < out.length; i++) {
      const t = i / sr;
      const env = Math.exp(-t / 0.004);
      out[start + i] += amplitude * env * (0.8 * Math.sin(2 * Math.PI * 1500 * t) + 0.2 * gaussian(rand));
    }
  };

const kickVoice: Voice = (out, start, sr) => {
  const len = Math.round(0.18 * sr);
  let phase = 0;
  for (let i = 0; i < len && start + i < out.length; i++) {
    const t = i / sr;
    const freq = 50 + 90 * Math.exp(-t / 0.03);
    phase += (2 * Math.PI * freq) / sr;
    out[start + i] += 0.7 * Math.exp(-t / 0.06) * Math.sin(phase);
  }
};

const snareVoice: Voice = (out, start, sr, rand) => {
  const len = Math.round(0.15 * sr);
  for (let i = 0; i < len && start + i < out.length; i++) {
    const t = i / sr;
    const tone = 0.3 * Math.exp(-t / 0.03) * Math.sin(2 * Math.PI * 190 * t);
    out[start + i] += tone + 0.35 * Math.exp(-t / 0.05) * gaussian(rand);
  }
};

const hatVoice: Voice = (out, start, sr, rand) => {
  const len = Math.round(0.04 * sr);
  let prev = 0;
  for (let i = 0; i < len && start + i < out.length; i++) {
    const t = i / sr;
    const n = gaussian(rand);
    // First-difference high-pass for a bright, short noise burst.
    out[start + i] += 0.12 * Math.exp(-t / 0.01) * (n - prev);
    prev = n;
  }
};

function beatTimes(bpm: number, from: number, to: number): number[] {
  const period = 60 / bpm;
  const times: number[] = [];
  for (let t = from; t < to; t += period) times.push(t);
  return times;
}

/** Metronome click track. */
export function clickTrack(bpm: number, seconds: number, sampleRate: number, amplitude = 0.5): Float32Array {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  renderAt(out, beatTimes(bpm, 0.05, seconds), sampleRate, clickVoice(amplitude), 1);
  return out;
}

/** Click track whose tempo switches from bpmA to bpmB at `changeAt` seconds. */
export function tempoChangeClick(
  bpmA: number,
  bpmB: number,
  changeAt: number,
  seconds: number,
  sampleRate: number,
): Float32Array {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const first = beatTimes(bpmA, 0.05, changeAt);
  const resume = first.length ? first[first.length - 1] + 60 / bpmA : changeAt;
  const times = [...first, ...beatTimes(bpmB, resume, seconds)];
  renderAt(out, times, sampleRate, clickVoice(0.5), 2);
  return out;
}

/** Rock beat: kick on 1 and 3, snare on 2 and 4, hi-hat on every eighth note. */
export function drumPattern(bpm: number, seconds: number, sampleRate: number, seed = 3): Float32Array {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const beats = beatTimes(bpm, 0.05, seconds);
  const kicks = beats.filter((_, i) => i % 4 === 0 || i % 4 === 2);
  const snares = beats.filter((_, i) => i % 4 === 1 || i % 4 === 3);
  const hats = beatTimes(bpm * 2, 0.05, seconds);
  renderAt(out, kicks, sampleRate, kickVoice, seed);
  renderAt(out, snares, sampleRate, snareVoice, seed + 1);
  renderAt(out, hats, sampleRate, hatVoice, seed + 2);
  return out;
}

export function whiteNoise(seconds: number, sampleRate: number, rms: number, seed = 7): Float32Array {
  const rand = mulberry32(seed);
  const out = new Float32Array(Math.round(seconds * sampleRate));
  for (let i = 0; i < out.length; i++) out[i] = rms * gaussian(rand);
  return out;
}

/** Adds white noise so that signal power / noise power = snrDb. */
export function withNoise(signal: Float32Array, snrDb: number, seed = 11): Float32Array {
  let power = 0;
  for (const s of signal) power += s * s;
  power /= signal.length;
  const noiseRms = Math.sqrt(power / 10 ** (snrDb / 10));
  const noise = whiteNoise(signal.length, 1, noiseRms, seed);
  const out = new Float32Array(signal.length);
  for (let i = 0; i < out.length; i++) out[i] = signal[i] + noise[i];
  return out;
}

// ---------- guitar (Karplus–Strong) ----------

const CHORDS = [
  [82.4, 123.5, 164.8, 207.7, 246.9, 329.6],
  [110, 164.8, 220, 277.2, 329.6, 440],
  [98, 123.5, 146.8, 196, 246.9, 392],
  [146.8, 220, 293.7, 370, 440, 587.3],
];

/** Adds a plucked string (Karplus–Strong) at sample `start`. */
function pluck(out: Float32Array, sampleRate: number, start: number, freq: number, amp: number, rand: () => number, decay: number): void {
  const n = Math.round(sampleRate / freq);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) buf[i] = (rand() * 2 - 1) * amp;
  const len = Math.min(out.length - start, sampleRate * 2);
  for (let i = 0, j = 0; i < len; i++) {
    const next = (j + 1) % n;
    const v = buf[j];
    out[start + i] += v;
    buf[j] = decay * 0.5 * (v + buf[next]);
    j = next;
  }
}

export type GuitarStyle = 'strum8' | 'strum16' | 'arpeggio' | 'sparse';

export interface Humanize {
  /** Std-dev of per-stroke timing error, ms. */
  jitterMs: number;
  /** Probability of skipping an off-beat stroke. */
  skip: number;
  /** Dynamic variability (0 = constant). */
  dynamics: number;
  /** Room noise SNR in dB (0 = no noise). */
  noiseSnrDb: number;
  /** Slow tempo wobble amplitude, as a fraction of the beat. */
  drift: number;
}

export const HUMAN_NONE: Humanize = { jitterMs: 0, skip: 0, dynamics: 0, noiseSnrDb: 0, drift: 0 };
/** A reasonably steady player in a quiet room. */
export const HUMAN_TYPICAL: Humanize = { jitterMs: 12, skip: 0.2, dynamics: 0.5, noiseSnrDb: 15, drift: 0.02 };

/**
 * Solo guitar: 'strum8' / 'strum16' down-up strumming, 'arpeggio' single notes
 * on eighths, 'sparse' let-ring chords on beats 1 and 3 only.
 */
export function guitar(bpm: number, seconds: number, sampleRate: number, style: GuitarStyle, human: Humanize = HUMAN_NONE, seed = 5): Float32Array {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const rand = mulberry32(seed);
  const hr = mulberry32(seed + 94);
  const beat = 60 / bpm;
  const sub = style === 'strum16' ? 4 : 2;
  for (let k = 0; (k * beat) / sub < seconds; k++) {
    const t =
      0.05 + (k * beat) / sub + human.drift * beat * Math.sin((2 * Math.PI * k) / (sub * 16)) + (human.jitterMs / 1000) * gaussian(hr);
    if (t < 0) continue;
    if (k % sub !== 0 && hr() < human.skip) continue;
    const dyn = Math.max(0.2, 1 + 0.5 * human.dynamics * gaussian(hr));
    const chord = CHORDS[Math.floor(k / (4 * sub)) % CHORDS.length];
    const start = Math.round(t * sampleRate);
    if (style === 'sparse') {
      if (k % (2 * sub) === 0) chord.forEach((f, i) => pluck(out, sampleRate, start + Math.round(i * 0.012 * sampleRate), f, 0.12 * dyn, rand, 0.9985));
      continue;
    }
    if (style === 'arpeggio') {
      pluck(out, sampleRate, start, chord[[0, 3, 2, 4, 1, 3, 2, 5][k % 8]], 0.25 * dyn, rand, 0.996);
      continue;
    }
    const accent = k % sub === 0 ? 1 : 0.55;
    const strings = k % 2 === 0 ? chord : [...chord].reverse().slice(0, 4);
    strings.forEach((f, i) => pluck(out, sampleRate, start + Math.round(i * 0.008 * sampleRate), f, 0.12 * accent * dyn, rand, 0.9975));
  }
  return human.noiseSnrDb ? withNoise(out, human.noiseSnrDb, seed + 7) : out;
}
