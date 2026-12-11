/** The string keys naming and describing each run perk (design Section 8). */
import type { PerkId } from '../config/endless-schema.ts';
import type { StringKey } from './strings-en.ts';

export const PERK_TEXT: Readonly<Record<PerkId, { name: StringKey; effect: StringKey }>> = {
  salvager: { name: 'perk.salvager', effect: 'perk.salvager.effect' },
  capacitor: { name: 'perk.capacitor', effect: 'perk.capacitor.effect' },
  plating: { name: 'perk.plating', effect: 'perk.plating.effect' },
  magnet: { name: 'perk.magnet', effect: 'perk.magnet.effect' },
  quartermaster: { name: 'perk.quartermaster', effect: 'perk.quartermaster.effect' },
};
