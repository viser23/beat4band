import type { Database, RecordStore, WriteBatch } from './db';
import { isNewer, newId, nextTimestamp, type BaseRecord } from './record';

/** Fields a caller provides when creating or updating a record. */
export type Draft<T extends BaseRecord> = Omit<T, keyof BaseRecord> & Partial<Pick<BaseRecord, 'id'>>;

export interface MergeReport {
  added: number;
  updated: number;
  unchanged: number;
}

export type ChangeListener = (store: RecordStore) => void;

/**
 * CRUD with logical deletion and last-writer-wins merge for one record store.
 * Every write stamps `updatedAt` (strictly increasing) and the local deviceId.
 */
export class Repository<T extends BaseRecord> {
  constructor(
    private readonly db: Database,
    readonly store: RecordStore,
    private readonly deviceId: () => string,
    private readonly onChange: ChangeListener = () => {},
  ) {}

  /** Non-deleted records unless `includeDeleted`. */
  async list(includeDeleted = false): Promise<T[]> {
    const all = await this.db.getAll<T>(this.store);
    return includeDeleted ? all : all.filter((r) => r.deletedAt === null);
  }

  async listByIndex(index: string, key: string, includeDeleted = false): Promise<T[]> {
    const all = await this.db.getAllByIndex<T>(this.store, index, key);
    return includeDeleted ? all : all.filter((r) => r.deletedAt === null);
  }

  /** Returns the record even if deleted; callers check `deletedAt`. */
  get(id: string): Promise<T | undefined> {
    return this.db.get<T>(this.store, id);
  }

  /** Creates (no id or unknown id) or updates a record. */
  async save(draft: Draft<T>): Promise<T> {
    const existing = draft.id ? await this.get(draft.id) : undefined;
    const now = Date.now();
    const record = {
      ...existing,
      ...draft,
      id: draft.id ?? newId(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: nextTimestamp(existing?.updatedAt, now),
      deletedAt: existing?.deletedAt ?? null,
      deviceId: this.deviceId(),
    } as T;
    await this.db.put(this.store, record);
    this.onChange(this.store);
    return record;
  }

  /** Logical delete. Returns the deleted record (for undo), or undefined. */
  async remove(id: string): Promise<T | undefined> {
    return this.setDeleted(id, true);
  }

  /** Undoes a logical delete. */
  async restore(id: string): Promise<T | undefined> {
    return this.setDeleted(id, false);
  }

  /** Records changed after `timestamp` (including deletions). */
  async changedSince(timestamp: number): Promise<T[]> {
    return (await this.list(true)).filter((r) => r.updatedAt > timestamp);
  }

  /** Computes the writes needed to merge `incoming` (last-writer-wins). */
  async planMerge(incoming: T[]): Promise<{ batch: WriteBatch; report: MergeReport }> {
    const report: MergeReport = { added: 0, updated: 0, unchanged: 0 };
    const current = new Map((await this.list(true)).map((r) => [r.id, r]));
    const values: T[] = [];
    for (const record of incoming) {
      const existing = current.get(record.id);
      if (!existing) report.added++;
      else if (isNewer(record, existing)) report.updated++;
      else {
        report.unchanged++;
        continue;
      }
      values.push(record);
      current.set(record.id, record);
    }
    return { batch: { store: this.store, values }, report };
  }

  /** Merges records from a backup or another device. */
  async merge(incoming: T[]): Promise<MergeReport> {
    const { batch, report } = await this.planMerge(incoming);
    if (batch.values.length) {
      await this.db.putAll([batch]);
      this.onChange(this.store);
    }
    return report;
  }

  private async setDeleted(id: string, deleted: boolean): Promise<T | undefined> {
    const existing = await this.get(id);
    if (!existing) return undefined;
    const updatedAt = nextTimestamp(existing.updatedAt);
    const record = { ...existing, deletedAt: deleted ? updatedAt : null, updatedAt, deviceId: this.deviceId() };
    await this.db.put(this.store, record);
    this.onChange(this.store);
    return record;
  }
}
