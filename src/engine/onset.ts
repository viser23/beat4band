import { FFT } from './fft';

/** Log-compression factor applied to normalised magnitudes before differencing. */
const LOG_GAMMA = 100;
/** Highest frequency included in the spectral flux. */
const MAX_FLUX_FREQ = 10_000;

/**
 * Computes an onset-strength envelope (log-magnitude spectral flux) from a
 * stream of mono samples. One flux value is emitted every `hopSize` samples,
 * together with the mean-square energy of that hop.
 */
export class OnsetDetector {
  readonly sampleRate: number;
  readonly frameSize: number;
  readonly hopSize: number;
  /** Envelope sample rate in Hz (one value per hop). */
  readonly envelopeRate: number;

  private readonly fft: FFT;
  private readonly window: Float64Array;
  private readonly ring: Float32Array;
  private readonly mask: number;
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  private readonly prevLogMag: Float64Array;
  private readonly maxBin: number;
  private readonly magNorm: number;
  private writePos = 0;
  private sinceHop = 0;
  private hopEnergy = 0;
  private total = 0;
  private primed = false;

  constructor(sampleRate: number, frameSize = 1024, hopSize = 256) {
    if (hopSize <= 0 || hopSize > frameSize) throw new Error('hopSize must be in (0, frameSize]');
    this.sampleRate = sampleRate;
    this.frameSize = frameSize;
    this.hopSize = hopSize;
    this.envelopeRate = sampleRate / hopSize;
    this.fft = new FFT(frameSize);
    this.mask = frameSize - 1;
    this.ring = new Float32Array(frameSize);
    this.re = new Float64Array(frameSize);
    this.im = new Float64Array(frameSize);
    this.window = new Float64Array(frameSize);
    let windowSum = 0;
    for (let i = 0; i < frameSize; i++) {
      this.window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / frameSize);
      windowSum += this.window[i];
    }
    // A full-scale sinusoid yields a normalised magnitude of ~1.
    this.magNorm = 2 / windowSum;
    this.maxBin = Math.min(frameSize / 2, Math.floor((MAX_FLUX_FREQ * frameSize) / sampleRate));
    this.prevLogMag = new Float64Array(this.maxBin + 1);
  }

  /**
   * Feeds samples and appends one flux value (and hop energy) per completed hop.
   */
  push(samples: ArrayLike<number>, fluxOut: number[], energyOut: number[]): void {
    const { ring, mask, hopSize, frameSize } = this;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      ring[this.writePos] = s;
      this.writePos = (this.writePos + 1) & mask;
      this.hopEnergy += s * s;
      this.sinceHop++;
      this.total++;
      if (this.sinceHop === hopSize) {
        const energy = this.hopEnergy / hopSize;
        this.sinceHop = 0;
        this.hopEnergy = 0;
        if (this.total < frameSize) continue;
        const flux = this.computeFlux();
        if (!this.primed) {
          // The first full frame only initialises the previous spectrum.
          this.primed = true;
          continue;
        }
        fluxOut.push(flux);
        energyOut.push(energy);
      }
    }
  }

  reset(): void {
    this.ring.fill(0);
    this.prevLogMag.fill(0);
    this.writePos = 0;
    this.sinceHop = 0;
    this.hopEnergy = 0;
    this.total = 0;
    this.primed = false;
  }

  private computeFlux(): number {
    const { re, im, ring, window, mask, frameSize, prevLogMag, magNorm } = this;
    // writePos points at the oldest sample in the ring.
    for (let j = 0; j < frameSize; j++) {
      re[j] = ring[(this.writePos + j) & mask] * window[j];
      im[j] = 0;
    }
    this.fft.transform(re, im);
    let flux = 0;
    for (let k = 1; k <= this.maxBin; k++) {
      const mag = Math.hypot(re[k], im[k]) * magNorm;
      const logMag = Math.log1p(LOG_GAMMA * mag);
      const diff = logMag - prevLogMag[k];
      if (diff > 0) flux += diff;
      prevLogMag[k] = logMag;
    }
    return flux;
  }
}
