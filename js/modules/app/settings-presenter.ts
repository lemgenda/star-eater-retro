/**
 * Applies saved settings to the page: language, audio levels, motion and
 * font preferences, and the HUD mute button.
 */
import type { AudioPort } from '../audio/audio-port.ts';
import type { Settings } from '../persistence/settings.ts';
import { applyStaticText } from '../ui/dom.ts';
import { pickLocale, setLocale, t } from '../ui/i18n.ts';

// Literal paths, so Vite rewrites them to the hashed build assets.
const SOUND_ON_ICON = new URL('../../../assets/images/branding/hud-controls-sound-on.svg', import.meta.url).href;
const SOUND_OFF_ICON = new URL('../../../assets/images/branding/hud-controls-sound-off.svg', import.meta.url).href;
const MODERN_SOUND_ON_ICON = new URL('../../../assets/images/styles/modern/hud/hud-controls-sound-on.svg', import.meta.url).href;
const MODERN_SOUND_OFF_ICON = new URL('../../../assets/images/styles/modern/hud/hud-controls-sound-off.svg', import.meta.url).href;

export interface SettingsTargets {
  readonly audio: Pick<AudioPort, 'setVolume' | 'setMuted'>;
  /** Everything that animates and honours the reduced-motion option. */
  readonly motion: readonly { reducedMotion: boolean }[];
  readonly muteButton: HTMLButtonElement;
  readonly muteIcon: HTMLImageElement;
  /** Views with text of their own, redrawn after a language change. */
  readonly relocalise: () => void;
}

export function presentSettings(settings: Settings, targets: SettingsTargets): void {
  const locale = pickLocale(settings.locale, navigator.languages);
  setLocale(locale);
  document.documentElement.lang = locale;
  applyStaticText();
  targets.relocalise();
  targets.audio.setVolume('music', settings.musicVolume);
  targets.audio.setVolume('sfx', settings.sfxVolume);
  targets.audio.setMuted(settings.muted);
  // Opt-in only: a game's motion is the point, so the system setting is not followed.
  for (const target of targets.motion) target.reducedMotion = settings.reducedMotion;
  document.body.classList.toggle('readable-font', settings.readableFont);
  document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  targets.muteButton.setAttribute('aria-pressed', String(settings.muted));
  targets.muteButton.setAttribute('aria-label', t(settings.muted ? 'hud.unmute' : 'hud.mute'));
  const soundIcon = settings.muted ? 'sound-off' : 'sound-on';
  targets.muteIcon.dataset['styleIcon'] = soundIcon;
  const modern = document.body.dataset['style'] === 'modern';
  if (modern) {
    targets.muteIcon.src = settings.muted ? MODERN_SOUND_OFF_ICON : MODERN_SOUND_ON_ICON;
  } else {
    targets.muteIcon.src = settings.muted ? SOUND_OFF_ICON : SOUND_ON_ICON;
  }
}
