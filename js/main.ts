/**
 * Orchestrator: builds every service, wires presentation to the session and
 * runs the loop. All other modules have one responsibility each.
 */
import '../css/main.css';
import { playerNameSchema } from '../shared/leaderboard-contract.ts';
import { readDevOptions } from './modules/app/dev-options.ts';
import { GameSession } from './modules/app/game-session.ts';
import { connectAudio } from './modules/audio/audio-director.ts';
import { engineLevel } from './modules/audio/engine-level.ts';
import { MENU_THEME, playWhile, unlockOnFirstGesture, WINNER_THEME } from './modules/audio/menu-music.ts';
import { SynthAudio } from './modules/audio/synth-audio.ts';
import { ConfigError, loadConfig, type GameConfig } from './modules/config/game-config.ts';
import { startLoop } from './modules/core/game-loop.ts';
import { errorContext, logger } from './modules/core/logger.ts';
import { HoldToggle } from './modules/input/hold-toggle.ts';
import { GamepadInput, readSnapshot } from './modules/input/input-snapshot.ts';
import { KeyboardInput } from './modules/input/keyboard-input.ts';
import { TouchInput } from './modules/input/touch-input.ts';
import { HttpLeaderboard, OfflineLeaderboard } from './modules/leaderboard/http-leaderboard.ts';
import { LeaderboardError } from './modules/leaderboard/leaderboard-port.ts';
import { LeaderboardService, type SubmitOutcome } from './modules/leaderboard/leaderboard-service.ts';
import { deviceBest, loadHighScores } from './modules/persistence/high-scores.ts';
import { loadMeta } from './modules/persistence/meta-progress.ts';
import { loadProfile } from './modules/profile/hangar-profile.ts';
import { NO_ADMIN_PLAY, loadSettings, saveSettings, type Settings } from './modules/persistence/settings.ts';
import { browserStorage } from './modules/persistence/storage-port.ts';
import { Effects } from './modules/render/effects.ts';
import { Renderer } from './modules/render/renderer.ts';
import { SpriteCache } from './modules/render/sprite-cache.ts';
import { Announcer } from './modules/ui/announcer.ts';
import { Cutscene } from './modules/ui/cutscene.ts';
import { applyStaticText, byId, setText } from './modules/ui/dom.ts';
import { HangarModal } from './modules/ui/hangar-modal.ts';
import { HighScoreModal } from './modules/ui/high-score-modal.ts';
import { Hud } from './modules/ui/hud.ts';
import { AccountBar } from './modules/ui/account-bar.ts';
import { IntroName } from './modules/ui/intro-name.ts';
import { CloudProgressView, isSaveSlot } from './modules/ui/cloud-progress-view.ts';
import { slotNumber } from './modules/ui/save-slots-view.ts';
import { StatsApi } from './modules/accounts/stats-api.ts';
import { loadShipLook, saveShipLook } from './modules/accounts/ship-look.ts';
import { StatTracker } from './modules/stats/stat-tracker.ts';
import { achievementName } from './modules/ui/achievement-text.ts';
import { pickLocale, setLocale, t } from './modules/ui/i18n.ts';
import { ModalController } from './modules/ui/modal-controller.ts';
import { Parallax } from './modules/ui/parallax.ts';
import { PerkModal } from './modules/ui/perk-modal.ts';
import { SettingsModal } from './modules/ui/settings-modal.ts';
import type { World } from './modules/world/types.ts';

// Literal paths, so Vite rewrites them to the hashed build assets.
const SOUND_ON_ICON = new URL('../assets/images/branding/hud-controls-sound-on.svg', import.meta.url).href;
const SOUND_OFF_ICON = new URL('../assets/images/branding/hud-controls-sound-off.svg', import.meta.url).href;

function showFatal(message: string): void {
  setText(byId('error-text', HTMLElement), message);
  const dialog = byId('dlg-error', HTMLDialogElement);
  if (!dialog.open) dialog.showModal();
}

function readConfig(): GameConfig | null {
  try {
    return loadConfig();
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    logger.error('config.invalid', { issues: error.issues });
    showFatal(t('error.config'));
    return null;
  }
}

const fallbackName = (): string => `PILOT${String(crypto.getRandomValues(new Uint16Array(1))[0] ?? 0).padStart(4, '0').slice(-4)}`;

