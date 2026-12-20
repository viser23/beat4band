import { signal } from '@preact/signals';
import { registerSW } from 'virtual:pwa-register';

/** A new service worker is waiting to be activated. */
export const needRefresh = signal(false);
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;

export function initPwa(): void {
  updateSW = registerSW({
    onNeedRefresh() {
      needRefresh.value = true;
    },
  });
}

export function applyUpdate(): void {
  void updateSW?.(true);
}
