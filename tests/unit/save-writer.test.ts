import { describe, expect, it } from 'vitest';
import type { Right } from '../../shared/accounts-contract.ts';
import type { RunTicket } from '../../shared/leaderboard-contract.ts';
import type { SaveList, SaveSlot, SaveSummary, SaveWrite, TokenGain, TokenPurse } from '../../shared/progress-contract.ts';
import { AccountsError, ApiTransport } from '../../js/modules/accounts/api-transport.ts';
import { ProgressApi } from '../../js/modules/accounts/progress-api.ts';
import type { SavePoint } from '../../js/modules/app/game-session.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { SaveWriter, type SaveState } from '../../js/modules/saves/save-writer.ts';
import type { GameMode } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';
import { logRecords } from '../setup.ts';

const TICKET: RunTicket = { runId: '00000000-0000-4000-8000-000000000001', seed: 9, mode: 'campaign', issuedAt: 0, expiresAt: 1 };
const PILOT: Right[] = ['campaignAutosave'];
const ACE: Right[] = ['campaignAutosave', 'endlessAutosave', 'saveTokens'];
const NONE: TokenPurse = { save: 0, load: 0, pilot: 0 };

const point = (mode: GameMode = 'campaign'): SavePoint => ({ ticket: { ...TICKET, mode }, snapshot: captureRun(newWorld({ mode })) });

const summary = (slot: SaveSlot, revision: number): SaveSummary => ({
  slot,
  mode: slot === 'auto-endless' ? 'endless' : 'campaign',
  revision,
  format: 2,
  gameVer: '0.54.4',
  level: 1,
  score: 0,
  savedAt: 0,
});

/** The Worker's slots: a write is refused unless it names the stored revision. */
class FakeProgress extends ProgressApi {
  readonly writes: { slot: SaveSlot; revision: number }[] = [];
  readonly gains: TokenGain[] = [];
  readonly stored = new Map<SaveSlot, number>();
  failWrites: AccountsError | null = null;
  failSaves: AccountsError | null = null;
  failGains: AccountsError | null = null;
  tokens: TokenPurse = { save: 1, load: 2, pilot: 0 };

  constructor() {
    super(new ApiTransport('https://api.example', () => Promise.reject(new TypeError('no network in this test'))));
  }

  override saves(): Promise<SaveList> {
    if (this.failSaves !== null) return Promise.reject(this.failSaves);
    return Promise.resolve({ saves: [...this.stored].map(([slot, revision]) => summary(slot, revision)), tokens: this.tokens });
  }

  override writeSave(slot: SaveSlot, save: SaveWrite): Promise<number> {
    this.writes.push({ slot, revision: save.revision });
    if (this.failWrites !== null) return Promise.reject(this.failWrites);
    const current = this.stored.get(slot) ?? 0;
    if (save.revision !== current) return Promise.reject(new AccountsError('conflict'));
    this.stored.set(slot, current + 1);
    return Promise.resolve(current + 1);
  }

  override gainToken(gain: TokenGain): Promise<TokenPurse> {
    this.gains.push(gain);
    return this.failGains === null ? Promise.resolve({ save: 2, load: 2, pilot: 0 }) : Promise.reject(this.failGains);
  }
}

function writer(rights: Right[]): { api: FakeProgress; saves: SaveWriter; heard: SaveState[] } {
  const api = new FakeProgress();
  const saves = new SaveWriter(api, () => rights);
  const heard: SaveState[] = [];
  saves.onChange((state) => heard.push(state));
  return { api, saves, heard };
}

const events = (): string[] => logRecords.map((r) => r.event);

