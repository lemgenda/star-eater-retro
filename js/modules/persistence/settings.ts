/** Player settings (spec 14 and 16). */
import * as z from 'zod';
import { STORAGE_KEYS, type StoragePort } from './storage-port.ts';

export const ACTIONS = ['up', 'down', 'left', 'right', 'shield', 'ion', 'fire', 'beam', 'pause', 'mute'] as const;
export type Action = (typeof ACTIONS)[number];

export const DEFAULT_BINDINGS: Readonly<Record<Action, readonly string[]>> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  shield: ['KeyQ'],
  ion: ['KeyE'],
  fire: ['Space'],
  beam: ['KeyF'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
};

const volume = z.number().min(0).max(1);
/** Settings saved before an action existed get its default keys. */
const binding = (action: Action) =>
  z
    .array(z.string().max(32))
    .max(3)
    .default(() => [...DEFAULT_BINDINGS[action]]);
const bindings = z.object(
  Object.fromEntries(ACTIONS.map((a) => [a, binding(a)])) as Record<Action, ReturnType<typeof binding>>,
);

export const settingsSchema = z.object({
  locale: z.enum(['en', 'hr']).nullable(),
  musicVolume: volume,
  sfxVolume: volume,
  muted: z.boolean(),
  reducedMotion: z.boolean(),
  disableInversion: z.boolean(),
  readableFont: z.boolean(),
  singleKeyShortcuts: z.boolean(),
  /** Press to start and stop hold-to-fire weapons; defaults off for older saves. */
  holdToggle: z.boolean().default(false),
  assist: z.boolean(),
  playerName: z.string().max(12),
  bindings,
});

export type Settings = z.infer<typeof settingsSchema>;

export const defaultSettings = (): Settings => ({
  locale: null,
  musicVolume: 0.5,
  sfxVolume: 0.7,
  muted: false,
  reducedMotion: false,
  disableInversion: false,
  readableFont: false,
  singleKeyShortcuts: true,
  holdToggle: false,
  assist: false,
  playerName: '',
  bindings: Object.fromEntries(ACTIONS.map((a) => [a, [...DEFAULT_BINDINGS[a]]])) as Record<Action, string[]>,
});

export function loadSettings(storage: StoragePort): Settings {
  return storage.read(STORAGE_KEYS.settings, settingsSchema) ?? defaultSettings();
}

export function saveSettings(storage: StoragePort, settings: Settings): void {
  storage.write(STORAGE_KEYS.settings, settings);
}
