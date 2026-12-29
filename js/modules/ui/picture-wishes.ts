/** Which screenshots and recordings help now, and the tester's own folder to put them in. */
import type { Survey } from '../../../shared/tester-contract.ts';
import { make } from './dom.ts';
import { isStringKey, t } from './i18n.ts';

/** The wishes of the latest survey reached; before the first one only the folder. */
export function pictureWishes(survey: Survey | null, folder: string | null): readonly HTMLElement[] {
  const parts: HTMLElement[] = [];
  if (survey !== null) {
    const list = make('ul');
    for (const kind of ['picture', 'film', 'play']) {
      const key = `survey.${survey.id}.${kind}`;
      // Only some stages ask for a recording of the controls.
      if (isStringKey(key)) list.append(make('li', t(key)));
      else if (kind !== 'play') throw new Error(`No words for "${key}"`);
    }
    parts.push(make('h3', t('pictures.heading')), list, make('p', t('pictures.how'), 'holo-note'));
  }
  if (folder !== null) {
    const link = make('a', t('pictures.folder'));
    link.href = folder;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const line = make('p');
    line.append(link);
    parts.push(line);
  } else if (survey !== null) parts.push(make('p', t('pictures.noFolder'), 'holo-note'));
  return parts;
}
