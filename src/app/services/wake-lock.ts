import { isNativeApp } from './native';

/** Android app: FLAG_KEEP_SCREEN_ON through the keep-awake plugin (the WebView lacks the Wake Lock API). */
async function nativeKeepAwake(on: boolean): Promise<boolean> {
  try {
    const { KeepAwake } = await import('@capacitor-community/keep-awake');
    await (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
    return on;
  } catch {
    return false;
  }
}

/**
 * Keeps the screen on while active, re-acquiring the lock when the page
 * becomes visible again (browsers release it automatically when hidden).
 */
export class ScreenWakeLock {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;
  private readonly native = isNativeApp();
  private nativeActive = false;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (this.wanted && document.visibilityState === 'visible') void this.acquire();
    });
  }

  get supported(): boolean {
    return this.native || 'wakeLock' in navigator;
  }

  get active(): boolean {
    if (this.native) return this.nativeActive;
    return this.sentinel !== null && !this.sentinel.released;
  }

  async enable(): Promise<void> {
    this.wanted = true;
    if (this.native) this.nativeActive = await nativeKeepAwake(true);
    else await this.acquire();
  }

  async disable(): Promise<void> {
    this.wanted = false;
    if (this.native) {
      this.nativeActive = false;
      await nativeKeepAwake(false);
      return;
    }
    const s = this.sentinel;
    this.sentinel = null;
    if (s && !s.released) await s.release();
  }

  private async acquire(): Promise<void> {
    if (this.native || !('wakeLock' in navigator) || this.active) return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
    } catch {
      // Can fail when the page is hidden or in battery saver: not fatal.
      this.sentinel = null;
    }
  }
}
