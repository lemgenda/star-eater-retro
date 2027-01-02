/** What the start screen answers becomes a run: the name, the rights, the ship, and what happens when nothing can begin. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StartForm, RunStarterOptions } from '../../js/modules/app/run-starter.ts';
import { RunStarter } from '../../js/modules/app/run-starter.ts';
import { logger } from '../../js/modules/core/logger.ts';
import type { Admiral } from '../../js/modules/lemnet/lemnet-state.ts';
import { RULE_ADMIRAL } from '../../js/modules/lemnet/rule-admiral.ts';
import { defaultSettings, type Settings } from '../../js/modules/persistence/settings.ts';
import { saveEndlessRun } from '../../js/modules/endless/endless-run.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { newWorld } from '../helpers/world.ts';

let settings: Settings;
let form: StartForm;
let log: string[];
const warp = { enabled: false };

beforeEach(() => {
  settings = defaultSettings();
  form = { name: 'ACE', locked: false, assist: false };
  log = [];
  warp.enabled = false;
});

/** Stands for the trained Admiral; only who it is counts here. */
const TRAINED: Admiral = { ...RULE_ADMIRAL, trained: true };

const note = (word: string) => (): void => {
  log.push(word);
};

function starter(over: Partial<RunStarterOptions> = {}) {
  const start = vi.fn<RunStarterOptions['session']['start']>(() => Promise.resolve());
  const resumeFrom = vi.fn<RunStarterOptions['session']['resumeFrom']>();
  const startLemnet = vi.fn<RunStarterOptions['session']['startLemnet']>();
  const runs = new RunStarter({
    dev: { invincible: false, startLevel: null },
    storage: new VersionedStorage(new MemoryStore()),
    session: { start, resumeFrom, startLemnet },
    settings: () => settings,
    changeSettings: (next) => {
      settings = next;
    },
    admin: () => false,
    testsDifficulty: () => false,
    testShip: { level: null },
    form: () => form,
    fallbackName: () => 'PILOT0001',
    ready: (name) => log.push(`ready ${name}`),
    warp,
    admiral: () => Promise.resolve(TRAINED),
    cloud: () => null,
    santa: { start: () => Promise.resolve(true), refused: note('santa refused') },
    scenes: { show: () => Promise.resolve(false) },
    problem: (message) => log.push(`problem ${message}`),
    resumeFailed: () => 'not there',
    backToStart: () => {
      log.push('start screen');
      return Promise.resolve();
    },
    trialFlying: note('trial'),
    introduced: note('introduced'),
    ...over,
  });
  return { runs, start, resumeFrom, startLemnet };
}

describe('LemNet', () => {
  it('starts without a saved game and without level jumps', async () => {
    settings = { ...settings, adminPlay: { ...settings.adminPlay, warp: true, indestructible: true } };
    const { runs, start, startLemnet } = starter({ admin: () => true });
    await runs.play('lemnet');
    expect(start).not.toHaveBeenCalled();
    expect(warp.enabled).toBe(false);
    expect(startLemnet.mock.calls[0]?.[0]).toMatchObject({ name: 'ACE', options: { invincible: true } });
    expect(startLemnet.mock.calls[0]?.[0].options.warp).toBeUndefined();
  });

  it('is played against the trained Admiral', async () => {
    const { runs, startLemnet } = starter({ admin: () => true });
    await runs.play('lemnet');
    expect(startLemnet.mock.calls[0]?.[1]).toBe(TRAINED);
  });

  it('begins with the fixed rules when the trained Admiral does not arrive, and says so in the log', async () => {
    const warning = vi.spyOn(logger, 'warning').mockImplementation(() => undefined);
    const { runs, startLemnet } = starter({ admin: () => true, admiral: () => Promise.reject(new TypeError('offline')) });
    await runs.play('lemnet');
    expect(startLemnet).toHaveBeenCalledOnce();
    expect(startLemnet.mock.calls[0]?.[1]).toBeUndefined();
    expect(warning).toHaveBeenCalledWith('lemnet.admiralFallback', expect.anything());
    warning.mockRestore();
  });

  it('does not fetch the Admiral for any other game', async () => {
    const admiral = vi.fn(() => Promise.resolve(TRAINED));
    await starter({ admin: () => true, admiral }).runs.play('campaign');
    expect(admiral).not.toHaveBeenCalled();
  });
});

