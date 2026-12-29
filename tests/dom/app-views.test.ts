/**
 * @vitest-environment jsdom
 */
import { newLemnet } from '../../js/modules/lemnet/lemnet-state.ts';
import { RULE_ADMIRAL } from '../../js/modules/lemnet/rule-admiral.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BoardEntry } from '../../shared/leaderboard-contract.ts';
import { presentSettings } from '../../js/modules/app/settings-presenter.ts';
import { LeaderboardError } from '../../js/modules/leaderboard/leaderboard-port.ts';
import type { SubmitOutcome } from '../../js/modules/leaderboard/leaderboard-service.ts';
import type { LocalScore } from '../../js/modules/persistence/high-scores.ts';
import { defaultSettings } from '../../js/modules/persistence/settings.ts';
import { BestScoreBadge, type BestScoreBoard } from '../../js/modules/ui/best-score-badge.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import type { Standing } from '../../js/modules/ui/pilot-tag.ts';
import { overStatus, RunEndDialogs, type RunEndSession } from '../../js/modules/ui/run-end-dialogs.ts';
import { MuteButtons } from '../../js/modules/ui/mute-buttons.ts';
import { WarpPrompt } from '../../js/modules/ui/warp-prompt.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';
import { logRecords } from '../setup.ts';

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const text = (id: string): string => byId(id, HTMLElement).textContent;

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('overStatus', () => {
  const result = { accepted: true, name: 'ACE', board: 'campaign', rank: 3, weeklyRank: null } as const;

  it('words every outcome, with the device rank when there is one', () => {
    const cases: readonly [SubmitOutcome, string][] = [
      [{ status: 'ranked', result, localRank: 2 }, 'Device rank: 2'],
      [{ status: 'ranked', result: { ...result, rank: null }, localRank: null }, ''],
      [{ status: 'pending', localRank: null }, 'Saved, will upload when online.'],
      [{ status: 'offline', localRank: 1 }, 'Offline run: saved on this device only. Device rank: 1'],
      [{ status: 'rejected', reason: 'bounds', localRank: null }, 'The leaderboard did not accept this run.'],
      [{ status: 'practice', localRank: null }, 'Test run: score not recorded.'],
    ];
    for (const [outcome, expected] of cases) expect(overStatus(outcome)).toBe(expected);
  });
});

