import { beforeEach, describe, expect, it } from 'vitest';
import { errorResponseSchema, runTicketSchema, submitResultSchema } from '../../../shared/leaderboard-contract.ts';
import { emptyProgress, progressSchema, resumeSchema, saveListSchema, type SaveWrite, type TokenKind } from '../../../shared/progress-contract.ts';
import { profileSchema } from '../../../shared/accounts-contract.ts';
import { validRun } from '../../../tests/helpers/runs.ts';
import { harness, type Harness } from './helpers/account-harness.ts';

let h: Harness;

const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const one = (query: string): unknown => h.db.raw.exec(query)[0]?.values[0]?.[0];

async function newRun(mode: 'campaign' | 'endless' = 'campaign'): Promise<string> {
  return runTicketSchema.parse(await (await h.call('POST', '/runs', { mode })).json()).runId;
}

/** A save at the start of level 16, after the first boss, 300 s into the run. */
function saveBody(runId: string, revision = 0): SaveWrite {
  return {
    runId,
    revision,
    format: 1,
    gameVer: '0.21.0',
    facts: { mode: 'campaign', level: 16, score: 8_000, bosses: 1, durationS: 300, continues: 0 },
    data: '{"level":16}',
  };
}

beforeEach(async () => {
  h = await harness();
  await h.signUp('pilot@example.com', 'Pilot');
});

describe('cloud progress', () => {
  it('merges devices and never lowers a value', async () => {
    const first = emptyProgress();
    first.hangar.counters.blasterShots = 500;
    first.hangar.badges = ['blaster-1'];
    first.meta.bestLevel = 20;
    expect((await h.call('POST', '/me/progress', first)).status).toBe(200);
    const second = emptyProgress();
    second.hangar.counters.ionPulses = 7;
    second.hangar.ship.hullMax = 30;
    second.meta.bestLevel = 12;
    const merged = progressSchema.parse(await (await h.call('POST', '/me/progress', second)).json());
    expect(merged.hangar.counters).toMatchObject({ blasterShots: 500, ionPulses: 7 });
    expect(merged.hangar.ship.hullMax).toBe(30);
    expect(merged.meta.bestLevel).toBe(20);
    expect(progressSchema.parse(await (await h.call('GET', '/me/progress')).json())).toEqual(merged);
  });

  it('keeps the ship components and the Alien Laser, also beside a game that sends none', async () => {
    const progress = emptyProgress();
    progress.hangar.components.armourPlating = 3;
    progress.hangar.alienLaser = true;
    await h.call('POST', '/me/progress', progress);
    const older = Object.fromEntries(Object.entries(emptyProgress().hangar).filter(([key]) => key !== 'components' && key !== 'alienLaser'));
    const merged = progressSchema.parse(await (await h.call('POST', '/me/progress', { hangar: older, meta: emptyProgress().meta })).json());
    expect(merged.hangar).toMatchObject({ alienLaser: true, components: { armourPlating: 3, energyCell: 0 } });
    progress.hangar.components.armourPlating = 11;
    expect((await h.call('POST', '/me/progress', progress)).status).toBe(400);
  });

  it('makes the account an Ace once Endless is unlocked', async () => {
    const progress = emptyProgress();
    progress.meta.endlessUnlocked = true;
    await h.call('POST', '/me/progress', progress);
    expect(one("SELECT endless_unlocked FROM users WHERE nickname = 'Pilot'")).toBe(1);
  });

  it('refuses ship upgrades above the pool maximum', async () => {
    const progress = emptyProgress();
    progress.hangar.ship.hullMax = 10_000;
    expect((await h.call('POST', '/me/progress', progress)).status).toBe(400);
  });

  it('needs a signed-in account', async () => {
    h.cookie = '';
    expect((await h.call('GET', '/me/progress')).status).toBe(401);
  });
});

describe('a Survival run that goes on from the device', () => {
  const finished = (runId: string, durationS: number) =>
    ({ runId, name: 'Pilot', score: 9_000, level: 80, mode: 'endless', bosses: 5, durationS, assist: false, continues: 1, victory: false });
  const ticket = async (body: object): Promise<string> => runTicketSchema.parse(await (await h.call('POST', '/runs', body)).json()).runId;

  it('counts the time of its earlier tickets, so its score is accepted', async () => {
    await newRun('endless');
    h.deps.clock += 600_000;
    const plain = await ticket({ mode: 'endless' });
    const credited = await ticket({ mode: 'endless', playedS: 500 });
    h.deps.clock += 60_000;
    expect(await errorOf(await h.call('POST', '/scores', finished(plain, 550)))).toBe('implausible');
    expect((await h.call('POST', '/scores', finished(credited, 550))).status).toBe(201);
  });

  it('credits no more than the tickets prove', async () => {
    await newRun('endless');
    h.deps.clock += 100_000;
    const id = await ticket({ mode: 'endless', playedS: 5_000 });
    expect(one(`SELECT credit_s FROM runs WHERE id = '${id}'`)).toBe(100);
  });
});

