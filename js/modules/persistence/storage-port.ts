/** Versioned, schema-validated key-value storage (guide 8.15). */
import * as z from 'zod';
import { errorContext, logger } from '../core/logger.ts';

export const STORAGE_KEYS = {
  highScores: 'star-eater:v1:high-scores',
  settings: 'star-eater:v1:settings',
  meta: 'star-eater:v1:meta',
  pendingRuns: 'star-eater:v1:pending-runs',
  hangar: 'star-eater:v1:hangar',
  /** Per account on this device: sync progress with the cloud, or keep it local. */
  cloudSync: 'star-eater:v1:cloud-sync',
  /** The signed-in account's ship colours, cached so the ship is drawn without a request. */
  shipLook: 'star-eater:v1:ship-look',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

export interface StoragePort {
  read<T>(key: StorageKey, schema: z.ZodType<T>): T | null;
  write(key: StorageKey, value: unknown): void;
}

export interface RawStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const envelope = z.object({ v: z.literal(1), data: z.unknown() });

export class MemoryStore implements RawStore {
  readonly #map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.#map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.#map.set(key, value);
  }
}

/** Storage over a raw store; falls back to memory when the store throws. */
export class VersionedStorage implements StoragePort {
  #store: RawStore;

  constructor(store: RawStore) {
    this.#store = store;
  }

  read<T>(key: StorageKey, schema: z.ZodType<T>): T | null {
    let raw: string | null;
    try {
      raw = this.#store.getItem(key);
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      logger.warning('storage.readFailed', { key, ...errorContext(error) });
      this.#store = new MemoryStore();
      return null;
    }
    if (raw === null) return null;
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      logger.warning('storage.corrupt', { key, ...errorContext(error) });
      return null;
    }
    const wrapped = envelope.safeParse(json);
    const parsed = wrapped.success ? schema.safeParse(wrapped.data.data) : null;
    if (parsed?.success !== true) {
      logger.warning('storage.invalid', { key });
      return null;
    }
    return parsed.data;
  }

  write(key: StorageKey, value: unknown): void {
    const text = JSON.stringify({ v: 1, data: value });
    try {
      this.#store.setItem(key, text);
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      logger.warning('storage.writeFailed', { key, ...errorContext(error) });
      this.#store = new MemoryStore();
      this.#store.setItem(key, text);
    }
  }
}

/** Browser storage, or memory when localStorage is unavailable. */
export function browserStorage(): StoragePort {
  try {
    return new VersionedStorage(globalThis.localStorage);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('storage.unavailable', errorContext(error));
    return new VersionedStorage(new MemoryStore());
  }
}
