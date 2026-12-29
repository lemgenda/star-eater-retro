/**
 * What a game mode offers when its button is pressed: go on with the run in
 * progress or go back to its latest checkpoint, load a saved game, or start a new run, in this order.
 */
import { isManualSlot, slotForMode, type SaveSummary, type TokenPurse } from '../../../shared/progress-contract.ts';
import type { Checkpoint, GameMode } from '../world/types.ts';
import type { Choice } from './choice-popup.ts';
import { getLocale, t } from './i18n.ts';

/** The answers that are not a save slot. */
export const RUN_CHOICES = { resume: 'resume', checkpoint: 'checkpoint', load: 'load', fresh: 'fresh' } as const;

/** A run of LemNet: there is nothing to go on with yet. */
export const LEMNET_CHOICE = 'lemnet';

export interface StartState {
  /** The level of the Survival run kept on this device, or null. */
  readonly storedLevel: number | null;
  /** The latest checkpoint of that run, when going back to it makes a difference. */
  readonly checkpoint: Checkpoint | null;
  readonly saves: readonly SaveSummary[];
  readonly tokens: TokenPurse;
}

export const manualSaves = (saves: readonly SaveSummary[], mode?: GameMode): readonly SaveSummary[] =>
  saves.filter((save) => isManualSlot(save.slot) && (mode === undefined || save.mode === mode));

function current(mode: GameMode, state: StartState): Choice[] {
  const slot = slotForMode(mode);
  const kept = state.saves.find((save) => save.slot === slot);
  const stored = mode === 'endless' ? state.storedLevel : null;
  const survival = mode === 'endless';
  const choices: Choice[] = [];
  if (stored !== null) choices.push({ value: RUN_CHOICES.resume, label: t('start.goOnSurvival', { level: stored }) });
  if (stored !== null && state.checkpoint !== null) {
    const { level, score } = state.checkpoint;
    choices.push({ value: RUN_CHOICES.checkpoint, label: t('start.checkpoint', { level }), warning: t('start.losesLevel', { level: stored, score }) });
  }
  // The same run is often kept twice: here and in the account.
  if (kept !== undefined && kept.level !== stored) {
    const label = t(survival ? 'start.goOnSurvival' : 'start.goOnCampaign', { level: kept.level });
    choices.push({ value: slot, label, ...(stored === null ? {} : { note: t('start.fromAccount') }) });
  }
  return choices;
}

export function startOptions(mode: GameMode, state: StartState): readonly Choice[] {
  const going = current(mode, state);
  const survival = mode === 'endless';
  const saved = manualSaves(state.saves, mode).length > 0;
  const { load } = state.tokens;
  const fresh: Choice = going.length === 0
    ? { value: RUN_CHOICES.fresh, label: t(survival ? 'start.newSurvival' : 'start.newCampaign'), assist: true }
    : {
        value: RUN_CHOICES.fresh,
        label: t(survival ? 'start.restartSurvival' : 'start.restartCampaign'),
        warning: t(survival ? 'start.losesSurvival' : 'start.losesCampaign'),
        assist: true,
      };
  return [
    ...going,
    ...(saved
      ? [{ value: RUN_CHOICES.load, label: t('start.load'), note: load === 0 ? t('start.noLoadToken') : t('start.loadCost', { count: load }), off: load === 0 }]
      : []),
    fresh,
  ];
}

/** Saved games as answers, in the order given. */
export function saveChoices(saves: readonly SaveSummary[]): readonly Choice[] {
  const when = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
  return saves.map((save) => ({
    value: save.slot,
    label: t('start.saveOf', { mode: t(save.mode === 'endless' ? 'mode.survival' : 'mode.campaign'), level: save.level }),
    note: when.format(save.savedAt),
  }));
}
