/**
 * A player's profile in Staff tools: as others see it, or all of it for admins
 * (owner, 2026-12-28). Both use one page, which says which of the two it shows.
 */
import type { PublicProfile, StaffProfile } from '../../../shared/accounts-contract.ts';
import { ACHIEVEMENTS } from '../../../shared/stats-contract.ts';
import { VISUAL_STYLE_IDS } from '../../../shared/visual-styles.ts';
import type { StaffApi } from '../accounts/staff-api.ts';
import { achievementName } from './achievement-text.ts';
import { renderAvatar } from './avatar-view.ts';
import { byId, make, setText } from './dom.ts';
import type { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import { duration, statRows } from './stats-panel.ts';

type Api = Pick<StaffApi, 'publicProfile' | 'fullProfile' | 'picture'>;
type Guard = (errorId: string, action: () => Promise<void>) => void;
interface Player {
  readonly id: string;
  readonly nickname: string;
}

const nameOf = (type: 'region' | 'language', code: string): string => new Intl.DisplayNames([getLocale()], { type }).of(code) ?? code;
const dateOf = (time: number): string => new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(new Date(time));

export class StaffProfileView {
  readonly #api: Api;
  readonly #pages: Pick<HoloPages, 'enter'>;
  readonly #portrait = byId('staff-profile-portrait', HTMLElement);
  readonly #facts = byId('staff-profile-facts', HTMLElement);
  readonly #badges = byId('staff-profile-badges', HTMLElement);
  /** Addresses of the pictures on show, given back when another profile opens. */
  #urls: string[] = [];

  constructor(api: Api, pages: Pick<HoloPages, 'enter'>, guard: Guard, player: () => Player) {
    this.#api = api;
    this.#pages = pages;
    const open = (buttonId: string, show: (who: Player) => Promise<void>): void => {
      const button = byId(buttonId, HTMLButtonElement);
      button.addEventListener('click', () => {
        guard('staff-detail-error', async () => {
          await show(player());
          this.#pages.enter('staff-profile-page', button);
        });
      });
    };
    open('staff-profile-open', async ({ nickname }) => {
      this.#showPublic(await this.#api.publicProfile(nickname));
    });
    open('staff-profile-full', async ({ id }) => {
      await this.#showAll(id, await this.#api.fullProfile(id));
    });
  }

  #showPublic(profile: PublicProfile): void {
    this.#head(profile, t(profile.public ? 'staff.profilePublic' : 'staff.profilePrivate'));
    const { stats } = profile;
    this.#list([
      ...this.#about(profile),
      ...(stats === null
        ? []
        : ([
            [t('stats.kills'), String(stats.kills)],
            [t('stats.time'), duration(stats.activeS)],
            [t('stats.bosses'), String(stats.bosses)],
          ] as const)),
    ]);
    this.#earned(stats?.badges ?? []);
  }

  async #showAll(id: string, profile: StaffProfile): Promise<void> {
    this.#head(profile, t(profile.public ? 'staff.profileAllPublic' : 'staff.profileAllPrivate'));
    this.#list([
      ...this.#about(profile),
      [t('settings.language'), nameOf('language', profile.locale)],
      [t('settings.style'), profile.visualStyle === null ? t('stats.none') : t(`settings.style.${profile.visualStyle}`)],
      ...statRows(profile.mine),
    ]);
    this.#earned(profile.mine.achievements.map((badge) => badge.id));
    for (const style of VISUAL_STYLE_IDS) {
      const picture = profile.pictures[style];
      if (picture === undefined) continue;
      const url = URL.createObjectURL(await this.#api.picture(id, picture));
      this.#urls.push(url);
      const img = make('img', undefined, 'avatar');
      img.src = url;
      img.alt = t('staff.portraitIn', { style: t(`settings.style.${style}`) });
      this.#portrait.append(img);
    }
  }

  #head(profile: PublicProfile, note: string): void {
    for (const url of this.#urls) URL.revokeObjectURL(url);
    this.#urls = [];
    setText(byId('staff-profile-name', HTMLElement), profile.nickname);
    setText(byId('staff-profile-note', HTMLElement), note);
    this.#portrait.replaceChildren();
    if (profile.avatarSeed !== null) {
      const creature = make('span');
      renderAvatar(creature, profile.avatarSeed);
      this.#portrait.append(creature);
    }
  }

  #about({ country, joinedAt, stats, ageGroup, gender }: PublicProfile): (readonly [string, string])[] {
    return [
      ...(country === null ? [] : [[t('profile.country'), nameOf('region', country)] as const]),
      ...(ageGroup === null ? [] : [[t('profile.age'), ageGroup] as const]),
      ...(gender === null ? [] : [[t('profile.gender'), t(`profile.gender.${gender}`)] as const]),
      ...(joinedAt === null ? [] : [[t('staff.joinedOn'), dateOf(joinedAt)] as const]),
      ...(stats === null ? [] : [[t('staff.streak'), t('staff.streakDays', { current: stats.streak.current, best: stats.streak.best })] as const]),
    ];
  }

  #list(rows: readonly (readonly [string, string])[]): void {
    this.#facts.replaceChildren(...rows.flatMap(([name, value]) => [make('dt', name), make('dd', value)]));
  }

  #earned(ids: readonly string[]): void {
    const names = ACHIEVEMENTS.filter((badge) => ids.includes(badge.id)).map((badge) => achievementName(badge.id));
    setText(this.#badges, names.length === 0 ? '' : t('staff.badges', { names: new Intl.ListFormat(getLocale()).format(names) }));
  }
}
