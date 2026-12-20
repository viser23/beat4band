import type { ConfidenceLevel } from './types';

/**
 * Running mean and population standard deviation (Welford) of the tempo
 * estimates of the current take. Low-confidence estimates are ignored.
 */
export class SessionStats {
  private n = 0;
  private mean_ = 0;
  private m2 = 0;

  /** Adds an estimate; returns true if it was included. */
  add(bpm: number | null, level: ConfidenceLevel): boolean {
    if (bpm === null || !Number.isFinite(bpm) || level === 'low') return false;
    this.n++;
    const d = bpm - this.mean_;
    this.mean_ += d / this.n;
    this.m2 += d * (bpm - this.mean_);
    return true;
  }

  reset(): void {
    this.n = 0;
    this.mean_ = 0;
    this.m2 = 0;
  }

  get count(): number {
    return this.n;
  }

  get mean(): number | null {
    return this.n ? this.mean_ : null;
  }

  /** Population standard deviation. */
  get std(): number | null {
    return this.n ? Math.sqrt(this.m2 / this.n) : null;
  }
}