describe('autosaves', () => {
  it('stores a plausible save, guards the revision and continues it as a new run', async () => {
    const runId = await newRun();
    h.deps.clock += 300_000;
    const first = await h.call('PUT', '/me/saves/auto-campaign', saveBody(runId));
    const firstBody: unknown = await first.json();
    expect(firstBody).toEqual({ revision: 1 });
    expect(await errorOf(await h.call('PUT', '/me/saves/auto-campaign', saveBody(runId)))).toBe('conflict');
    expect((await h.call('PUT', '/me/saves/auto-campaign', saveBody(runId, 1))).status).toBe(200);
    const list = saveListSchema.parse(await (await h.call('GET', '/me/saves')).json());
    expect(list.saves).toMatchObject([{ slot: 'auto-campaign', revision: 2, level: 16, score: 8_000 }]);

    const resumed = resumeSchema.parse(await (await h.call('POST', '/me/saves/auto-campaign/resume')).json());
    expect(resumed.data).toBe('{"level":16}');
    expect(one(`SELECT credit_s FROM runs WHERE id = '${resumed.ticket.runId}'`)).toBe(300);
    // The continued run reports the save's play time plus its own, and one continue.
    h.deps.clock += 60_000;
    const submit = await h.call('POST', '/scores', {
      runId: resumed.ticket.runId,
      name: 'Pilot',
      score: 9_000,
      level: 17,
      mode: 'campaign',
      bosses: 1,
      durationS: 355,
      assist: false,
      continues: 1,
      victory: false,
    });
    expect(submit.status).toBe(201);
    expect(submitResultSchema.parse(await submit.json()).accepted).toBe(true);
    expect(one('SELECT user_id FROM scores') !== null).toBe(true);
  });

  it('rejects a save that claims more play time than the run had', async () => {
    const runId = await newRun();
    h.deps.clock += 60_000;
    expect(await errorOf(await h.call('PUT', '/me/saves/auto-campaign', saveBody(runId)))).toBe('implausible');
  });

  it('rejects continues in a campaign run that loaded no save', async () => {
    const runId = await newRun();
    h.deps.clock += 300_000;
    const body = saveBody(runId);
    expect(await errorOf(await h.call('PUT', '/me/saves/auto-campaign', { ...body, facts: { ...body.facts, continues: 1 } }))).toBe(
      'implausible',
    );
  });

  it('keeps the Endless slot for Aces and runs for their owner', async () => {
    const runId = await newRun('endless');
    h.deps.clock += 300_000;
    const endless = { ...saveBody(runId), facts: { ...saveBody(runId).facts, mode: 'endless' as const } };
    expect((await h.call('PUT', '/me/saves/auto-endless', endless)).status).toBe(403);
    const campaignRun = await newRun();
    h.deps.clock += 300_000;
    await h.call('PUT', '/me/saves/auto-campaign', saveBody(campaignRun));
    const pilotCookie = h.cookie;
    h.cookie = '';
    await h.signUp('other@example.com', 'Other');
    expect((await h.call('PUT', '/me/saves/auto-campaign', saveBody(campaignRun))).status).toBe(403);
    h.cookie = pilotCookie;
  });

  it('answers 404 for an empty slot', async () => {
    expect((await h.call('POST', '/me/saves/auto-campaign/resume')).status).toBe(404);
  });
});

