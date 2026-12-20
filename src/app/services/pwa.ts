import { signal } from '@preact/signals';
import { registerSW } from 'virtual:pwa-register';
import { isNativeApp } from './native';

/** A new service worker is waiting to be activated. */
export const needRefresh = signal(false);
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;

export function initPwa(): void {
  // The Android app ships its files in the APK and updates through new APKs.
  if (isNativeApp()) return;
  updateSW = registerSW({
    onNeedRefresh() {
      needRefresh.value = true;
    },
  });
}

export function applyUpdate(): void {
  void updateSW?.(true);
}
