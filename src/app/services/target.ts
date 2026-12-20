import { computed, effect, signal } from '@preact/signals';
import { setEngineTarget } from './audio';
import { settings } from './data';

export interface EffectiveTarget {
  bpm: number;
  toleranceBpm: number;
  /** Where the target comes from, for display. */
  source: 'free' | 'song';
}

/** Set by the live controller when a song drives the target; null = free mode. */
export const songTarget = signal<EffectiveTarget | null>(null);

/** Target and tolerance currently used for feedback and by the engine. */
export const effectiveTarget = computed<EffectiveTarget>(
  () => songTarget.value ?? { bpm: settings.value.freeTargetBpm, toleranceBpm: settings.value.toleranceBpm, source: 'free' },
);

effect(() => setEngineTarget(effectiveTarget.value.bpm));
