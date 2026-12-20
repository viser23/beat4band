/**
 * Keeps the screen on while active, re-acquiring the lock when the page
 * becomes visible again (browsers release it automatically when hidden).
 */
export class ScreenWakeLock {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (this.wanted && document.visibilityState === 'visible') void this.acquire();
    });
  }

  get supported(): boolean {
    return 'wakeLock' in navigator;
  }

  get active(): boolean {
    return this.sentinel !== null && !this.sentinel.released;
  }

  async enable(): Promise<void> {
    this.wanted = true;
    await this.acquire();
  }

  async disable(): Promise<void> {
    this.wanted = false;
    const s = this.sentinel;
    this.sentinel = null;
    if (s && !s.released) await s.release();
  }

  private async acquire(): Promise<void> {
    if (!this.supported || this.active) return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
    } catch {
      // Can fail when the page is hidden or in battery saver: not fatal.
      this.sentinel = null;
    }
  }
}