describe('RunEndDialogs', () => {
  function setup(finish: RunEndSession['finish'] = () => Promise.resolve({ status: 'offline', localRank: 4 }), guest = false, kept = true) {
    const gate = { closed: guest, prompt: vi.fn() };
    const modals = new ModalController();
    const session = {
      finish: vi.fn(finish),
      continueRun: vi.fn(),
      continueIntoEndless: vi.fn(),
      quitToTitle: vi.fn(),
    } satisfies RunEndSession;
    const scoreSubmitted = vi.fn();
    const backToTitle = vi.fn(() => Promise.resolve());
    const again = vi.fn(() => Promise.resolve());
    const dialogs = new RunEndDialogs({ modals, session, scoreSubmitted, backToTitle, again, summary: () => [], tiles: () => [], gate, santaSettled: () => Promise.resolve(kept) });
    return { gate, modals, session, scoreSubmitted, backToTitle, again, dialogs };
  }

  it('continues from the checkpoint when the player chooses to', async () => {
    const { modals, session, dialogs } = setup();
    const world = newWorld();
    const done = dialogs.gameOver(world, true);
    expect(byId('over-continue', HTMLButtonElement).hidden).toBe(false);
    expect(text('over-finish')).toBe('Finish run');
    modals.close(byId('dlg-over', HTMLDialogElement), 'continue');
    await done;
    expect(session.continueRun).toHaveBeenCalledOnce();
    expect(session.finish).not.toHaveBeenCalled();
  });

  it('ends a Santa Adventure run without a score, and says whether the server has it', async () => {
    for (const kept of [true, false]) {
      const { modals, session, scoreSubmitted, backToTitle, dialogs } = setup(undefined, false, kept);
      const world = newWorld({ mode: 'endless' });
      world.run.santa = { skill: 5, presentRarity: 2, nickTokenRarity: null };
      world.run.bestScore = 12;
      const done = dialogs.gameOver(world, false);
      await Promise.resolve();
      expect(text('over-tiles')).toContain('Presents12');
      expect(text('over-note')).toContain('After midnight');
      expect(text('over-status')).toContain(kept ? 'are stored' : 'may be missing');
      modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
      await done;
      expect(session.finish).not.toHaveBeenCalled();
      expect(scoreSubmitted).not.toHaveBeenCalled();
      expect(session.quitToTitle).toHaveBeenCalledOnce();
      expect(backToTitle).toHaveBeenCalledOnce();
    }
  });

  it('submits the run, shows the result and returns to the title', async () => {
    const { modals, session, scoreSubmitted, backToTitle, dialogs } = setup();
    const done = dialogs.gameOver(newWorld(), false);
    await settle();
    expect(session.finish).toHaveBeenCalledWith(false);
    expect(text('over-status')).toBe('Offline run: saved on this device only. Device rank: 4');
    expect(byId('over-continue', HTMLButtonElement).hidden).toBe(true);
    expect(text('over-finish')).toBe('Back to the cockpit');
    expect(scoreSubmitted).toHaveBeenCalledOnce();
    modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
    await done;
    expect(session.quitToTitle).toHaveBeenCalledOnce();
    expect(backToTitle).toHaveBeenCalledOnce();
  });

  it('shows the place on the board and starts the same mode again', async () => {
    const { modals, session, backToTitle, again, dialogs } = setup(() => Promise.resolve({ status: 'ranked', result: { accepted: true, name: 'ACE', board: 'campaign', rank: 3, weeklyRank: null }, localRank: 1 }));
    const done = dialogs.gameOver(newWorld(), false);
    expect(byId('over-again', HTMLButtonElement).hidden).toBe(false);
    expect(text('over-tiles')).toContain('Place on the board-');
    await settle();
    expect(text('over-tiles')).toContain('Place on the board3');
    modals.close(byId('dlg-over', HTMLDialogElement), 'again');
    await done;
    expect(session.quitToTitle).toHaveBeenCalledOnce();
    expect(again).toHaveBeenCalledWith('campaign');
    expect(backToTitle).not.toHaveBeenCalled();
  });

  it('counts the rounds of LemNet, records nothing and starts LemNet again', async () => {
    const { modals, again, dialogs } = setup(() => Promise.resolve({ status: 'practice', localRank: null }));
    const world = newWorld({ mode: 'endless', startLevel: 82 });
    world.run.lemnet = newLemnet(RULE_ADMIRAL);
    world.run.lemnet.round = 7;
    const done = dialogs.gameOver(world, false);
    await settle();
    expect(text('over-tiles')).toContain('Round7');
    expect(text('over-tiles')).not.toContain('Place on the board');
    expect(text('over-status')).toBe('LemNet is still being tested: nothing is recorded.');
    modals.close(byId('dlg-over', HTMLDialogElement), 'again');
    await done;
    expect(again).toHaveBeenCalledWith('lemnet');
  });

  it('ends the run from the game over dialog when the player finishes', async () => {
    const { modals, session, dialogs } = setup();
    const done = dialogs.gameOver(newWorld(), true);
    modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
    await settle();
    modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
    await done;
    expect(session.finish).toHaveBeenCalledWith(false);
    expect(session.continueRun).not.toHaveBeenCalled();
  });

  it('logs a failed submission and says the run will upload later', async () => {
    const { modals, dialogs } = setup(() => Promise.reject(new Error('disk full')));
    const done = dialogs.gameOver(newWorld(), false);
    await settle();
    expect(text('over-status')).toBe('Saved, will upload when online.');
    expect(logRecords.map((r) => r.event)).toContain('run.finishFailed');
    modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
    await done;
  });

  it('saves the victory of a guest and asks for an account instead of going on', async () => {
    const { gate, modals, session, backToTitle, dialogs } = setup(undefined, true);
    const done = dialogs.victory(newWorld());
    modals.close(byId('dlg-end', HTMLDialogElement), 'endless');
    await settle();
    expect(session.continueIntoEndless).not.toHaveBeenCalled();
    expect(session.finish).toHaveBeenCalledWith(true);
    expect(gate.prompt).not.toHaveBeenCalled();
    modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
    await done;
    expect(backToTitle).toHaveBeenCalledOnce();
    expect(gate.prompt).toHaveBeenCalledOnce();
  });

  it('goes on into Endless Mode after a victory, or submits a won run', async () => {
    const endless = setup();
    const first = endless.dialogs.victory(newWorld());
    endless.modals.close(byId('dlg-end', HTMLDialogElement), 'endless');
    await first;
    expect(endless.session.continueIntoEndless).toHaveBeenCalledOnce();

    const won = setup();
    const second = won.dialogs.victory(newWorld());
    won.modals.close(byId('dlg-end', HTMLDialogElement), 'finish');
    await settle();
    expect(won.session.finish).toHaveBeenCalledWith(true);
    won.modals.close(byId('dlg-over', HTMLDialogElement), 'finish');
    await second;
  });
});

