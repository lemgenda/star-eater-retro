/**
 * Orchestrator: builds every service, wires presentation to the session and
 * runs the loop. All other modules have one responsibility each.
 */
import '../css/main.css';
import { playerNameSchema } from '../shared/leaderboard-contract.ts';
import type { VisualStyleId } from '../shared/visual-styles.ts';
import { Autopilot } from './modules/app/autopilot.ts';
import { readDevOptions } from './modules/app/dev-options.ts';
import { GameSession } from './modules/app/game-session.ts';
import { connectHaptics, deviceVibrate } from './modules/app/haptics.ts';
import { presentSettings } from './modules/app/settings-presenter.ts';
import { connectAudio } from './modules/audio/audio-director.ts';
import { LevelMusic } from './modules/audio/level-music.ts';
import { gameScore } from './modules/audio/music/score.ts';
import { gameSounds } from './modules/audio/sfx/sound-library.ts';
import { NO_LOOPS, shipLoops } from './modules/audio/ship-loops.ts';
import { connectUiSounds } from './modules/audio/ui-sounds.ts';
import { soundAllowed } from './modules/audio/autoplay.ts';
import { MENU_THEME, playWhile, unlockOnFirstGesture, WINNER_THEME } from './modules/audio/menu-music.ts';
import { SynthAudio } from './modules/audio/synth-audio.ts';
import { spawnProjectile } from './modules/combat/spawn.ts';
import { ApiTransport } from './modules/accounts/api-transport.ts';
import type { DifficultyRules } from './modules/config/difficulty-schema.ts';
import { PublishedDifficulty } from './modules/config/published-difficulty.ts';
import { useSavedSetup } from './modules/config/saved-setup.ts';
import { ConfigError, loadConfig, type GameConfig } from './modules/config/game-config.ts';
import { startLoop } from './modules/core/game-loop.ts';
import { errorContext, logger } from './modules/core/logger.ts';
import { HoldToggle } from './modules/input/hold-toggle.ts';
import { connectedPads, GamepadInput, readSnapshot } from './modules/input/input-snapshot.ts';
import { KeyboardInput } from './modules/input/keyboard-input.ts';
import { TouchInput } from './modules/input/touch-input.ts';
import { HttpLeaderboard, OfflineLeaderboard } from './modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from './modules/leaderboard/leaderboard-service.ts';
import { deviceBest, loadHighScores } from './modules/persistence/high-scores.ts';
import { loadMeta } from './modules/persistence/meta-progress.ts';
import { NO_ADMIN_PLAY, loadSettings, saveSettings, type Settings } from './modules/persistence/settings.ts';
import { browserStorage } from './modules/persistence/storage-port.ts';
import { Effects } from './modules/render/effects.ts';
import { Renderer } from './modules/render/renderer.ts';
import { shipLayers } from './modules/render/ship-layers.ts';
import { FrozenThrottle } from './modules/render/frozen-throttle.ts';
import { SpriteCache } from './modules/render/sprite-cache.ts';
import { wireAdminTestRun } from './modules/ui/admin-test-run.ts';
import { Announcer } from './modules/ui/announcer.ts';
import { loadProfile } from './modules/profile/hangar-profile.ts';
import { showPilotTag, showProfileRank, type Standing } from './modules/ui/pilot-tag.ts';
import { isStaffRole } from '../shared/roles.ts';
import { campaignRewards, ELITE_BADGE, pilotRank, type PilotRank } from '../shared/pilot-rank.ts';
import { BestScoreBadge } from './modules/ui/best-score-badge.ts';
import { RunEndDialogs } from './modules/ui/run-end-dialogs.ts';
import { WarpPrompt } from './modules/ui/warp-prompt.ts';
import { Cutscene } from './modules/ui/cutscene.ts';
import { Notice } from './modules/ui/notice.ts';
import { connectRunNotices } from './modules/ui/run-notices.ts';
import { RunSummary } from './modules/ui/run-summary.ts';
import { wirePagers } from './modules/ui/holo/holo-pager.ts';
import { LevelMap } from './modules/ui/level-map.ts';
import { applyTouchLayout } from './modules/ui/touch-layout.ts';
import { byId } from './modules/ui/dom.ts';
import { showFatal } from './modules/ui/fatal-error.ts';
import { SurvivalGate } from './modules/ui/survival-gate.ts';
import { ChoicePopup } from './modules/ui/choice-popup.ts';
import { ModeLauncher } from './modules/ui/mode-launcher.ts';
import { connectMusicDisplays } from './modules/ui/music-display/music-display.ts';
import { listenToMuted, showMuted } from './modules/ui/mute-choice.ts';
import { showLamps } from './modules/ui/cockpit/console-lamps.ts';
import type { StartWindow } from './modules/ui/cockpit/start-window.ts';
import { componentsFromHangar } from './modules/endless/components.ts';
import { adoptRunUpgrades, hangarForRun, loadEndlessRun } from './modules/endless/endless-run.ts';
import { HighScoreModal } from './modules/ui/high-score-modal.ts';
import { Hud } from './modules/ui/hud.ts';
import { MissionPanel } from './modules/ui/mission-panel.ts';
import { browserScreen, LandscapePlay, onChosenRun } from './modules/app/landscape-play.ts';
import { AccountBar } from './modules/ui/account-bar.ts';
import { IntroName } from './modules/ui/intro-name.ts';
import { CloudProgressView, isSaveSlot, NO_SAVES } from './modules/ui/cloud-progress-view.ts';
import { StatsApi } from './modules/accounts/stats-api.ts';
import { loadAccountLocale, saveAccountLocale } from './modules/accounts/account-locale.ts';
import { drawnWeapons, loadShipLook, saveShipLook, type ShipLook } from './modules/accounts/ship-look.ts';
import { StatTracker } from './modules/stats/stat-tracker.ts';
import { achievementName } from './modules/ui/achievement-text.ts';
import { t } from './modules/ui/i18n.ts';
import { HangarDoor } from './modules/ui/hangar-door.ts';
import { ModalController } from './modules/ui/modal-controller.ts';
import { Parallax } from './modules/ui/parallax.ts';
import { PerkModal } from './modules/ui/perk-modal.ts';
import { SettingsModal } from './modules/ui/settings-modal.ts';
import { watchDeviceControls } from './modules/ui/device-controls.ts';
import { RulesModal } from './modules/ui/rules-modal.ts';
import { Footlocker } from './modules/ui/footlocker.ts';
import { ItemPictures } from './modules/ui/item-pictures.ts';
import { PauseWindow } from './modules/ui/pause-window.ts';
import { StylePicker } from './modules/ui/style-picker.ts';
import { chooseRun } from './modules/ui/start-menu.ts';
import { TurnPrompt } from './modules/ui/turn-prompt.ts';
import { isSantaChoice } from './modules/ui/santa-invitation.ts';
import { DifficultyTrial, trialLevel } from './modules/app/difficulty-trial.ts';
import type { InstallSource } from './modules/app/install-source.ts';
import { InstallOffer } from './modules/ui/install-offer.ts';
import { TestShip } from './modules/app/test-ship.ts';
import { GAME_VERSION } from './modules/app/game-version.ts';
import { TesterDesk } from './modules/app/tester-desk.ts';
import { PlayRecorder } from './modules/recording/play-recorder.ts';
import { RecordingButtons } from './modules/ui/recording-buttons.ts';
import { SantaDoor } from './modules/app/santa-door.ts';
import type { Opening } from './modules/scenes/opening.ts';
import { createScenes } from './modules/scenes/scene-setup.ts';
import { StylePresenter } from './modules/app/style-presenter.ts';
import type { InputSnapshot, World } from './modules/world/types.ts';
import { extractWorldObservation } from './modules/ai/world-view.ts';
import { detach } from './modules/core/detach.ts';
import {
  StarEaterBcRecorder,
  StarEaterOnnxBot,
  snapshotToAgentAction,
} from './ai-agent-bridge.ts';

