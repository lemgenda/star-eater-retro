/** The name of an enemy type as a player reads it: its colour and its family. */
import type { EnemyTypeId } from '../config/schemas.ts';
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

export function enemyName(id: EnemyTypeId): string {
  const [family, colour] = id.split('.');
  return t('enemy.name', { colour: t(`enemy.colour.${colour}` as StringKey), family: t(`enemy.family.${family}` as StringKey) });
}
