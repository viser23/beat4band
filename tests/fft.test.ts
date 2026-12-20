import { describe, expect, it } from 'vitest';
import { FFT } from '../src/engine/fft';

describe('FFT', () => {
  it('una sinusoide al bin 8 produce un picco di ampiezza N/2 al bin 8', () => {
    const n = 256;
    const fft = new FFT(n);
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.cos((2 * Math.PI * 8 * i) / n);
    fft.transform(re, im);
    const mags = Array.from(re, (r, k) => Math.hypot(r, im[k]));
    expect(mags[8]).toBeCloseTo(n / 2, 6);
    expect(mags[n - 8]).toBeCloseTo(n / 2, 6);
    for (let k = 1; k < n / 2; k++) if (k !== 8) expect(mags[k]).toBeLessThan(1e-6);
  });

  it('rifiuta dimensioni non potenza di due', () => {
    expect(() => new FFT(100)).toThrow();
  });
});