describe('save and load tokens', () => {
  const ace = (): void => {
    h.db.raw.run("UPDATE users SET endless_unlocked = 1 WHERE nickname = 'Pilot'");
  };
  /** An Endless run at the start of level 77: all five campaign bosses count. */
  const manual = (runId: string, revision = 0): SaveWrite => ({
    ...saveBody(runId, revision),
    facts: { ...saveBody(runId).facts, mode: 'endless', level: 77, bosses: 5 },
  });
  const gain = (runId: string, kind: TokenKind, playS: number): Promise<Response> =>
    h.call('POST', '/me/tokens/gain', { runId, mode: 'endless', kind, playS });

  it('gains one token per spawn cooldown of play (190 s for rarity 5) and at most 5', async () => {
    ace();
    const runId = await newRun('endless');
    h.deps.clock += 2000_000;
    expect(await errorOf(await gain(runId, 'save', 100))).toBe('implausible');
    expect((await gain(runId, 'save', 200)).status).toBe(200);
    expect(await errorOf(await gain(runId, 'save', 300))).toBe('implausible');
    for (let i = 0; i < 4; i++) expect((await gain(runId, 'save', 2000)).status).toBe(200);
    expect(await errorOf(await gain(runId, 'save', 2000))).toBe('implausible');
    const list = saveListSchema.parse(await (await h.call('GET', '/me/saves')).json());
    expect(list.tokens).toEqual({ save: 5, load: 0, pilot: 1 });
  });

  it('caps the claimed play time at the ticket time', async () => {
    ace();
    const runId = await newRun('endless');
    h.deps.clock += 100_000;
    expect(await errorOf(await gain(runId, 'load', 5000))).toBe('implausible');
  });

  it('spends a Save Token to write a manual slot and a Load Token to continue it', async () => {
    ace();
    const runId = await newRun('endless');
    h.deps.clock += 400_000;
    expect(await errorOf(await h.call('PUT', '/me/saves/manual-2', manual(runId)))).toBe('noToken');
    await gain(runId, 'save', 400);
    await gain(runId, 'load', 400);
    expect((await h.call('PUT', '/me/saves/manual-2', manual(runId))).status).toBe(200);
    expect(saveListSchema.parse(await (await h.call('GET', '/me/saves')).json()).tokens).toEqual({ save: 0, load: 1, pilot: 1 });
    const resumed = resumeSchema.parse(await (await h.call('POST', '/me/saves/manual-2/resume')).json());
    expect(resumed.ticket.mode).toBe('endless');
    expect(await errorOf(await h.call('POST', '/me/saves/manual-2/resume'))).toBe('noToken');
  });

  it('refunds the Save Token when the slot changed on another device', async () => {
    ace();
    const runId = await newRun('endless');
    h.deps.clock += 800_000;
    for (let i = 0; i < 2; i++) await gain(runId, 'save', 800);
    await h.call('PUT', '/me/saves/manual-1', manual(runId));
    expect(await errorOf(await h.call('PUT', '/me/saves/manual-1', manual(runId, 0)))).toBe('conflict');
    expect(saveListSchema.parse(await (await h.call('GET', '/me/saves')).json()).tokens.save).toBe(1);
  });

  it('keeps manual slots and tokens for Aces', async () => {
    const runId = await newRun('endless');
    h.deps.clock += 400_000;
    expect((await gain(runId, 'save', 400)).status).toBe(403);
    expect((await gain(runId, 'load', 400)).status).toBe(403);
    expect(saveListSchema.parse(await (await h.call('GET', '/me/saves')).json()).tokens).toEqual({ save: 0, load: 0, pilot: 1 });
  });
});

describe('the Pilot Change Token', () => {
  const held = async (): Promise<number> => saveListSchema.parse(await (await h.call('GET', '/me/saves')).json()).tokens.pilot;
  const gain = (runId: string, mode: 'campaign' | 'endless', playS: number): Promise<Response> =>
    h.call('POST', '/me/tokens/gain', { runId, mode, kind: 'pilot', playS });

  it('is given to every account once', async () => {
    expect(await held()).toBe(1);
    const { tokens } = profileSchema.parse(await (await h.call('GET', '/me/profile')).json());
    expect(tokens).toEqual({ save: 0, load: 0, nickname: 1, pilot: 1 });
  });

  it('is gained in a run of either mode after a full cooldown, by any player who has none', async () => {
    for (const mode of ['campaign', 'endless'] as const) {
      h.db.raw.run('UPDATE profiles SET pilot_tokens = 0');
      const runId = await newRun(mode);
      h.deps.clock += 3600_000;
      expect(await errorOf(await gain(runId, mode, 552))).toBe('implausible');
      expect((await gain(runId, mode, 553)).status).toBe(200);
      expect(await held()).toBe(1);
      // One is the most an account keeps.
      expect(await errorOf(await gain(runId, mode, 3600))).toBe('implausible');
      expect(await held()).toBe(1);
    }
  });
});

describe('Survival needs an account', () => {
  const start = (mode: 'campaign' | 'endless'): Promise<Response> => h.call('POST', '/runs', { mode });

  it('refuses a Survival run without a session, and still issues campaign runs', async () => {
    h.cookie = '';
    const refused = await start('endless');
    expect(refused.status).toBe(401);
    expect(await errorOf(refused)).toBe('unauthorized');
    expect((await start('campaign')).status).toBe(201);
    expect(one('SELECT COUNT(*) FROM runs')).toBe(1);
  });

  it('gives a player who has not finished the campaign a run bound to the account', async () => {
    const runId = await newRun('endless');
    expect(one(`SELECT user_id FROM runs WHERE id = '${runId}'`)).toBe(one("SELECT id FROM users WHERE nickname = 'Pilot'"));
    const campaign = await newRun('campaign');
    expect(one(`SELECT user_id FROM runs WHERE id = '${campaign}'`)).toBeNull();
  });

  it('takes the score of a campaign run that went on into Survival only with a session', async () => {
    const runId = await newRun('campaign');
    h.deps.clock += 3 * 3_600_000;
    const run = validRun({ runId, mode: 'campaign', level: 77, bosses: 5, score: 1000, durationS: 10_000 });
    const { cookie } = h;
    h.cookie = '';
    expect((await h.call('POST', '/scores', run)).status).toBe(401);
    h.cookie = cookie;
    expect((await h.call('POST', '/scores', run)).status).toBe(201);
  });
});
