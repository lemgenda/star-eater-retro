/**
 * The difficulty of Survival that admins published
 * (shared/difficulty-settings.ts). The last one seen stays on this device, so
 * it holds offline too. A run under way takes a new one from its next level.
 */
import {
  currentDifficultySchema,
  DIFFICULTY_KEYS,
  difficultySettingsSchema,
  type DifficultyKey,
  type DifficultyNumbers,
  type DifficultySettings,
} from '../../../shared/difficulty-settings.ts';
import { versionListSchema, type SavedVersion } from '../../../shared/version-list.ts';
import { AccountsError, type ApiTransport } from '../accounts/api-transport.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import type { World } from '../world/types.ts';
import { difficultyFileSchema, type DifficultyRules } from './difficulty-schema.ts';
import { onLevelWon } from '../progression/level-end.ts';

type Transport = Pick<ApiTransport, 'request'>;

/** The end of the address that starts the game with the settings under test of the panel. */
export const DIFFICULTY_TEST_HASH = '#difficulty-test';

const isGroup = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** The group in `rules` that holds the number of `key`, and its name there. */
function placeOf(rules: unknown, key: DifficultyKey): readonly [Record<string, unknown>, string] {
  const path = key.split('.');
  const name = path.pop() ?? '';
  let group = rules;
  for (const step of path) group = isGroup(group) ? group[step] : undefined;
  if (!isGroup(group) || !(name in group)) throw new RangeError(`data/difficulty.json has no ${key}`);
  return [group, name];
}

/** The numbers of `rules` that can be published. */
export function numbersOf(rules: DifficultyRules): DifficultyNumbers {
  return Object.fromEntries(
    DIFFICULTY_KEYS.map((key) => {
      const [group, name] = placeOf(rules, key);
      return [key, Number(group[name])];
    }),
  ) as DifficultyNumbers;
}

/** `rules` with published numbers in their place; all others stay. */
export function withNumbers(rules: DifficultyRules, numbers: DifficultyNumbers): DifficultyRules {
  const changed: unknown = structuredClone(rules);
  for (const key of DIFFICULTY_KEYS) {
    const [group, name] = placeOf(changed, key);
    group[name] = numbers[key];
  }
  return difficultyFileSchema.parse(changed);
}

export interface PublishedDifficultyOptions {
  /** The rules in the game's own file. */
  readonly own: DifficultyRules;
  /** Null when the site has no server. */
  readonly transport: Transport | null;
  readonly storage: StoragePort;
  /** The page was opened from the panel to try its settings. */
  readonly test: boolean;
}

export class PublishedDifficulty {
  readonly #o: PublishedDifficultyOptions;
  #rules: DifficultyRules;
  /** The settings under test; null outside a test. */
  readonly #tested: DifficultyRules | null;

  constructor(options: PublishedDifficultyOptions) {
    this.#o = options;
    this.#rules = this.#stored();
    const tested = options.test ? options.storage.read(STORAGE_KEYS.difficultyTest, difficultySettingsSchema) : null;
    this.#tested = tested === null ? null : { ...withNumbers(options.own, tested.numbers), active: true };
  }

  get rules(): DifficultyRules {
    return this.#rules;
  }

  get tested(): DifficultyRules | null {
    return this.#tested;
  }

  /** Ask the server. Nothing is asked while the levels do not follow the player. */
  async refresh(): Promise<void> {
    const { own, transport, storage } = this.#o;
    if (!own.active || transport === null) return;
    try {
      storage.write(STORAGE_KEYS.difficulty, await transport.request('/difficulty', currentDifficultySchema));
      this.#rules = this.#stored();
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.warning('difficulty.fetchFailed', errorContext(error));
    }
  }

  /** Hand what is published to a run of Survival, before each of its next levels. */
  attach(world: World): () => void {
    if (world.run.santa !== null || world.config.difficulty === this.#tested) return () => undefined;
    return onLevelWon(world.events, () => {
      detach(this.#hand(world), 'difficulty.refreshRejected');
    });
  }

  async #hand(world: World): Promise<void> {
    if (world.run.mode !== 'endless') return;
    await this.refresh();
    if (this.#rules !== world.config.difficulty) world.nextDifficulty = this.#rules;
  }

  #stored(): DifficultyRules {
    const settings = this.#o.storage.read(STORAGE_KEYS.difficulty, currentDifficultySchema)?.settings ?? null;
    return settings === null ? this.#o.own : withNumbers(this.#o.own, settings.numbers);
  }
}

/** The admin's side: publish settings for every player, see the log, and go back. */
export class DifficultyApi {
  readonly #t: Transport;

  constructor(transport: Transport) {
    this.#t = transport;
  }

  /** What players have; null is the game's own file. */
  async current(): Promise<DifficultySettings | null> {
    return (await this.#t.request('/difficulty', currentDifficultySchema)).settings;
  }

  async versions(): Promise<SavedVersion[]> {
    return (await this.#t.request('/admin/difficulty', versionListSchema)).versions;
  }

  /** Null goes back to the game's own file. */
  async save(settings: DifficultySettings | null): Promise<SavedVersion[]> {
    return (await this.#t.request('/admin/difficulty', versionListSchema, { settings })).versions;
  }

  async restore(id: number): Promise<SavedVersion[]> {
    return (await this.#t.request(`/admin/difficulty/${String(id)}/restore`, versionListSchema, {})).versions;
  }
}
