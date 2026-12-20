/** Taps closer than this are ignored (double touches). */
const MIN_INTERVAL_MS = 150;
/** A pause longer than this restarts the measurement. */
export const TAP_RESET_MS = 2000;
export const MIN_TAPS = 4;
const MAX_INTERVALS = 8;

/** Tap-tempo: median of the last intervals, robust to a missed or extra tap. */
export class TapTempo {
  private taps: number[] = [];

  /** Registers a tap at `now` (ms); returns the BPM once enough taps are in, else null. */
  tap(now: number): number | null {
    const last = this.taps[this.taps.length - 1];
    if (last !== undefined && now - last > TAP_RESET_MS) this.taps = [];
    if (last !== undefined && now - last < MIN_INTERVAL_MS && now - last >= 0) return this.bpm();
    this.taps.push(now);
    if (this.taps.length > MAX_INTERVALS + 1) this.taps.shift();
    return this.bpm();
  }

  get count(): number {
    return this.taps.length;
  }

  reset(): void {
    this.taps = [];
  }

  bpm(): number | null {
    if (this.taps.length < MIN_TAPS) return null;
    const intervals = this.taps.slice(1).map((t, i) => t - this.taps[i]).sort((a, b) => a - b);
    const mid = intervals.length >> 1;
    const median = intervals.length % 2 ? intervals[mid] : (intervals[mid - 1] + intervals[mid]) / 2;
    return Math.round((60000 / median) * 10) / 10;
  }
}