export async function boot(intro: HTMLDialogElement): Promise<void> {
  const config = readConfig();
  if (config === null) {
    if (intro.open) intro.close();
    return;
  }
  const storage = browserStorage();
  let settings: Settings = loadSettings(storage);
  const dev = readDevOptions(location.search, import.meta.env.DEV);
  if (dev.invincible) logger.info('dev.invincible', { ranked: false });
  if (dev.startLevel !== null) logger.info('dev.startLevel', { level: dev.startLevel, ranked: false });
  const audio = new SynthAudio();
  unlockOnFirstGesture(audio, document);
  const url = import.meta.env.VITE_LEADERBOARD_URL ?? '';
  const leaderboard = new LeaderboardService(url === '' ? new OfflineLeaderboard() : new HttpLeaderboard(url), storage);
  const sprites = new SpriteCache();
  await sprites.load();
  const effects = new Effects();
  const canvas = byId('arena', HTMLCanvasElement);
  let shipLook = loadShipLook(storage);
  const renderer = new Renderer(canvas, sprites, effects, () => shipLook);
  const hud = new Hud();
  const announcer = new Announcer(byId('announcer', HTMLElement));
  const cutscene = new Cutscene({
    root: byId('cutscene', HTMLElement),
    kicker: byId('cutscene-kicker', HTMLElement),
    title: byId('cutscene-title', HTMLElement),
    sub: byId('cutscene-sub', HTMLElement),
  });
  const parallax = new Parallax(byId('starfield', HTMLElement));
  const modals = new ModalController();
  // Accounts share the leaderboard Worker; without one the game stays local only.
  // Admin test options live in Settings; they count only for accounts with the devTools right.
  let adminAvailable = false;
  let cloud: CloudProgressView | null = null;
  let introName: IntroName | null = null;
  const accountBar =
    url === ''
      ? null
      : new AccountBar(
          url,
          modals,
          (me) => {
            adminAvailable = me?.rights.includes('devTools') === true;
            void cloud?.accountChanged(me);
            introName?.sync();
          },
          (profile) => {
            saveShipLook(storage, profile);
            shipLook = loadShipLook(storage);
          },
        );
  if (accountBar !== null) {
    cloud = new CloudProgressView({
      transport: accountBar.transport,
      storage,
      modals,
      account: () => accountBar.account,
      onMerged: () => {
        byId('intro-endless', HTMLButtonElement).hidden = !loadMeta(storage).endlessUnlocked;
      },
    });
  }
  const statsApi = accountBar === null ? null : new StatsApi(accountBar.transport);
  const stats = new StatTracker({
    enabled: () => statsApi !== null && accountBar?.account?.rights.includes('profile') === true,
    send: (report, keepalive) => statsApi?.report(report, keepalive) ?? Promise.resolve([]),
    earned: (ids) => {
      for (const id of ids) announcer.say(t('stats.earned', { name: achievementName(id) }));
    },
  });
  const scores = new HighScoreModal(leaderboard, () => loadHighScores(storage));
  const hangar = new HangarModal(config, () => loadProfile(storage));
  const muteButton = byId('btn-mute', HTMLButtonElement);
  const muteIcon = byId('mute-icon', HTMLImageElement);

  const applySettings = (): void => {
    const locale = pickLocale(settings.locale, navigator.languages);
    setLocale(locale);
    document.documentElement.lang = locale;
    applyStaticText();
    accountBar?.render();
    cloud?.render();
    introName?.sync();
    audio.setVolume('music', settings.musicVolume);
    audio.setVolume('sfx', settings.sfxVolume);
    audio.setMuted(settings.muted);
    // Opt-in only: a game's motion is the point, so the system setting is not followed.
    const reduced = settings.reducedMotion;
    renderer.reducedMotion = reduced;
    effects.reducedMotion = reduced;
    document.body.classList.toggle('readable-font', settings.readableFont);
    document.body.classList.toggle('reduced-motion', reduced);
    muteButton.setAttribute('aria-pressed', String(settings.muted));
    muteButton.setAttribute('aria-label', t(settings.muted ? 'hud.unmute' : 'hud.mute'));
    muteIcon.src = settings.muted ? SOUND_OFF_ICON : SOUND_ON_ICON;
  };
  const changeSettings = (next: Settings): void => {
    settings = next;
    saveSettings(storage, settings);
    applySettings();
  };
  const settingsModal = new SettingsModal({ get: () => settings, change: changeSettings, admin: () => adminAvailable });
  const perkModal = new PerkModal(config, modals);

  const session = new GameSession(config, leaderboard, storage, {
    attach(world: World) {
      fireToggle.reset();
      beamToggle.reset();
      effects.clear();
      hud.reset();
      const offs = [
        effects.connect(world.events, () => world.player.pos),
        connectAudio(world.events, audio, { endlessStartLevel: config.progression.endless.startLevel }),
        announcer.connect(world.events),
        stats.attach(world),
      ];
      return () => {
        for (const off of offs) off();
      };
    },
    gameOver(world, canContinue) {
      void showGameOver(world, canContinue);
    },
    victory(world) {
      void showVictory(world);
    },
    perkOffer(world, choices) {
      void perkModal.choose(choices, world.run.perks).then((id) => {
        session.choosePerk(id);
      });
    },
    autosave(point) {
      void cloud?.writer.autosave(point);
    },
    tokenCollected(kind, world, ticket) {
      void cloud?.writer.gainToken({ ticket }, kind, world.run.playTime);
    },
  });

  const pauseSave = byId('pause-save', HTMLButtonElement);
  const renderPauseSave = (): void => {
    const tokens = cloud?.writer.state.tokens.save ?? 0;
    pauseSave.hidden = cloud?.slots.available !== true || session.savePoint === null;
    setText(pauseSave, t('slots.saveButtonCount', { count: tokens }));
  };
  pauseSave.addEventListener('click', () => {
    const point = session.savePoint;
    if (point === null || cloud === null) return;
    void cloud.slots.save(point).then((slot) => {
      renderPauseSave();
      if (slot !== null) announcer.say(t('slots.saved', { slot: slotNumber(slot) }));
    });
  });

  const togglePause = (): void => {
    if (session.state !== 'playing') return;
    renderPauseSave();
    session.pause();
    audio.setPaused(true);
    void modals.open(byId('dlg-pause', HTMLDialogElement), { dismissable: true }).then((choice) => {
      audio.setPaused(false);
      if (choice === 'quit') {
        session.quitToTitle();
        void showIntro();
      } else {
        session.resume();
      }
    });
  };
  const toggleMute = (): void => {
    changeSettings({ ...settings, muted: !settings.muted });
  };

  const keyboard = new KeyboardInput(window, {
    // The warp key is an admin tool: for everyone else it stays unbound.
    bindings: () => (adminAvailable ? settings.bindings : { ...settings.bindings, warp: ['', ''] }),
    enabled: () => session.state === 'playing' && !modals.anyOpen,
    onAction: (action) => {
      if (action === 'pause') togglePause();
      if (action === 'mute' && settings.singleKeyShortcuts) toggleMute();
      if (action === 'warp') void openWarp();
    },
  });
  let warpRun = false;
  // Admin warp: the warp key pauses the run and asks for a level (the session refuses outside a warp run).
  const warpDialog = byId('dlg-warp', HTMLDialogElement);
  const warpLevel = byId('warp-level', HTMLInputElement);
  const openWarp = async (): Promise<void> => {
    if (!warpRun || session.state !== 'playing') return;
    session.pause();
    audio.setPaused(true);
    warpLevel.value = '';
    const choice = await modals.open(warpDialog, { dismissable: true });
    audio.setPaused(false);
    session.resume();
    if (choice !== 'warp') return;
    const level = warpLevel.valueAsNumber;
    if (session.jumpToLevel(level)) announcer.say(t('admin.jumped', { level }));
    else announcer.say(t('warp.refused', { level: warpLevel.value }));
  };
  const touch = new TouchInput({
    stick: byId('touch-stick', HTMLElement),
    knob: byId('touch-knob', HTMLElement),
    shield: byId('touch-shield', HTMLButtonElement),
    ion: byId('touch-ion', HTMLButtonElement),
    fire: byId('touch-fire', HTMLButtonElement),
    beam: byId('touch-beam', HTMLButtonElement),
  });
  const pad = new GamepadInput();

  byId('btn-pause', HTMLButtonElement).addEventListener('click', togglePause);
  muteButton.addEventListener('click', toggleMute);
  byId('pause-settings', HTMLButtonElement).addEventListener('click', () => {
    settingsModal.render();
    void modals.open(settingsModal.dialog, { dismissable: true });
  });
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden);
    if (document.hidden) {
      togglePause();
      void stats.flush(true);
    }
  });
  window.addEventListener('blur', togglePause);

  const updateBest = async (): Promise<void> => {
    const node = byId('global-best', HTMLElement);
    node.removeAttribute('data-i18n');
    const local = deviceBest(storage);
    const showLocal = (): void => {
      setText(node, local === null ? t('hud.bestNone') : t('hud.bestBy', { score: local.score, name: local.name }));
    };
    if (!leaderboard.online) {
      showLocal();
      return;
    }
    try {
      const [top] = await leaderboard.board('campaign', 1);
      if (top === undefined) showLocal();
      else setText(node, t('hud.bestBy', { score: top.score, name: top.name }));
    } catch (error) {
      if (!(error instanceof LeaderboardError)) throw error;
      showLocal();
    }
  };

  const overStatus = (outcome: SubmitOutcome): string => {
    const local = outcome.localRank === null ? '' : ` ${t('over.localRank', { rank: outcome.localRank })}`;
    switch (outcome.status) {
      case 'ranked':
        return `${outcome.result.rank === null ? '' : t('over.rank', { rank: outcome.result.rank })}${local}`;
      case 'pending':
        return `${t('over.pending')}${local}`;
      case 'offline':
        return `${t('over.offline')}${local}`;
      case 'rejected':
        return `${t('over.rejected')}${local}`;
      case 'practice':
        return t('over.practice');
    }
  };

  const overDialog = byId('dlg-over', HTMLDialogElement);
  const overContinue = byId('over-continue', HTMLButtonElement);
  const overFinish = byId('over-finish', HTMLButtonElement);
  const overStatusNode = byId('over-status', HTMLElement);

  const showResult = async (world: World, victory: boolean): Promise<void> => {
    setText(byId('over-score', HTMLElement), t('over.score', { score: world.run.bestScore }));
    setText(byId('over-level', HTMLElement), t('over.level', { level: world.run.maxLevel }));
    overContinue.hidden = true;
    setText(overFinish, t('over.again'));
    setText(overStatusNode, t('over.submitting'));
    const pending = modals.open(overDialog, { dismissable: false });
    try {
      const outcome = await session.finish(victory);
      setText(overStatusNode, overStatus(outcome));
    } catch (error) {
      logger.error('run.finishFailed', errorContext(error));
      setText(overStatusNode, t('over.pending'));
    }
    void updateBest();
    await pending;
    session.quitToTitle();
    await showIntro();
  };

  const showGameOver = async (world: World, canContinue: boolean): Promise<void> => {
    if (!canContinue) {
      await showResult(world, false);
      return;
    }
    setText(byId('over-score', HTMLElement), t('over.score', { score: world.run.bestScore }));
    setText(byId('over-level', HTMLElement), t('over.level', { level: world.run.level }));
    setText(overStatusNode, '');
    overContinue.hidden = false;
    setText(overContinue, t('over.continue', { level: world.run.checkpoint?.level ?? world.run.level }));
    setText(overFinish, t('over.finish'));
    const choice = await modals.open(overDialog, { dismissable: false });
    if (choice === 'continue') session.continueRun();
    else await showResult(world, false);
  };

  const showVictory = async (world: World): Promise<void> => {
    setText(byId('end-score', HTMLElement), t('over.score', { score: world.run.score }));
    setText(byId('end-status', HTMLElement), '');
    const choice = await modals.open(byId('dlg-end', HTMLDialogElement), { dismissable: false });
    if (choice === 'endless') session.continueIntoEndless();
    else await showResult(world, true);
  };

  const nameInput = byId('intro-name', HTMLInputElement);
  const introNameField = new IntroName(
    nameInput,
    byId('intro-name-hint', HTMLElement),
    () => accountBar?.account ?? null,
    () => settings.playerName,
  );
  introName = introNameField;
  const assistInput = byId('intro-assist', HTMLInputElement);
  const introForm = byId('intro-form', HTMLFormElement);
  introForm.addEventListener('submit', (event) => {
    const raw = nameInput.value.trim();
    if (raw !== '' && !playerNameSchema.safeParse(raw).success) {
      event.preventDefault();
      nameInput.setCustomValidity(t('intro.nameHint'));
      nameInput.reportValidity();
      return;
    }
    nameInput.setCustomValidity('');
    void audio.unlock();
  });
  nameInput.addEventListener('input', () => {
    nameInput.setCustomValidity('');
  });
  const openNested = (dialog: HTMLDialogElement): void => {
    void modals.open(dialog, { dismissable: true });
  };
  byId('intro-rules', HTMLButtonElement).addEventListener('click', () => {
    openNested(byId('dlg-rules', HTMLDialogElement));
  });
  byId('intro-scores', HTMLButtonElement).addEventListener('click', () => {
    void playWhile(audio, WINNER_THEME, modals.open(scores.dialog, { dismissable: true }));
    void scores.show();
  });
  byId('intro-hangar', HTMLButtonElement).addEventListener('click', () => {
    hangar.render();
    openNested(hangar.dialog);
  });
  byId('intro-settings', HTMLButtonElement).addEventListener('click', () => {
    settingsModal.render();
    openNested(settingsModal.dialog);
  });

  const waitForIntro = (): Promise<string> => {
    byId('intro-endless', HTMLButtonElement).hidden = !loadMeta(storage).endlessUnlocked;
    introNameField.sync();
    assistInput.checked = settings.assist;
    if (intro.open) {
      return new Promise((resolve) => {
        intro.addEventListener(
          'close',
          () => {
            resolve(intro.returnValue);
          },
          { once: true },
        );
      });
    }
    return modals.open(intro, { dismissable: false });
  };

  const showIntro = async (): Promise<void> => {
    audio.playMusic(MENU_THEME);
    // A finished or abandoned run may have grown the hangar: merge it into the account.
    void cloud?.sync.push();
    const choice = await waitForIntro();
    const admin = adminAvailable ? settings.adminPlay : NO_ADMIN_PLAY;
    const invincible = dev.invincible || admin.indestructible;
    // The dev ?invincible run has always allowed level jumps.
    const warp = dev.invincible || admin.warp;
    warpRun = warp;
    const startLevel = dev.startLevel;
    const parsed = playerNameSchema.safeParse(nameInput.value);
    const name = parsed.success ? parsed.data : fallbackName();
    // The nickname is not a guest name: keep the saved one for when the player signs out.
    const playerName = introNameField.locked ? settings.playerName : parsed.success ? parsed.data : '';
    changeSettings({ ...settings, playerName, assist: assistInput.checked });
    keyboard.reset();
    byId('game', HTMLElement).focus();
    if (isSaveSlot(choice)) {
      const resumable = await cloud?.resume(choice);
      if (resumable === undefined || resumable === null) {
        setText(byId('intro-saves-error', HTMLElement), t('saves.resumeFailed'));
        await showIntro();
        return;
      }
      setText(byId('intro-saves-error', HTMLElement), '');
      warpRun = false;
      session.resumeFrom({ name, options: { disableInversion: settings.disableInversion }, ...resumable });
      return;
    }
    const tokens = cloud?.tokensForRun();
    await session.start({
      mode: choice === 'endless' ? 'endless' : 'campaign',
      assist: assistInput.checked,
      name,
      options: { disableInversion: settings.disableInversion, invincible, warp, killerRam: admin.killerRam },
      ...(startLevel === null || choice === 'endless' ? {} : { startLevel }),
      ...(tokens === undefined ? {} : { tokens }),
    });
  };

  applySettings();
  void updateBest();
  void accountBar?.start();
  leaderboard.retryPending().then(
    (sent) => {
      if (sent > 0) logger.info('leaderboard.pendingSent', { sent });
    },
    (error: unknown) => {
      logger.warning('leaderboard.retryFailed', errorContext(error));
    },
  );

  const fireToggle = new HoldToggle();
  const beamToggle = new HoldToggle();
  let last = performance.now();
  startLoop({
    step(dt) {
      pad.poll(navigator.getGamepads());
      if (pad.takePause()) togglePause();
      const snap = readSnapshot(keyboard, touch, pad);
      if (session.state !== 'playing') return;
      session.step(
        {
          ...snap,
          fireHeld: fireToggle.update(snap.fireHeld, settings.holdToggle),
          beamHeld: beamToggle.update(snap.beamHeld, settings.holdToggle),
        },
        dt,
      );
    },
    render(alpha) {
      const now = performance.now();
      const frameDt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const world = session.world;
      const frozen = session.state !== 'playing';
      renderer.render(world, frozen ? 1 : alpha, frozen ? 0 : frameDt);
      audio.setThrust(frozen || world === null ? 0 : engineLevel(world));
      cutscene.sync(world, frozen);
      parallax.update(world);
      if (world !== null) hud.update(world);
    },
  });

  await showIntro();
}