describe('a new game', () => {
  it('takes the name and the help from the start screen and keeps them', async () => {
    form = { name: 'ACE', locked: false, assist: true };
    const { runs, start } = starter({ scenes: { show: () => Promise.resolve(true) } });
    await runs.play('campaign');
    expect(start.mock.calls[0]?.[0]).toMatchObject({ mode: 'campaign', name: 'ACE', assist: true });
    expect(settings).toMatchObject({ playerName: 'ACE', assist: true });
    expect(log).toEqual(['ready ACE', 'introduced']);
  });

  it('gives a name to a player without one, and keeps none', async () => {
    form = { ...form, name: '' };
    settings = { ...settings, playerName: 'OLD' };
    const { runs, start } = starter();
    await runs.play('campaign');
    expect(start.mock.calls[0]?.[0].name).toBe('PILOT0001');
    expect(settings.playerName).toBe('');
  });

  it('does not keep the nickname of an account as a guest name', async () => {
    form = { ...form, name: 'NICK', locked: true };
    settings = { ...settings, playerName: 'GUEST' };
    await starter().runs.play('campaign');
    expect(settings.playerName).toBe('GUEST');
  });
});

describe('the options of admins', () => {
  it.each([[true], [false]])('count only for admins: %s', async (admin) => {
    settings = { ...settings, adminPlay: { indestructible: true, warp: true, killerRam: true } };
    const { runs, start } = starter({ admin: () => admin });
    await runs.play('campaign');
    expect(start.mock.calls[0]?.[0].options).toMatchObject({ invincible: admin, warp: admin, killerRam: admin });
    expect(warp.enabled).toBe(admin);
  });
});

describe('Survival', () => {
  const stored = (): VersionedStorage => {
    const storage = new VersionedStorage(new MemoryStore());
    saveEndlessRun(storage, captureRun(newWorld({ mode: 'endless' })));
    return storage;
  };

  it('goes on with the run on this device, without the scene of a new game', async () => {
    const show = vi.fn(() => Promise.resolve(true));
    const { runs, start } = starter({ storage: stored(), scenes: { show } });
    await runs.play('endless');
    expect(start.mock.calls[0]?.[0].resume).toBeDefined();
    expect(show).not.toHaveBeenCalled();
  });

  it('leaves that run alone with a lent ship or numbers on test', async () => {
    const lent = starter({ storage: stored(), testShip: { level: 4 } });
    await lent.runs.play('endless');
    expect(lent.start.mock.calls[0]?.[0]).toMatchObject({ testShip: 4 });
    expect(lent.start.mock.calls[0]?.[0].resume).toBeUndefined();
    const tried = starter({ storage: stored(), testsDifficulty: () => true });
    await tried.runs.play('endless');
    expect(tried.start.mock.calls[0]?.[0].resume).toBeUndefined();
    expect(warp.enabled).toBe(true);
    expect(log).toContain('trial');
  });
});

describe('when nothing can begin', () => {
  it('says so and shows the start screen again for a save that is gone', async () => {
    const { runs, start, resumeFrom } = starter({ cloud: () => ({ resume: () => Promise.resolve(null), tokensForRun: () => undefined }) });
    await runs.play('auto-campaign');
    expect(log).toEqual(['ready ACE', 'problem not there', 'start screen']);
    expect(start).not.toHaveBeenCalled();
    expect(resumeFrom).not.toHaveBeenCalled();
  });

  it('explains a refused Santa Adventure over the start screen', async () => {
    const { runs } = starter({ santa: { start: () => Promise.resolve(false), refused: note('santa refused') } });
    await runs.play('santa-modern');
    expect(log).toEqual(['ready ACE', 'start screen', 'santa refused']);
  });
});