function readConfig(): GameConfig | null {
  try {
    return loadConfig();
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    logger.error('config.invalid', { issues: error.issues });
    showFatal('error.config');
    return null;
  }
}

const fallbackName = (): string => `PILOT${String(crypto.getRandomValues(new Uint16Array(1))[0] ?? 0).padStart(4, '0').slice(-4)}`;

/** The autopilot with its trained model. Relative address: the site lies in a folder of its host. */
function devAutopilot(): Autopilot {
  const bot = new StarEaterOnnxBot(256);
  return new Autopilot(bot, async () => {
    const ort = await import('onnxruntime-web');
    await bot.load('./models/shooter_agent_gru.onnx', ort as unknown as Parameters<StarEaterOnnxBot['load']>[1]);
  });
}

export async function boot(intro: HTMLDialogElement, startWindow: StartWindow, opening: Pick<Opening, 'playing' | 'over' | 'skip' | 'begin' | 'offerSound'>, installSource: InstallSource): Promise<void> {
  const config = readConfig();
  if (config === null) {
    if (intro.open) intro.close();
    return;
  }
  const storage = browserStorage();
  adoptRunUpgrades(storage, config);
  const url = import.meta.env.VITE_LEADERBOARD_URL ?? '';
  // Before anything reads the ships.
  if (url !== '') await useSavedSetup(new ApiTransport(url), storage);
  const testLevel = trialLevel(location.hash, config.progression.endless.startLevel);
  const difficulty = new PublishedDifficulty({ own: config.difficulty, transport: url === '' ? null : new ApiTransport(url), storage, test: testLevel !== null });
  detach(difficulty.refresh(), 'difficulty.refreshRejected');
  let settings: Settings = loadSettings(storage);
  const dev = readDevOptions(location.search, import.meta.env.DEV || import.meta.env.MODE === 'browser-test');
  if (dev.invincible) logger.info('dev.invincible', { ranked: false });
  if (dev.startLevel !== null) logger.info('dev.startLevel', { level: dev.startLevel, ranked: false });
  const audio = new SynthAudio();
  connectUiSounds(audio);
  unlockOnFirstGesture(audio, document);
  const leaderboard = new LeaderboardService(url === '' ? new OfflineLeaderboard() : new HttpLeaderboard(url), storage);
  const sprites = new SpriteCache();
  const effects = new Effects();
  const canvas = byId('arena', HTMLCanvasElement);
  let shipLook = loadShipLook(storage);
  const flownLook = (): ShipLook => (santa?.flying === true ? { ...shipLook, futuristicDesign: 'santa' } : shipLook);
  const renderer = new Renderer(canvas, sprites, effects, flownLook);
  const hud = new Hud();
  const missionPanel = new MissionPanel(sprites);
  const announcer = new Announcer(byId('announcer', HTMLElement));
  const cutscene = new Cutscene({
    root: byId('cutscene', HTMLElement),
    kicker: byId('cutscene-kicker', HTMLElement),
    title: byId('cutscene-title', HTMLElement),
    sub: byId('cutscene-sub', HTMLElement),
  });
  const scenes = createScenes({ style: () => sprites.style, enabled: () => dev.cutScenes && settings.cutScenes && !settings.reducedMotion });
  const notice = new Notice({
    root: byId('notice', HTMLElement),
    title: byId('notice-title', HTMLElement),
    text: byId('notice-text', HTMLElement),
  });
  const runSummary = new RunSummary();
  wirePagers();
  const levelMap = new LevelMap(config, byId('level-map', HTMLOListElement), byId('level-map-best', HTMLElement));
  const parallax = new Parallax(byId('starfield', HTMLElement));
  const modals = new ModalController();
  const popup = new ChoicePopup(modals);
  const survivalGate = new SurvivalGate({
    modals,
    isGuest: () => accountBar !== null && accountBar.account === null,
    register: () => accountBar?.openSignUp(),
    signIn: () => accountBar?.openSignIn(),
  });
  /** Whether the player gets what a finished campaign gives: earned, or by the rank staff gave. */
  const hasCampaignRewards = (): boolean => campaignRewards(accountBar?.account?.givenRank ?? null, loadMeta(storage).endlessUnlocked);
  const greet = (): void => {
    startWindow.greet({ name: byId('intro-name', HTMLInputElement).value.trim(), rank: ownRank(), bestLevel: loadMeta(storage).bestLevel });
  };
  // The first answer about the account is still to come: no lamp before it.
  let accountKnown = url === '';
  let serverAnswers = true;
  const lightLamps = (): void => {
    showLamps({ guest: accountKnown && survivalGate.closed, offline: url !== '' && !serverAnswers });
  };
  const syncIntroProgress = (): void => {
    survivalGate.sync();
    lightLamps();
    levelMap.render(loadMeta(storage));
    greet();
  };
  const itemPictures = new ItemPictures(config, sprites);
  const footlocker = new Footlocker(itemPictures);
  const styles = new StylePresenter({
    sprites,
    root: document.body,
    device: () => settings.visualStyle,
    saveDevice: (style) => {
      settings = { ...settings, visualStyle: style };
      saveSettings(storage, settings);
    },
    saveProfile: (style) => accountBar?.saveProfile({ visualStyle: style }) ?? Promise.resolve(),
    prepare: (style) => renderer.prepare(style),
    shown: () => {
      renderer.requestWeapons();
      scenes.prepareIntro();
      accountBar?.restyle();
      footlocker.render();
    },
  });
  // Accounts share the leaderboard Worker; without one the game stays local only.
  // Admin test options live in Staff tools; they count only for accounts with the devTools right.
  let adminAvailable = false;
  /** Settings under test count only for an admin, in a practice run with level jumps. */
  const testedDifficulty = (): DifficultyRules | null => (adminAvailable ? difficulty.tested : null);
  /** Beta testers, and staff who test: their runs can become training data. */
  const testsGame = (): boolean => adminAvailable || accountBar?.account?.role === 'tester';
  const testShip = new TestShip(() => adminAvailable || accountBar?.account?.testShips === true);
  let cloud: CloudProgressView | null = null;
  let introName: IntroName | null = null;
  let santa: SantaDoor | null = null;
  let joinedAt: number | null = null;
  const accountBar =
    url === ''
      ? null
      : new AccountBar(
          url,
          modals,
          { style: (): VisualStyleId => styles.current, pictures: itemPictures },
          (me) => {
            adminAvailable = me?.rights.includes('devTools') === true;
            syncIntroProgress();
            detach(styles.account(me?.tier ?? 'tourist', me !== null).then(renderStyles), 'style.accountRejected');
            detach(cloud?.accountChanged(me), 'cloud.accountChanged');
            introName?.sync();
            greet();
            santa?.sync();
          },
          (profile) => {
            for (const id of ['password-username', 'email-username', 'mfa-username', 'delete-username']) {
              const username = document.getElementById(id);
              if (username instanceof HTMLInputElement) username.value = profile?.email ?? '';
            }
            joinedAt = profile?.joinedAt ?? null;
            showProfileRank(ownStanding());
            greet();
            detach(accountBar?.syncEmailLocale(settings.locale), 'accounts.emailLocaleRejected');
            if (saveAccountLocale(storage, profile?.locale ?? null)) applySettings();
            saveShipLook(storage, profile);
            shipLook = loadShipLook(storage);
            footlocker.show(profile?.tokens ?? null);
            detach(styles.profile(profile?.visualStyle ?? null).then(renderStyles), 'style.profileRejected');
          },
          (left) => {
            footlocker.count('pilot', left);
            detach(cloud?.tokenSpent(), 'cloud.tokenSpentRejected');
          },
        );
  if (accountBar !== null) {
    cloud = new CloudProgressView({
      transport: accountBar.transport,
      storage,
      modals,
      popup,
      account: () => accountBar.account,
      onMerged: () => {
        syncIntroProgress();
      },
    });
  }
  const statsApi = accountBar === null ? null : new StatsApi(accountBar.transport);
  const stats = new StatTracker({
    enabled: () => statsApi !== null && accountBar?.account?.rights.includes('profile') === true,
    tester: () => accountBar?.account?.role === 'tester',
    send: async (report, keepalive) => {
      if (statsApi === null) return [];
      const { earned, testShips } = await statsApi.report(report, keepalive);
      if (testShips && accountBar?.openTestShips() === true) announcer.say(t('testShip.open'));
      return earned;
    },
    earned: (ids) => {
      for (const id of ids) announcer.say(t('stats.earned', { name: achievementName(id) }));
    },
  });
  const scores = new HighScoreModal(leaderboard, () => loadHighScores(storage), {
    get invited() {
      return santa?.invited === true;
    },
    board: () => santa?.board() ?? Promise.resolve([]),
  });

  const consoleMusic = byId('console-mute-music', HTMLButtonElement);
  const consoleSound = byId('console-mute-all', HTMLButtonElement);
  const applySettings = (): void => {
    applyTouchLayout(document.documentElement, settings);
    presentSettings(settings, {
      accountLocale: loadAccountLocale(storage),
      audio,
      motion: [renderer, effects],
      muteButton: byId('btn-mute', HTMLButtonElement),
      muteIcon: byId('mute-icon', HTMLImageElement),
      consoleMutes: { music: consoleMusic, all: consoleSound },
      relocalise: () => {
        levelMap.render(loadMeta(storage));
        accountBar?.render();
        introName?.sync();
        greet();
        best.render();
      },
    });
  };
  /** After a change of the settings: hold the screen sideways, or give it back. Set once play is wired. */
  let syncScreen = (): void => undefined;
  const changeSettings = (next: Settings): void => {
    settings = next;
    saveSettings(storage, settings);
    applySettings();
    showMuted(settings.muted);
    syncScreen();
    detach(accountBar?.syncEmailLocale(next.locale), 'accounts.emailLocaleRejected');
  };
  wireAdminTestRun({ get: () => settings, change: changeSettings });
  const settingsModal = new SettingsModal({ get: () => settings, change: changeSettings, admin: () => adminAvailable, device: watchDeviceControls(window) });
  const rulesModal = new RulesModal(itemPictures);
  const stylePicker = new StylePicker({
    current: () => styles.current,
    allowed: () => styles.allowed,
    choose: (style) => {
      detach(styles.choose(style).then(renderStyles), 'style.chooseRejected');
    },
  });
  function renderStyles(): void {
    stylePicker.render();
  }
  // Signed out, or with no accounts server, the device's choice is checked against the Tourist tier now.
  await (accountBar === null ? styles.account('tourist', false) : styles.show());
  const perkModal = new PerkModal(config, modals);

  const playRecorder = new PlayRecorder(GAME_VERSION);
  const session = new GameSession(config, leaderboard, storage, {
    recorder: () => (testsGame() ? playRecorder : null),
    attach(world: World) {
      fireToggle.reset();
      beamToggle.reset();
      effects.clear();
      hud.reset();
      notice.clear();
      const offs = [
        effects.connect(world.events, () => world.player.pos, () => drawnWeapons(flownLook(), sprites.style)),
        connectRunNotices(world.events, world, {
          show: (card) => {
            notice.show(card);
          },
          say: (message) => {
            announcer.say(message);
          },
          keys: () => settings.bindings,
          kept: () => !session.practice,
        }),
        connectAudio(world.events, audio, {
          endlessStartLevel: config.progression.endless.startLevel,
          rareCue: config.rules.collectables.rareCue,
        }),
        connectHaptics(world.events, world, (pattern) => {
          if (settings.vibration) deviceVibrate(pattern);
        }),
        announcer.connect(world.events),
        runSummary.attach(world, world.events),
        scenes.attach(world),
        // The event keeps its own counts.
        world.run.santa === null ? stats.attach(world) : () => undefined,
        santa?.attach(world) ?? (() => undefined),
        difficulty.attach(world),
      ];
      return () => {
        for (const off of offs) off();
      };
    },
    difficulty: () => testedDifficulty() ?? difficulty.rules,
    gameOver(world, canContinue) {
      recordingButtons.sync();
      // The lives of the event come back tomorrow: no scene of a lost war.
      const scene = world.run.santa === null ? scenes.show('game-over') : Promise.resolve(false);
      detach(scene.then(() => runEnd.gameOver(world, canContinue)), 'run.gameOverRejected');
    },
    victory(world) {
      detach(scenes.show('victory').then(() => runEnd.victory(world)), 'run.victoryRejected');
    },
    perkOffer(world, choices, reason) {
      detach(perkModal.choose(choices, world.run.perks, reason).then((id) => {
        session.choosePerk(id);
      }), 'perk.chooseRejected');
    },
    bonusPerk: hasCampaignRewards,
    autosave(point) {
      detach(cloud?.writer.autosave(point), 'cloud.autosaveRejected');
    },
    progressKept() {
      detach(cloud?.sync.push(), 'cloud.pushRejected');
    },
    santaLevel(snapshot) {
      santa?.level(snapshot);
    },
    tokenCollected(kind, world, ticket) {
      detach(cloud?.writer.gainToken({ ticket }, kind, world.run.playTime), 'cloud.gainTokenRejected');
    },
  });

  // Deterministic state fixtures are exposed only in the dedicated browser-test build.
  // Production builds have no window hook and cannot mutate a live run from the console.
  if (import.meta.env.MODE === 'browser-test') {
    const applyFixture = (requestedRank: number): void => {
      const world = session.world;
      if (world === null) throw new Error('A browser fixture requires an active run');
      const rank = Math.max(1, Math.min(world.config.arsenal.masteryRanks, Math.floor(requestedRank)));
      const usesFor = (tracks: Readonly<Record<string, { readonly milestone: number }>>): number =>
        Math.ceil(Math.max(...Object.values(tracks).map((track) => track.milestone)) * rank / world.config.arsenal.masteryRanks);
      world.run.mode = 'endless';
      world.run.mastery.counters.blasterShots = usesFor(world.config.arsenal.starBlaster.stats);
      world.run.mastery.counters.beamEnergy = usesFor(world.config.arsenal.noseBeam.stats);
      world.run.mastery.counters.ionPulses = usesFor(world.config.arsenal.ionPulse.stats);
      world.run.mastery.counters.shieldSeconds = usesFor(world.config.arsenal.shieldCapacitor.stats);
      world.run.mastery.counters.thrustSeconds = usesFor(world.config.arsenal.rearJets.stats);
      world.run.components.structuralIntegrity = Math.ceil(world.config.endless.components.structuralIntegrity.steps * rank / world.config.arsenal.masteryRanks);
      world.flow.phase = 'active';
      world.flow.timer = 0;
      world.player.lives = 1;
      world.player.health = { shield: 76, shieldMax: 100, shieldRegen: 2, hull: 82, hullMax: 100, contactGrace: 0 };
      world.player.sinceHit = Infinity;
      world.player.starPower = 0;
      world.player.thrust = 1;
      world.player.braking = 1;
      world.player.vel = { x: 65, y: -35 };
      world.run.arsenal.blaster = true;
      world.run.arsenal.capacity = 100;
      world.run.arsenal.bullets = 76;
      world.run.arsenal.cooldown = 0.12;
      world.run.arsenal.alienLaser = true;
      world.run.arsenal.energyCapacity = 100;
      world.run.arsenal.energy = 76;
      world.run.arsenal.beam.status = 'firing';
      world.run.arsenal.beam.timer = 1;
      world.run.arsenal.beam.dual = rank >= 8;
      world.run.arsenal.beam.powerDown = 0;
      world.powers.shield.status = 'active';
      world.powers.shield.remaining = 5;
      world.powers.ionPulse.status = 'active';
      world.powers.ionPulse.remaining = 2;
      const center = { x: world.config.rules.arena.width / 2, y: world.config.rules.arena.height / 2 };
      const nextId = (): number => world.nextId++;
      if (world.config.enemiesByIndex.length !== 16) throw new Error('Expected all 16 Futuristic enemy variants in the browser fixture');
      world.enemies = world.config.enemiesByIndex.map((def, index) => {
        const pos = { x: 140 + (index % 4) * 330, y: 80 + Math.floor(index / 4) * 130 };
        return {
          id: nextId(), def, pos, prev: { ...pos }, vel: { x: 0, y: 0 }, hp: 100, heading: 0,
          frozen: 0, spawning: 0, speedScale: 1, cooldownScale: 1, pointsScale: 1, summoned: false, returns: false,
          lastPulse: 0,
          brain: { timer: 0, heading: 0, toggle: false, slot: null, phase: 0, side: 1 as const },
          attack: { phase: 'idle' as const, timer: 0, cooldown: 1, hasToken: false, tokenWait: 0, aim: 0, chosen: 'burst' as const, travelled: 0, beamId: null },
          dead: false,
        };
      });
      world.player.pos = { x: center.x, y: center.y + 250 };
      world.player.prev = { ...world.player.pos };
      world.playerShots = [{ id: nextId(), pos: { x: center.x + 70, y: center.y - 100 }, vel: { x: 0, y: -520 }, life: 1, damage: 10, dead: false }];
      world.projectiles = [{ id: nextId(), kind: 'meteor', radius: 12, fromBoss: true, skin: null, pos: { x: center.x - 100, y: center.y - 80 }, prev: { x: center.x - 100, y: center.y - 80 }, vel: { x: 20, y: 80 }, life: 4, age: 1, turnRate: 0, splitAfter: 0, splitCount: 0, splitSpeed: 0, dead: false }];
      // Both flight frames and one hit per enemy colour, clear of the other effects.
      for (const [index, colour] of ['teal', 'silver', 'blue', 'pink'].entries()) {
        for (const flight of [0, 1]) {
          spawnProjectile(world, { kind: 'burst', pos: { x: 40 + index * 40, y: center.y + 60 + flight * 70 }, angle: Math.PI / 2, speed: 80, fromBoss: false, skin: `enemy-shooter-${colour}` });
          const shot = world.projectiles.at(-1);
          if (shot !== undefined) shot.age = flight * 0.13;
        }
      }
      world.beams = [{ id: nextId(), kind: 'enemy', owner: 0, ownerIsBoss: false, skin: 'enemy-beam-shooter-teal', origin: { x: center.x - 180, y: center.y - 160 }, prevOrigin: { x: center.x - 180, y: center.y - 160 }, angle: Math.PI / 2, prevAngle: Math.PI / 2, baseAngle: Math.PI / 2, length: 300, width: 18, hitWidth: 18, telegraph: 0, active: 2, age: 1, prevAge: 1, trackRate: 0, sweep: 0, spin: 0, dead: false }];
      world.hazards = [{ id: nextId(), kind: 'blackHole', owner: 0, shape: { type: 'circle', x: center.x + 170, y: center.y + 70, r: 42 }, prevShape: { type: 'circle', x: center.x + 170, y: center.y + 70, r: 42 }, telegraph: 0, active: 2, age: 1, prevAge: 1, speed: 0, pull: 0, track: 0, dead: false }];
      world.collectables = (['goldStar', 'redRocket', 'shieldUpgrade', 'structuralElement', 'saveToken'] as const).map((kind, index) => ({
        id: nextId(), kind, pos: { x: center.x - 180 + index * 80, y: center.y + 130 }, life: 10, age: 1 + index * 0.1, fadeIn: 0, dead: false,
      }));
      world.purpleWaves = [{ origin: { x: center.x, y: center.y }, radius: 90, maxRadius: 180 }];
      world.spawners.radar = [{ pos: { x: center.x + 230, y: center.y - 170 }, timer: 2 }];
      // Also drops queued wreck explosions, which would surface in a later scene.
      effects.clear();
      effects.blast({ x: center.x - 90, y: center.y - 90 }, 'fire', 120, 0.5);
      effects.blast({ x: center.x + 300, y: center.y - 60 }, 'plasma', 120, 0.5);
      effects.update(0.1);
      for (const [index, colour] of ['teal', 'silver', 'blue', 'pink'].entries()) {
        world.events.emit('projectile:hit', { kind: 'burst', skin: `enemy-shooter-${colour}`, radius: 8, pos: { x: 40 + index * 60, y: center.y + 210 }, heading: Math.PI / 2 });
      }
      effects.update(0.1);
      effects.ring({ x: center.x + 80, y: center.y - 20 }, '#7fd4ff', 12, 110, 0.8, 5);
      effects.popup({ x: center.x + 100, y: center.y + 100 }, '+250');
      effects.hitTint = 0.35;
      renderer.render(world, 1, 0);
      hud.update(world);
    };
    Object.defineProperty(window, '__STAR_EATER_TEST__', {
      configurable: false,
      enumerable: false,
      value: {
        world: () => session.world,
        activeStyle: () => sprites.style,
        shipLayers: () => session.world === null ? [] : shipLayers(session.world, flownLook(), sprites.style),
        spriteAvailable: (name: string, color: string, size: number) => sprites.get(name, color, size) !== null,
        enemySpriteStatus: () => session.world?.config.enemiesByIndex.map((def) => ({ id: def.id, loaded: sprites.get(def.sprite, def.color, def.size) !== null })) ?? [],
        applyFixture,
        showNoticeFixture: () => {
          const world = session.world;
          if (world === null) throw new Error('A browser notice fixture requires an active run');
          world.events.emit('powerup:unlocked', { id: 'radar' });
        },
        applyBossFlashCutsceneFixture: () => {
          const world = session.world;
          if (world?.bosses.some((boss) => !boss.dead) !== true) {
            throw new Error('A browser boss-flash fixture requires an active boss');
          }
          // The flash is the end of a wreck, so production shows it only during the defeat scene.
          world.flow.phase = 'bossDefeat';
          world.flow.timer = Number.POSITIVE_INFINITY;
          effects.flash = 1;
          cutscene.sync(world, true);
          renderer.render(world, 1, 0);
        },
        applyWreckFixture: () => {
          const world = session.world;
          const boss = world?.bosses.find((entry) => !entry.dead);
          if (world === null || boss === undefined) throw new Error('A browser wreck fixture requires an active boss');
          effects.bossDeath(boss.def.id, boss.pos, boss.def.size);
          renderer.render(world, 1, 0);
        },
        pause: () => { session.pause(); },
        resume: () => { session.resume(); },
        render: () => {
          if (session.world !== null) {
            hud.update(session.world);
            missionPanel.update(session.world);
          }
          renderer.render(session.world, 1, 0);
        },
      },
    });
  }

  const openSettings = (): void => {
    settingsModal.render();
    detach(modals.open(settingsModal.dialog, { dismissable: true }), 'settings.openRejected');
  };
  // The start window opens by itself only when the page loads.
  const backToTitle = (): Promise<void> => {
    startWindow.rest();
    // Perhaps the server answers again.
    if (!serverAnswers) detach(best.update(), 'best.updateRejected');
    return showIntro();
  };
  const testerDesk = new TesterDesk({
    transport: accountBar?.transport ?? null,
    account: () => (testLevel === null ? accountBar?.account ?? null : null),
    modals,
    intro,
    session,
    style: () => sprites.style,
    santa: () => santa?.flying === true,
  });
  const recordingButtons = new RecordingButtons({
    recorder: playRecorder,
    allowed: testsGame,
    now: () => new Date(),
    say: (message) => {
      announcer.say(message);
    },
  });
  const installOffer = new InstallOffer({ source: installSource, modals, storage, intro, now: () => Date.now() });
  const pauseWindow = new PauseWindow({
    modals,
    session,
    audio,
    slots: () => cloud?.slots ?? null,
    muted: () => settings.muted,
    mute: (muted) => {
      changeSettings({ ...settings, muted });
    },
    opening: () => {
      testerDesk.paused();
      recordingButtons.sync();
    },
    openSettings,
    say: (message) => {
      announcer.say(message);
    },
    backToTitle,
  });
  const togglePause = (): void => {
    pauseWindow.open();
  };
  const touchScreen = window.matchMedia('(pointer: coarse)');
  const portrait = window.matchMedia('(orientation: portrait)');
  const landscape = new LandscapePlay({
    root: document.documentElement,
    screen: browserScreen,
    touch: touchScreen,
    portrait,
    lockEnabled: () => settings.landscapeLock,
    pause: togglePause,
  });
  session.fsm.onChange((_from, to) => {
    if (to === 'over' || to === 'victory') installOffer.runEnded();
    if (to === 'title') {
      santa?.left();
      landscape.leave();
    }
    // Resume is a tap: the moment the browser allows fullscreen again.
    if (to === 'playing') detach(landscape.play(), 'play.turnRejected');
  });
  // The browser gives the full screen and the lock only from a tap, so every tap may ask for them.
  document.addEventListener('click', () => {
    detach(landscape.hold(), 'play.holdRejected');
  });
  const turnPrompt = new TurnPrompt({
    touch: touchScreen,
    portrait,
    // Before the film and after it, but never over it.
    wanted: () => settings.landscapeLock && !opening.playing,
    canTurn: browserScreen.canLock(),
    turn: () => {
      detach(landscape.hold(), 'play.holdRejected');
    },
    stay: () => {
      changeSettings({ ...settings, landscapeLock: false });
    },
    settled: () => {
      opening.begin();
      // An invitation that came during the film or the question has waited.
      santa?.sync();
    },
  });
  // The theme plays with the film where the browser allows sound before the first press.
  detach(soundAllowed().then(async (allowed) => {
    if (allowed) await audio.unlock();
    else if (!settings.muted && !settings.musicMuted && settings.musicVolume > 0) opening.offerSound();
  }), 'audio.openingRejected');
  detach(opening.over.then(() => {
    turnPrompt.sync();
  }), 'play.turnPromptRejected');
  syncScreen = () => {
    turnPrompt.sync();
    if (!settings.landscapeLock) detach(landscape.release(), 'play.releaseRejected');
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
      if (action === 'warp') detach(warp.open(), 'warp.openRejected');
    },
  });
  const warp = new WarpPrompt({
    modals,
    session,
    audio,
    say: (message) => {
      announcer.say(message);
    },
  });
  const touch = new TouchInput({
    zone: byId('touch-zone', HTMLElement),
    stick: byId('touch-stick', HTMLElement),
    knob: byId('touch-knob', HTMLElement),
    shield: byId('touch-shield', HTMLButtonElement),
    ion: byId('touch-ion', HTMLButtonElement),
    fire: byId('touch-fire', HTMLButtonElement),
    beam: byId('touch-beam', HTMLButtonElement),
  }, () => settings.touchSize);
  const pad = new GamepadInput();

  byId('btn-pause', HTMLButtonElement).addEventListener('click', togglePause);
  byId('btn-mute', HTMLButtonElement).addEventListener('click', toggleMute);
  consoleSound.addEventListener('click', toggleMute);
  consoleMusic.addEventListener('click', () => {
    changeSettings({ ...settings, musicMuted: !settings.musicMuted });
  });
  document.addEventListener('visibilitychange', () => {
    audio.setHidden(document.hidden);
    if (document.hidden) {
      scenes.skipAll();
      togglePause();
      detach(stats.flush(true), 'stats.flushRejected');
    }
  });
  window.addEventListener('blur', () => {
    // The scene of a new game may end on its own: nothing runs yet.
    if (session.state !== 'title') scenes.skipAll();
    togglePause();
  });

  /** The rank of whoever plays on this device. */
  const ownRank = (): PilotRank => {
    const account = accountBar?.account ?? null;
    return pilotRank(
      {
        registered: account !== null,
        // Staff tiers do not say whether the campaign is done; this device's synced progress does.
        campaignCompleted: account?.tier === 'ace' || (account !== null && isStaffRole(account.role) && loadMeta(storage).endlessUnlocked),
        fullyUpgraded: loadProfile(storage).badges.includes(ELITE_BADGE),
        joinedAt,
        given: account?.givenRank ?? null,
      },
      Date.now(),
    );
  };
  const ownStanding = (): Standing => ({ rank: ownRank(), role: accountBar?.account?.role ?? null });
  const best = new BestScoreBadge(byId('global-best', HTMLElement), byId('global-best-number', HTMLElement), leaderboard, () => deviceBest(storage), (name) => (name === accountBar?.account?.nickname ? ownStanding() : { rank: 'rookie', role: null }), (reached) => {
    serverAnswers = reached;
    lightLamps();
  });
  window.addEventListener('offline', () => {
    serverAnswers = false;
    lightLamps();
  });
  window.addEventListener('online', () => {
    detach(best.update(), 'best.updateRejected');
  });
  const runEnd = new RunEndDialogs({
    modals,
    session,
    scoreSubmitted: () => {
      detach(best.update(), 'best.updateRejected');
    },
    backToTitle,
    again: (mode) => {
      beginPlay();
      return play(mode);
    },
    summary: () => runSummary.lines(),
    tiles: () => runSummary.tiles(),
    gate: survivalGate,
    santaSettled: () => santa?.settle() ?? Promise.resolve(true),
  });

  const nameInput = byId('intro-name', HTMLInputElement);
  const introNameField = new IntroName(
    nameInput,
    byId('intro-name-hint', HTMLElement),
    () => accountBar?.account ?? null,
    () => settings.playerName,
  );
  introName = introNameField;
  const assistInput = byId('intro-assist', HTMLInputElement);
  // The start tap is the moment the browser allows sound, fullscreen and the lock.
  const beginPlay = (): void => {
    detach(audio.unlock(), 'audio.unlockRejected');
    detach(landscape.enter(), 'play.enterRejected');
  };
  onChosenRun(intro, landscape, beginPlay);
  nameInput.addEventListener('input', () => {
    nameInput.setCustomValidity('');
    greet();
  });
  const usableName = (): boolean => {
    const raw = nameInput.value.trim();
    if (raw === '' || playerNameSchema.safeParse(raw).success) return true;
    startWindow.open('pilot');
    nameInput.setCustomValidity(t('intro.nameHint'));
    nameInput.reportValidity();
    return false;
  };
  new ModeLauncher({
    config,
    storage,
    modals,
    popup,
    intro,
    gate: survivalGate,
    saves: () => cloud?.saves ?? NO_SAVES,
    campaignFinished: hasCampaignRewards,
    phone: () => intro.dataset['view'] !== 'desk',
    ready: usableName,
    testing: () => testedDifficulty() !== null || testShip.level !== null,
  }).wire();
  const openNested = (dialog: HTMLDialogElement): void => {
    detach(modals.open(dialog, { dismissable: true }), 'modal.openRejected');
  };
  byId('intro-rules', HTMLButtonElement).addEventListener('click', () => {
    rulesModal.render();
    openNested(rulesModal.dialog);
  });
  byId('intro-scores', HTMLButtonElement).addEventListener('click', () => {
    detach(playWhile(audio, WINNER_THEME, modals.open(scores.dialog, { dismissable: true })), 'scores.musicRejected');
    detach(scores.show(), 'scores.showRejected');
  });
  const hangarDoor = new HangarDoor({
    config,
    modals,
    progress: () => hangarForRun(storage),
    testShip,
    levels: () => componentsFromHangar(config.endless, hangarForRun(storage)),
    profile: () => accountBar?.profile ?? null,
    save: (update) => accountBar?.saveProfile(update) ?? Promise.resolve(),
    click: () => {
      audio.play('ui-metal-click');
    },
    calm: () => settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  const openHangar = (): void => {
    detach(hangarDoor.open(), 'hangar.openRejected');
  };
  byId('intro-hangar', HTMLButtonElement).addEventListener('click', openHangar);
  byId('intro-settings', HTMLButtonElement).addEventListener('click', openSettings);

  const santaDoor = new SantaDoor({
    transport: accountBar?.transport ?? null,
    // The tab of a test starts by itself: no invitation over it.
    account: () => (testLevel === null ? accountBar?.account ?? null : null),
    modals,
    intro,
    session: () => session,
    styles,
    leave: () => pauseWindow.leave(),
  });
  santa = santaDoor;
  const accountStart = accountBar?.start() ?? Promise.resolve();
  // One question at a time: the survey first.
  const askPlayer = async (): Promise<void> => {
    await Promise.all([accountStart, opening.over]);
    if (!(await testerDesk.offerSurvey())) await installOffer.offer();
  };
  const askOnStart = (): void => {
    detach(askPlayer(), 'intro.askRejected');
  };
  const trial = new DifficultyTrial({
    level: testLevel,
    allowed: () => testedDifficulty() !== null,
    account: accountStart,
    start: () => {
      modals.close(intro, 'endless');
    },
    refuse: (message) => {
      startWindow.problem(message);
    },
    session,
    notice,
    say: (message) => {
      announcer.say(message);
    },
    warpKey: () => settings.bindings.warp,
  });
  const waitForIntro = (): Promise<string> => {
    detach(trial.begin(), 'difficulty.trialRejected');
    syncIntroProgress();
    introNameField.sync();
    greet();
    assistInput.checked = settings.assist;
    if (intro.open) {
      askOnStart();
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
    const answer = modals.open(intro, { dismissable: false });
    santaDoor.sync();
    askOnStart();
    return answer;
  };

  const showIntro = async (): Promise<void> => {
    audio.playMusic(MENU_THEME);
    scenes.prepareIntro();
    // A finished or abandoned run may have grown the hangar: merge it into the account.
    detach(cloud?.sync.push(), 'cloud.pushRejected');
    await play(await chooseRun(waitForIntro));
  };

  /** Start what the start screen answered: a mode, a saved game or Santa Adventure. */
  const play = async (choice: string): Promise<void> => {
    const admin = adminAvailable ? settings.adminPlay : NO_ADMIN_PLAY;
    const invincible = dev.invincible || admin.indestructible;
    // The dev ?invincible run has always allowed level jumps.
    const testing = choice === 'endless' && testedDifficulty() !== null;
    const warpAllowed = dev.invincible || admin.warp || testing;
    warp.enabled = warpAllowed;
    const startLevel = dev.startLevel;
    const parsed = playerNameSchema.safeParse(nameInput.value);
    const name = parsed.success ? parsed.data : fallbackName();
    // The nickname is not a guest name: keep the saved one for when the player signs out.
    const playerName = introNameField.locked ? settings.playerName : parsed.success ? parsed.data : '';
    changeSettings({ ...settings, playerName, assist: assistInput.checked });
    showPilotTag(name, ownStanding());
    keyboard.reset();
    byId('game', HTMLElement).focus();
    if (isSaveSlot(choice)) {
      const resumable = await cloud?.resume(choice);
      if (resumable === undefined || resumable === null) {
        startWindow.problem(t('saves.resumeFailed'));
        await showIntro();
        return;
      }
      startWindow.problem('');
      warp.enabled = false;
      session.resumeFrom({ name, options: { disableInversion: settings.disableInversion }, ...resumable });
      return;
    }
    const tokens = cloud?.tokensForRun();
    if (isSantaChoice(choice)) {
      warp.enabled = false;
      const started = await santaDoor.start(choice, { name, options: { disableInversion: settings.disableInversion }, ...(tokens === undefined ? {} : { tokens }) });
      if (started) return;
      const title = showIntro();
      santaDoor.refused();
      await title;
      return;
    }
    const shipLevel = choice === 'endless' ? testShip.level : null;
    const stored = choice === 'endless' && !testing && shipLevel === null ? loadEndlessRun(storage) : null;
    const introduced = stored === null && !testing && shipLevel === null && await scenes.show('main-intro');
    await session.start({
      mode: choice === 'endless' ? 'endless' : 'campaign',
      assist: assistInput.checked,
      name,
      options: { disableInversion: settings.disableInversion, invincible, warp: warpAllowed, killerRam: admin.killerRam },
      ...(startLevel === null || choice === 'endless' ? {} : { startLevel }),
      ...(shipLevel === null ? {} : { testShip: shipLevel }),
      ...(tokens === undefined ? {} : { tokens }),
      ...(stored === null ? {} : { resume: stored }),
    });
    if (testing) trial.flying();
    // The player looked away during the scene: the run waits.
    if (introduced && !document.hasFocus()) togglePause();
  };

  applySettings();
  listenToMuted((muted) => {
    changeSettings({ ...settings, muted });
  });
  detach(best.update(), 'best.updateRejected');
  detach(accountStart.then(() => {
    accountKnown = true;
    lightLamps();
  }), 'accounts.startRejected');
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
  const bcRecorder = new StarEaterBcRecorder();
  let lastRecordedScore = 0;

  // Only on the development server: the build drops it with its AI runtime.
  const autopilot = import.meta.env.DEV ? devAutopilot() : null;

  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'F8') {
      if (bcRecorder.isRecording()) {
        bcRecorder.stop();
        bcRecorder.downloadJsonLines();
        logger.info('ai.bc.stopped', { frames: bcRecorder.getFrameCount() });
      } else {
        bcRecorder.start();
        lastRecordedScore = session.world?.run.score ?? 0;
        logger.info('ai.bc.started', {});
      }
    } else if (ev.key === 'F9') autopilot?.toggle();
  });

  (window as unknown as Record<string, unknown>)['__starEaterAi'] = {
    bcRecorder,
    ...(autopilot === null ? {} : { setAutopilot: (enabled: boolean) => { autopilot.set(enabled); } }),
  };

  let last = performance.now();
  const redraw = new FrozenThrottle();
  const levelMusic = new LevelMusic(audio);
  const showMusic = connectMusicDisplays({
    music: audio,
    bpm: (piece) => gameScore()[piece].bpm,
    style: () => styles.current,
    still: () => settings.reducedMotion,
    running: () => session.state !== 'title' && !scenes.busy,
  });
  startLoop({
    step(dt) {
      pad.poll(connectedPads(navigator));
      if (opening.playing) {
        if (pad.takeAny()) opening.skip();
        return;
      }
      if (scenes.busy) {
        if (pad.takeAny()) scenes.press();
        return;
      }
      if (pad.takePause()) togglePause();
      const snap = readSnapshot(keyboard, touch, pad);
      if (session.state !== 'playing') return;
      const world = session.world;
      let effectiveSnap: InputSnapshot = {
        ...snap,
        fireHeld: fireToggle.update(snap.fireHeld, settings.holdToggle),
        beamHeld: beamToggle.update(snap.beamHeld, settings.holdToggle),
      };
      if (world !== null && autopilot !== null) effectiveSnap = autopilot.drive(world, effectiveSnap);
      if (world !== null && bcRecorder.isRecording()) {
        const obs = extractWorldObservation(world);
        const deltaScore = world.run.score - lastRecordedScore;
        lastRecordedScore = world.run.score;
        bcRecorder.record(obs, snapshotToAgentAction(effectiveSnap, world.player.facing), deltaScore * 0.01, false);
      }
      session.step(effectiveSnap, dt);
    },
    render(alpha) {
      const now = performance.now();
      const frameDt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const world = session.world;
      const frozen = session.state !== 'playing' || scenes.busy;
      // The HUD first: Retro paints a copy of it.
      if (world !== null) {
        hud.update(world);
        missionPanel.update(world);
        levelMusic.follow(world);
      }
      if (redraw.due(now, frozen, renderer.dirty)) renderer.render(world, frozen ? 1 : alpha, frozen ? 0 : frameDt);
      showMusic(now);
      audio.setLoops(frozen || world === null ? NO_LOOPS : shipLoops(world, gameSounds().hullAlarm));
      cutscene.sync(scenes.covers(world) ? null : world, frozen);
      notice.sync(frozen ? 0 : frameDt);
      parallax.update(world);
    },
    fault(error) {
      logger.error('loop.fault', errorContext(error));
      audio.setLoops(NO_LOOPS);
      audio.playMusic(null);
      showFatal('error.crash');
    },
  });

  await showIntro();
}
