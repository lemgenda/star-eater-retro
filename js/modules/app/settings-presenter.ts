/**
 * Applies saved settings to the page: language, audio levels, motion and
 * font preferences, and the HUD mute button.
 */
import type { AudioPort } from '../audio/audio-port.ts';
import type { Settings } from '../persistence/settings.ts';
import { applyStaticText } from '../ui/dom.ts';
import { browserHints, pickLocale, setLocale, t } from '../ui/i18n.ts';
import { setHudIcon } from '../ui/modern-hud-icons.ts';
import type { Locale } from '../../../shared/locales.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';

// Literal paths, so Vite rewrites them to the hashed build assets.

export interface SettingsTargets {
  /** The language of the account, for a device without a choice of its own. */
  readonly accountLocale: Locale | null;
  readonly audio: Pick<AudioPort, 'setVolume' | 'setMuted'>;
  /** Everything that animates and honours the reduced-motion option. */
  readonly motion: readonly { reducedMotion: boolean }[];
  readonly muteButton: HTMLButtonElement;
  readonly muteIcon: HTMLImageElement;
  /** The two sound buttons on the console of the start screen. */
  readonly consoleMutes: { readonly music: HTMLButtonElement; readonly all: HTMLButtonElement };
  /** Views with text of their own, redrawn after a language change. */
  readonly relocalise: () => void;
}

export function presentSettings(settings: Settings, targets: SettingsTargets): void {
  const locale = pickLocale({ device: settings.locale, account: targets.accountLocale, ...browserHints() });
  setLocale(locale);
  document.documentElement.lang = locale;
  applyStaticText();
  targets.relocalise();
  targets.audio.setVolume('music', settings.musicMuted ? 0 : settings.musicVolume);
  targets.audio.setVolume('sfx', settings.sfxVolume);
  targets.audio.setMuted(settings.muted);
  // Opt-in only: a game's motion is the point, so the system setting is not followed.
  for (const target of targets.motion) target.reducedMotion = settings.reducedMotion;
  document.body.classList.toggle('readable-font', settings.readableFont);
  document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  targets.muteButton.setAttribute('aria-pressed', String(settings.muted));
  targets.consoleMutes.music.setAttribute('aria-pressed', String(settings.musicMuted));
  targets.consoleMutes.all.setAttribute('aria-pressed', String(settings.muted));
  targets.muteButton.setAttribute('aria-label', t(settings.muted ? 'hud.unmute' : 'hud.mute'));
  const style = (document.body.dataset['style'] as VisualStyleId | undefined) ?? settings.visualStyle;
  setHudIcon(targets.muteIcon, settings.muted ? 'hud-controls-sound-off.svg' : 'hud-controls-sound-on.svg', style);
}
