/** Player settings (spec 14 and 16). */
import * as z from 'zod';
import { NAME_MAX } from '../../../shared/leaderboard-contract.ts';
import { LOCALES } from '../../../shared/locales.ts';
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS } from '../../../shared/visual-styles.ts';
import { STORAGE_KEYS } from './storage-keys.ts';
import type { StoragePort } from './storage-port.ts';

export const ACTIONS = ['up', 'down', 'left', 'right', 'shield', 'ion', 'fire', 'beam', 'pause', 'warp', 'mute'] as const;
export type Action = (typeof ACTIONS)[number];

/** Two key sets: one for the left hand around WASD, one for the right around the arrows. */
export const KEY_SETS = 2;
/** Each action's keys, one per set; '' leaves a set without a key. */
export type KeyPair = readonly [string, string];

/** Actions with one key only: the set 2 slot stays empty. */
export const SINGLE_KEY_ACTIONS: ReadonlySet<Action> = new Set<Action>(['pause', 'warp', 'mute']);
/** Actions shown and bound only for accounts with the `devTools` right. */
export const ADMIN_ACTIONS: ReadonlySet<Action> = new Set<Action>(['warp']);

export const DEFAULT_BINDINGS: Readonly<Record<Action, KeyPair>> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  shield: ['KeyQ', 'Slash'],
  ion: ['KeyE', 'Period'],
  fire: ['Space', 'ControlRight'],
  beam: ['KeyF', 'ShiftRight'],
  pause: ['Escape', ''],
  warp: ['KeyR', ''],
  mute: ['KeyM', ''],
};

/** A fresh bindings record; the pairs are read-only, so they may be shared. */
export const defaultBindings = (): Record<Action, KeyPair> => ({ ...DEFAULT_BINDINGS });

const volume = z.number().min(0).max(1);
/**
 * Saved keys become one per set. Settings saved before an action or a set
 * existed get the default for the missing slot.
 */
const binding = (action: Action) =>
  z
    .array(z.string().max(32))
    .max(3)
    .default(() => [...DEFAULT_BINDINGS[action]])
    .transform((codes): KeyPair => {
      const fallback = DEFAULT_BINDINGS[action];
      return [codes[0] ?? fallback[0], SINGLE_KEY_ACTIONS.has(action) ? '' : (codes[1] ?? fallback[1])];
    });
const bindings = z.object(
  Object.fromEntries(ACTIONS.map((a) => [a, binding(a)])) as Record<Action, ReturnType<typeof binding>>,
);

/** Admin test-run options (accounts design Section 5); honoured only with the `devTools` right. */
const adminPlaySchema = z.object({
  /** Permanent shield. */
  indestructible: z.boolean(),
  /** The warp key opens a box to type a level and jump there. */
  warp: z.boolean(),
  /** Touching an enemy or a boss destroys it. */
  killerRam: z.boolean(),
});
export type AdminPlay = z.infer<typeof adminPlaySchema>;
export const NO_ADMIN_PLAY: AdminPlay = { indestructible: false, warp: false, killerRam: false };

/** Limits of the touch settings: the smallest button stays 44 px (WCAG 2.5.5) and the faintest can still be seen. */
export const TOUCH_SIZE = { min: 0.8, max: 1.2 } as const;
export const TOUCH_OPACITY = { min: 0.4, max: 1 } as const;
/** How much darker the background of a run may get; its darkest still shows that the ship moves. */
export const BACKGROUND_DIM = { min: 0, max: 0.8 } as const;

const settingsSchema = z.object({
  locale: z.enum(LOCALES).nullable(),
  musicVolume: volume,
  sfxVolume: volume,
  muted: z.boolean(),
  /** Only the music; off for older saves. */
  musicMuted: z.boolean().default(false),
  reducedMotion: z.boolean(),
  /** Films and drawn scenes at the start, the bosses and the end; defaults on for older saves. */
  cutScenes: z.boolean().default(true),
  disableInversion: z.boolean(),
  readableFont: z.boolean(),
  singleKeyShortcuts: z.boolean(),
  /** Press to start and stop hold-to-fire weapons; defaults off for older saves. */
  holdToggle: z.boolean().default(false),
  /** Phones and tablets: fullscreen and landscape while a run is on; defaults on for older saves. */
  landscapeLock: z.boolean().default(true),
  /** Touch controls: size, visibility and hand; normal, full and right for older saves. */
  touchSize: z.number().min(TOUCH_SIZE.min).max(TOUCH_SIZE.max).default(1),
  touchOpacity: z.number().min(TOUCH_OPACITY.min).max(TOUCH_OPACITY.max).default(1),
  leftHanded: z.boolean().default(false),
  /** 0 shows the background as its style draws it, also for older saves. */
  backgroundDim: z.number().min(BACKGROUND_DIM.min).max(BACKGROUND_DIM.max).default(0),
  /** Phones: vibrate on hits and when the Ion Pulse is ready. */
  vibration: z.boolean().default(true),
  assist: z.boolean(),
  playerName: z.string().max(NAME_MAX),
  bindings,
  adminPlay: adminPlaySchema.default(() => ({ ...NO_ADMIN_PLAY })),
  /** The device's presentation style (D-14); a missing or unknown value is the default. */
  visualStyle: z.enum(VISUAL_STYLE_IDS).catch(DEFAULT_VISUAL_STYLE),
});

export type Settings = z.infer<typeof settingsSchema>;

export const defaultSettings = (): Settings => ({
  locale: null,
  musicVolume: 0.2,
  sfxVolume: 0.5,
  muted: false,
  musicMuted: false,
  reducedMotion: false,
  cutScenes: true,
  disableInversion: false,
  readableFont: false,
  singleKeyShortcuts: true,
  holdToggle: false,
  landscapeLock: true,
  touchSize: 1,
  touchOpacity: 1,
  leftHanded: false,
  backgroundDim: 0,
  vibration: true,
  assist: false,
  playerName: '',
  bindings: defaultBindings(),
  adminPlay: { ...NO_ADMIN_PLAY },
  visualStyle: DEFAULT_VISUAL_STYLE,
});

export function loadSettings(storage: StoragePort): Settings {
  return storage.read(STORAGE_KEYS.settings, settingsSchema) ?? defaultSettings();
}

export function saveSettings(storage: StoragePort, settings: Settings): void {
  storage.write(STORAGE_KEYS.settings, settings);
}
