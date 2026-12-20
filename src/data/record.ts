/** Metadata shared by every synchronisable record. */
export interface BaseRecord {
  id: string;
  /** ms since epoch. */
  createdAt: number;
  /** ms since epoch; strictly increases on every local change of the record. */
  updatedAt: number;
  /** ms since epoch when logically deleted, or null. */
  deletedAt: number | null;
  /** Device that made the last change. */
  deviceId: string;
}

export function newId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  // Fallback for non-secure contexts: RFC 4122 v4 from getRandomValues.
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Last-writer-wins: true if `candidate` should replace `current`.
 * Newer updatedAt wins; on a tie the lexicographically greater deviceId wins,
 * so every device resolves the conflict the same way.
 */
export function isNewer(candidate: BaseRecord, current: BaseRecord): boolean {
  if (candidate.updatedAt !== current.updatedAt) return candidate.updatedAt > current.updatedAt;
  return candidate.deviceId > current.deviceId;
}

/** Strictly increasing timestamp for a record update, even if the clock did not move. */
export function nextTimestamp(previous: number | undefined, now = Date.now()): number {
  return previous !== undefined && now <= previous ? previous + 1 : now;
}

export function isBaseRecord(value: unknown): value is BaseRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    typeof r.createdAt === 'number' &&
    typeof r.updatedAt === 'number' &&
    (r.deletedAt === null || typeof r.deletedAt === 'number') &&
    typeof r.deviceId === 'string'
  );
}
