/**
 * Applies saved settings to the page: language, audio levels, motion and
 * font preferences, and the sound switches.
 */
import type { AudioPort } from '../audio/audio-port.ts';
import type { Settings } from '../persistence/settings.ts';
import { applyStaticText } from '../ui/dom.ts';
import { browserHints, pickLocale, setLocale } from '../ui/i18n.ts';
import type { MuteButtons } from '../ui/mute-buttons.ts';
import type { Locale } from '../../../shared/locales.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';

export interface SettingsTargets {
  /** The language of the account, for a device without a choice of its own. */
  readonly accountLocale: Locale | null;
  readonly audio: Pick<AudioPort, 'setVolume' | 'setMuted'>;
  /** Everything that animates and honours the reduced-motion option. */
  readonly motion: readonly { reducedMotion: boolean }[];
  readonly mutes: Pick<MuteButtons, 'show'>;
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
  document.documentElement.style.setProperty('--background-dim', String(settings.backgroundDim));
  document.body.classList.toggle('readable-font', settings.readableFont);
  document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  const style = (document.body.dataset['style'] as VisualStyleId | undefined) ?? settings.visualStyle;
  targets.mutes.show(settings, style);
}
