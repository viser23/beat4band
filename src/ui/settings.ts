export interface Settings {
  targetBpm: number;
  toleranceBpm: number;
}

export const TARGET_MIN = 30;
export const TARGET_MAX = 300;
export const TOLERANCE_OPTIONS = [1, 2, 3, 5] as const;
export const DEFAULT_SETTINGS: Settings = { targetBpm: 120, toleranceBpm: 2 };

const STORAGE_KEY = 'beat4band.settings.v1';

/** Clamps to [30, 300] and rounds to one decimal; returns null if not a number. */
export function normalizeTarget(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const clamped = Math.min(TARGET_MAX, Math.max(TARGET_MIN, value));
  return Math.round(clamped * 10) / 10;
}

export function normalizeTolerance(value: number): number {
  return (TOLERANCE_OPTIONS as readonly number[]).includes(value) ? value : DEFAULT_SETTINGS.toleranceBpm;
}

export function loadSettings(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Settings {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      targetBpm: normalizeTarget(Number(parsed.targetBpm)) ?? DEFAULT_SETTINGS.targetBpm,
      toleranceBpm: normalizeTolerance(Number(parsed.toleranceBpm)),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable (private mode): settings simply won't persist */
  }
}
