export const BPM_MIN = 30;
export const BPM_MAX = 300;

/** Clamps to [30, 300] and rounds to one decimal; null if not a finite number. */
export function normalizeBpm(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  return Math.round(Math.min(BPM_MAX, Math.max(BPM_MIN, value)) * 10) / 10;
}

/** Parses user input accepting both "120.5" and "120,5". */
export function parseDecimal(text: string): number {
  const cleaned = text.trim().replace(',', '.');
  return cleaned === '' ? Number.NaN : Number(cleaned);
}