describe('autosave', () => {
  it('writes the campaign slot, raises the revision and publishes the new slots', async () => {
    const { api, saves, heard } = writer(PILOT);
    await saves.autosave(point());
    await saves.autosave(point());
    expect(api.writes).toEqual([{ slot: 'auto-campaign', revision: 0 }, { slot: 'auto-campaign', revision: 1 }]);
    expect(heard.at(-1)?.saves.map((s) => [s.slot, s.revision])).toEqual([['auto-campaign', 2]]);
  });

  it('writes nothing for a slot the account may not use', async () => {
    const signedOut = writer([]);
    await signedOut.saves.autosave(point());
    const pilot = writer(PILOT);
    await pilot.saves.autosave(point('endless'));
    expect([...signedOut.api.writes, ...pilot.api.writes]).toEqual([]);
  });

  it('writes the Endless slot for an Ace', async () => {
    const { api, saves } = writer(ACE);
    await saves.autosave(point('endless'));
    expect(api.stored.get('auto-endless')).toBe(1);
  });

  it('refreshes and writes once more when another device saved first', async () => {
    const { api, saves } = writer(PILOT);
    api.stored.set('auto-campaign', 4);
    await saves.autosave(point());
    expect(api.writes.map((w) => w.revision)).toEqual([0, 4]);
    expect(api.stored.get('auto-campaign')).toBe(5);
    expect(events()).not.toContain('autosave.failed');
  });

  it('logs a second conflict and gives up instead of looping', async () => {
    const { api, saves } = writer(PILOT);
    api.failWrites = new AccountsError('conflict');
    await expect(saves.autosave(point())).resolves.toBeUndefined();
    expect(api.writes).toHaveLength(2);
    expect(events()).toContain('autosave.retryFailed');
  });

  it('logs a failure that is no conflict without trying again', async () => {
    const { api, saves } = writer(PILOT);
    api.failWrites = new AccountsError('offline');
    await expect(saves.autosave(point())).resolves.toBeUndefined();
    expect(api.writes).toHaveLength(1);
    expect(events()).toEqual(['autosave.failed']);
  });
});

describe('manual saves and tokens', () => {
  it('writes a manual slot for an Ace and refuses any other use', async () => {
    const { api, saves } = writer(ACE);
    await saves.saveManual(point(), 'manual-1');
    expect(api.stored.get('manual-1')).toBe(1);
    await expect(saves.saveManual(point(), 'auto-campaign')).rejects.toThrow(RangeError);
    await expect(writer(PILOT).saves.saveManual(point(), 'manual-1')).rejects.toThrow(RangeError);
  });

  it('reports a manual conflict to the player and never retries it', async () => {
    const { api, saves } = writer(ACE);
    api.stored.set('manual-1', 3);
    await expect(saves.saveManual(point(), 'manual-1')).rejects.toMatchObject({ code: 'conflict' });
    expect(api.writes).toHaveLength(1);
  });

  it('replaces the token count with the answer of the server', async () => {
    const { api, saves } = writer(ACE);
    await saves.gainToken(point(), 'save', 190.9);
    expect(api.gains).toEqual([{ runId: TICKET.runId, mode: 'campaign', kind: 'save', playS: 190 }]);
    expect(saves.state.tokens).toEqual({ save: 2, load: 2, pilot: 0 });
  });

  it('keeps the count and logs when a token report fails, and reports none below Ace', async () => {
    const { api, saves } = writer(ACE);
    await saves.refresh();
    api.failGains = new AccountsError('offline');
    await saves.gainToken(point(), 'load', 10);
    expect(saves.state.tokens).toEqual({ save: 1, load: 2, pilot: 0 });
    expect(events()).toEqual(['token.gainFailed']);
    const pilot = writer(PILOT);
    await pilot.saves.gainToken(point(), 'save', 10);
    expect(pilot.api.gains).toEqual([]);
  });
});

describe('refresh', () => {
  it('shows only the slots the account may use', async () => {
    const { api, saves } = writer(PILOT);
    api.stored.set('auto-campaign', 1);
    api.stored.set('manual-2', 1);
    expect((await saves.refresh()).saves.map((s) => s.slot)).toEqual(['auto-campaign']);
  });

  it('empties the slots at sign-out and forgets their revisions', async () => {
    const api = new FakeProgress();
    let rights = ACE;
    const saves = new SaveWriter(api, () => rights);
    api.stored.set('auto-campaign', 6);
    await saves.refresh();
    rights = [];
    expect(await saves.refresh()).toEqual({ saves: [], tokens: NONE });
    rights = ACE;
    api.failSaves = new AccountsError('offline');
    await saves.autosave(point());
    expect(api.writes[0]?.revision).toBe(0);
  });
});