describe('BestScoreBadge', () => {
  const entry: BoardEntry = {
    rank: 1, name: 'NOVA', score: 9000, level: 40, mode: 'campaign', bosses: 2, continues: 0, assist: false, createdAt: 0,
  };
  const local: LocalScore = { name: 'ME', score: 120, level: 3, mode: 'campaign', assist: false, continues: 0, date: 0 };
  const node = (): HTMLElement => byId('global-best', HTMLElement);
  const number = (): HTMLElement => byId('global-best-number', HTMLElement);
  const holder = (): HTMLElement => byId('best-holder', HTMLElement);
  const rookie = (): Standing => ({ rank: 'rookie', role: null });

  it('shows the shared top score when online', async () => {
    const board: BestScoreBoard = { online: true, board: () => Promise.resolve([entry]) };
    await new BestScoreBadge(node(), number(), board, () => local, rookie).update();
    expect(node().textContent).toBe('9000 by NOVA');
    expect(number().textContent).toBe('9000');
    expect(node().hasAttribute('data-i18n')).toBe(false);
    expect(holder().hidden).toBe(false);
    expect(holder().textContent.trim()).toBe('NOVA');
  });

  it('falls back to the device best when offline, empty or unavailable', async () => {
    await new BestScoreBadge(node(), number(), { online: false, board: () => Promise.resolve([]) }, () => null, rookie).update();
    expect(node().textContent).toBe('No scores yet');
    expect(number().textContent).toBe('0');
    expect(holder().hidden).toBe(true);
    await new BestScoreBadge(node(), number(), { online: true, board: () => Promise.resolve([]) }, () => local, () => ({ rank: 'ace', role: 'tester' })).update();
    expect(node().textContent).toBe('120 by ME');
    expect(holder().dataset['rank']).toBe('ace');
    expect(byId('best-holder-role', HTMLElement).dataset['role']).toBe('tester');
    const failing = { online: true, board: () => Promise.reject(new LeaderboardError('offline', 'down')) };
    await new BestScoreBadge(node(), number(), failing, () => local, rookie).update();
    expect(node().textContent).toBe('120 by ME');
    expect(logRecords.map((r) => r.event)).toContain('best.boardUnavailable');
  });

  it('shows the rank and the role the Worker sends, whatever this device thinks', async () => {
    const board: BestScoreBoard = { online: true, board: () => Promise.resolve([{ ...entry, pilotRank: 'veteran', pilotRole: 'admin' }]) };
    await new BestScoreBadge(node(), number(), board, () => local, rookie).update();
    expect(holder().dataset['rank']).toBe('veteran');
    expect(byId('best-holder-role', HTMLElement).dataset['role']).toBe('admin');
  });

  it('writes the record in words on the right screen and says whether the server answers', async () => {
    const answers: boolean[] = [];
    const badge = (board: BestScoreBoard): BestScoreBadge => new BestScoreBadge(node(), number(), board, () => null, rookie, (reached) => answers.push(reached));
    await badge({ online: true, board: () => Promise.resolve([{ ...entry, pilotRank: 'ace' }]) }).update();
    expect(byId('cockpit-best', HTMLElement).textContent).toBe('Best score: 9,000');
    expect(byId('cockpit-holder', HTMLElement).textContent).toBe('Ace NOVA');
    await badge({ online: true, board: () => Promise.reject(new LeaderboardError('offline', 'down')) }).update();
    await badge({ online: true, board: () => Promise.reject(new LeaderboardError('rejected', 'no')) }).update();
    expect(answers).toEqual([true, false, true]);
    expect(byId('cockpit-best', HTMLElement).textContent).toBe('');
  });

  it('rethrows errors that are not leaderboard errors', async () => {
    const broken = { online: true, board: () => Promise.reject(new TypeError('bug')) };
    await expect(new BestScoreBadge(node(), number(), broken, () => null, rookie).update()).rejects.toThrow(TypeError);
  });
});

