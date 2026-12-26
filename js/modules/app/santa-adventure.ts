/**
 * Santa Adventure on this device (docs/events/santa-season-2026.md). The
 * server keeps the run, the lives and the Presents; this begins a visit and
 * reports every change. Reports go one at a time and always carry the latest
 * state, so a slow or broken connection only delays them.
 */
import type { SantaAnswer, SantaReport, SantaStart, SantaStatus } from '../../../shared/santa-contract.ts';
import { AccountsError, type AccountsErrorCode } from '../accounts/api-transport.ts';
import type { SantaApi } from '../accounts/santa-api.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { SantaEntry } from '../santa/santa-season.ts';
import { runSnapshotSchema, SNAPSHOT_FORMAT, snapshotFormatSchema, type RunSnapshot } from '../saves/run-snapshot.ts';
import type { World } from '../world/types.ts';
import type { GameSession, SantaOptions } from './game-session.ts';
import { GAME_VERSION } from './game-version.ts';

export type SantaVisit = Pick<SantaOptions, 'ticket' | 'entry' | 'snapshot'>;

/** Refusals that end a visit: another device took over, the event ended, or the account may not play. */
const FINAL: readonly AccountsErrorCode[] = ['conflict', 'notFound', 'forbidden', 'unauthorized'];

export interface SantaAdventureOptions {
  readonly api: Pick<SantaApi, 'status' | 'start' | 'report' | 'gainNickToken'>;
  readonly session: () => Pick<GameSession, 'setSantaSeason' | 'addSantaLives'>;
  /** The server no longer takes this visit. */
  readonly ended: (code: AccountsErrorCode) => void;
}

export class SantaAdventure {
  readonly #o: SantaAdventureOptions;
  #world: World | null = null;
  #runId = '';
  #save: SantaReport['save'] = null;
  #dirty = false;
  #sending: Promise<void> | null = null;
  /** New lives that came after the run had ended here. */
  #owed = 0;

  constructor(options: SantaAdventureOptions) {
    this.#o = options;
  }

  status(): Promise<SantaStatus> {
    return this.#o.api.status();
  }

  /** Begin a visit: the server's values, and the run where it was left. */
  async begin(): Promise<SantaVisit> {
    await this.settle();
    const start = await this.#o.api.start();
    this.#world = null;
    this.#runId = start.ticket.runId;
    this.#save = null;
    this.#dirty = false;
    this.#owed = 0;
    const entry: SantaEntry = { ...start.season, lives: start.lives, presents: start.presents };
    return { ticket: start.ticket, entry, snapshot: readSave(start.save) };
  }

  /** Follow the run in `world` until the returned function is called. */
  attach(world: World): () => void {
    this.#world = world;
    const tell = (): void => {
      this.#report();
    };
    const offs = [
      world.events.on('collectable:collected', (e) => {
        if (e.kind === 'present') tell();
      }),
      world.events.on('player:hit', tell),
      world.events.on('player:lifeGained', tell),
      world.events.on('game:over', tell),
      world.events.on('nickToken:collected', () => {
        detach(this.#nickToken(), 'santa.nickTokenRejected');
      }),
    ];
    return () => {
      // The world stays: what it says last may still have to be sent.
      for (const off of offs) off();
    };
  }

  /** A level begins: the place to go on from. */
  level(snapshot: RunSnapshot): void {
    this.#save = { format: SNAPSHOT_FORMAT, gameVer: GAME_VERSION, data: JSON.stringify(snapshot) };
    this.#report();
  }

  /** Send what is still waiting; true when the server has everything. */
  async settle(): Promise<boolean> {
    if (this.#dirty) this.#send();
    await this.#sending;
    return !this.#dirty;
  }

  #report(): void {
    this.#dirty = true;
    this.#send();
  }

  #send(): void {
    if (this.#sending !== null) return;
    this.#sending = this.#drain().finally(() => {
      this.#sending = null;
    });
    detach(this.#sending, 'santa.reportRejected');
  }

  async #drain(): Promise<void> {
    while (this.#dirty) {
      const world = this.#world;
      if (world === null) return;
      const save = this.#save;
      const lives = Math.max(0, Math.min(world.config.rules.player.maxLives, world.player.lives + this.#owed));
      const report: SantaReport = { runId: this.#runId, presents: world.run.score, lives, level: world.run.level, save };
      this.#dirty = false;
      try {
        this.#take(await this.#o.api.report(report), lives);
        if (this.#save === save) this.#save = null;
      } catch (error) {
        if (!(error instanceof AccountsError)) throw error;
        logger.warning('santa.reportFailed', errorContext(error));
        if (FINAL.includes(error.code)) {
          this.#o.ended(error.code);
          return;
        }
        // The next change, or the end of the run, sends it again.
        this.#dirty = true;
        return;
      }
    }
  }

  #take(answer: SantaAnswer, reported: number): void {
    const session = this.#o.session();
    session.setSantaSeason(answer.season);
    if (answer.newLives === null) return;
    // What was lost or found since the report stays lost or found.
    const gained = answer.newLives - reported;
    if (gained === 0) return;
    if (!session.addSantaLives(gained)) this.#owed += gained;
    this.#dirty = true;
  }

  async #nickToken(): Promise<void> {
    try {
      await this.#o.api.gainNickToken(this.#runId);
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.warning('santa.nickTokenFailed', errorContext(error));
    }
  }
}

/** The stored run, or null for a new one; a save this version cannot read starts over with the lives and Presents kept. */
function readSave(save: SantaStart['save']): RunSnapshot | null {
  if (save === null) return null;
  if (!snapshotFormatSchema.safeParse(save.format).success) {
    logger.warning('santa.unknownFormat', { format: save.format });
    return null;
  }
  const parsed = runSnapshotSchema.safeParse(JSON.parse(save.data));
  if (parsed.success) return parsed.data;
  logger.warning('santa.invalidSnapshot', { issues: parsed.error.issues.length });
  return null;
}
