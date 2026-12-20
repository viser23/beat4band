import { signal } from '@preact/signals';

export interface Toast {
  id: number;
  message: string;
  actionLabel?: string;
  action?: () => void;
}

export const toast = signal<Toast | null>(null);
let counter = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Shows a transient message, optionally with an action (e.g. "Annulla"). */
export function showToast(message: string, options: { actionLabel?: string; action?: () => void; durationMs?: number } = {}): void {
  clearTimeout(timer);
  const id = ++counter;
  toast.value = { id, message, actionLabel: options.actionLabel, action: options.action };
  timer = setTimeout(() => {
    if (toast.value?.id === id) toast.value = null;
  }, options.durationMs ?? 5000);
}

/** Deletion with a 5-second undo window. */
export function showUndo(message: string, undo: () => void): void {
  showToast(message, { actionLabel: 'Annulla', action: undo, durationMs: 6000 });
}

export function dismissToast(): void {
  toast.value = null;
}