describe('WarpPrompt', () => {
  function setup(jumps: boolean) {
    const modals = new ModalController();
    const session = { state: 'playing' as const, pause: vi.fn(), resume: vi.fn(), jumpToLevel: vi.fn(() => jumps) };
    const audio = { setPaused: vi.fn() };
    const say = vi.fn();
    const prompt = new WarpPrompt({ modals, session, audio, say });
    return { modals, session, audio, say, prompt };
  }

  it('does nothing until warp is enabled for the run', async () => {
    const { session, prompt } = setup(true);
    await prompt.open();
    expect(session.pause).not.toHaveBeenCalled();
  });

  it('pauses, jumps to the typed level and announces it', async () => {
    const { modals, session, audio, say, prompt } = setup(true);
    prompt.enabled = true;
    const done = prompt.open();
    expect(session.pause).toHaveBeenCalledOnce();
    expect(audio.setPaused).toHaveBeenCalledWith(true);
    byId('warp-level', HTMLInputElement).value = '12';
    modals.close(byId('dlg-warp', HTMLDialogElement), 'warp');
    await done;
    expect(session.resume).toHaveBeenCalledOnce();
    expect(session.jumpToLevel).toHaveBeenCalledWith(12);
    expect(say).toHaveBeenCalledWith('Jumped to level 12');
  });

  it('announces a refused jump and ignores a cancelled prompt', async () => {
    const refused = setup(false);
    refused.prompt.enabled = true;
    const first = refused.prompt.open();
    byId('warp-level', HTMLInputElement).value = '999';
    refused.modals.close(byId('dlg-warp', HTMLDialogElement), 'warp');
    await first;
    expect(refused.say).toHaveBeenCalledWith('No warp to level 999');

    const cancelled = setup(true);
    cancelled.prompt.enabled = true;
    const second = cancelled.prompt.open();
    cancelled.modals.close(byId('dlg-warp', HTMLDialogElement), 'cancel');
    await second;
    expect(cancelled.session.jumpToLevel).not.toHaveBeenCalled();
  });
});

describe('presentSettings', () => {
  it('applies language, audio, motion, font and the mute button', () => {
    const audio = { setVolume: vi.fn(), setMuted: vi.fn() };
    const motion = [{ reducedMotion: false }];
    const relocalise = vi.fn();
    const muteButton = byId('btn-mute', HTMLButtonElement);
    const muteIcon = byId('mute-icon', HTMLImageElement);
    const settings = { ...defaultSettings(), locale: 'hr' as const, muted: true, reducedMotion: true, readableFont: true, backgroundDim: 0.3 };
    const mutes = new MuteButtons({ get: defaultSettings, change: vi.fn() });
    const consoleMutes = { music: byId('console-mute-music', HTMLButtonElement), all: byId('console-mute-all', HTMLButtonElement) };
    const pressed = (): (string | null)[] => [consoleMutes.music, consoleMutes.all].map((button) => button.getAttribute('aria-pressed'));
    presentSettings(settings, { accountLocale: 'en', audio, motion, mutes, relocalise });
    expect(pressed()).toEqual(['false', 'true']);
    expect(document.documentElement.lang).toBe('hr');
    expect(document.documentElement.style.getPropertyValue('--background-dim')).toBe('0.3');
    expect(document.title).toBe('Star Eater Retro: retro arkadna svemirska igra preživljavanja');
    expect(relocalise).toHaveBeenCalledOnce();
    expect(audio.setVolume).toHaveBeenCalledWith('music', settings.musicVolume);
    expect(audio.setVolume).toHaveBeenCalledWith('sfx', settings.sfxVolume);
    expect(audio.setMuted).toHaveBeenCalledWith(true);
    expect(motion[0]?.reducedMotion).toBe(true);
    expect(document.body.classList.contains('readable-font')).toBe(true);
    expect(document.body.classList.contains('reduced-motion')).toBe(true);
    expect(muteButton.getAttribute('aria-pressed')).toBe('true');
    expect(muteIcon.src).toContain('sound-off');

    presentSettings({ ...defaultSettings(), locale: null, musicMuted: true }, { accountLocale: 'en', audio, motion, mutes, relocalise });
    expect(pressed()).toEqual(['true', 'false']);
    expect(audio.setVolume).toHaveBeenLastCalledWith('sfx', settings.sfxVolume);
    expect(audio.setVolume).toHaveBeenCalledWith('music', 0);
    expect(motion[0]?.reducedMotion).toBe(false);
    expect(document.title).toBe('Star Eater Retro: retro arcade space survival game');
    expect(muteButton.getAttribute('aria-pressed')).toBe('false');
    expect(muteIcon.src).toContain('sound-on');
  });
});

describe('MuteButtons', () => {
  it('switches all sound from the HUD, the console and by key, and the music on its own', () => {
    let state = { muted: false, musicMuted: true };
    const change = vi.fn((next: Partial<typeof state>) => {
      state = { ...state, ...next };
    });
    const mutes = new MuteButtons({ get: () => state, change });
    byId('btn-mute', HTMLButtonElement).click();
    byId('console-mute-all', HTMLButtonElement).click();
    byId('console-mute-music', HTMLButtonElement).click();
    mutes.toggle();
    expect(change.mock.calls).toEqual([[{ muted: true }], [{ muted: false }], [{ musicMuted: false }], [{ muted: true }]]);
  });
});
