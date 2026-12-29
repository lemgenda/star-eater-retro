import { beforeEach, describe, expect, it } from 'vitest';
import { COMPONENT_IDS } from '../../js/modules/config/endless-schema.ts';
import { noComponents } from '../../js/modules/endless/components.ts';
import { masteryTracks, milestonesFor } from '../../js/modules/mastery/mastery-tracks.ts';
import { defaultProfile } from '../../js/modules/profile/hangar-profile.ts';
import { HANGAR_PARTS, hangarCards, type HangarCard, type HangarPart } from '../../js/modules/ui/hangar-cards.ts';
import { setLocale, t } from '../../js/modules/ui/i18n.ts';
import { MASTERY_COUNTERS } from '../../shared/progress-contract.ts';
import { config } from '../helpers/world.ts';

const cfg = config();
const cards = (part: HangarPart, profile = defaultProfile(), levels = noComponents()): HangarCard[] => hangarCards(cfg, profile, levels, part);
const find = (list: readonly HangarCard[], title: string): HangarCard => {
  const card = list.find((c) => c.title === title);
  if (card === undefined) throw new Error(`No card ${title}`);
  return card;
};
const value = (card: HangarCard, label: string): string | undefined => card.rows.find((row) => row.label === label)?.value;

beforeEach(() => {
  setLocale('en');
});

describe('hangar cards', () => {
  it('shows every mastery track, milestone and component on exactly one part', () => {
    const titles = HANGAR_PARTS.flatMap((part) => cards(part)).length;
    const milestones = MASTERY_COUNTERS.flatMap((counter) => milestonesFor(cfg, counter));
    expect(titles).toBe(masteryTracks(cfg).length + milestones.length + COMPONENT_IDS.length);
  });

  it('shows a weapon with its start, its rank and the way to its best', () => {
    const track = cfg.arsenal.starBlaster.stats.range;
    const profile = defaultProfile();
    const half = { ...profile, counters: { ...profile.counters, blasterShots: track.milestone / 2 } };
    const card = find(cards('blasters', half), t('hangar.stat.range'));
    expect(value(card, 'Campaign')).toBe(`${track.start.toString()} px`);
    expect(value(card, 'Rank')).toBe('5 / 10');
    expect(card.percent).toBe(50);
  });

  it('shows the first uses of a weapon instead of rounding them to nothing', () => {
    const profile = defaultProfile();
    const used = (blasterShots: number): HangarCard =>
      find(cards('blasters', { ...profile, counters: { ...profile.counters, blasterShots } }), t('hangar.stat.range'));
    expect(value(used(0), 'Progress')).toBe('0 / 15,000 (0%)');
    expect(value(used(1), 'Progress')).toBe('1 / 15,000 (0.1%)');
    expect(value(used(30), 'Progress')).toBe('30 / 15,000 (0.2%)');
    expect(used(30).percent).toBe(0.2);
    expect(value(used(150), 'Progress')).toBe('150 / 15,000 (1%)');
  });

  it('marks a milestone earned at its rank and at a badge from an earlier run', () => {
    const ref = milestonesFor(cfg, 'beamEnergy').find((m) => m.milestone.badge !== undefined);
    if (ref?.milestone.badge === undefined) throw new Error('No milestone has a badge');
    const { badge } = ref.milestone;
    const status = (list: readonly HangarCard[]): (boolean | undefined)[] => list.flatMap((c) => c.rows.filter((row) => row.label === badge).map((row) => row.earned));
    const profile = defaultProfile();
    expect(status(cards('lasers'))).toEqual([false]);
    expect(status(cards('lasers', { ...profile, badges: [badge] }))).toEqual([true]);
    expect(status(cards('lasers', { ...profile, counters: { ...profile.counters, beamEnergy: ref.track.milestone } }))).toEqual([true]);
  });

  it('reads the hull and armour from the components of the run, which the campaign does not have', () => {
    const card = find(cards('hull', defaultProfile(), { ...noComponents(), structuralIntegrity: 10 }), t('component.structuralIntegrity'));
    expect(value(card, 'Campaign')).toBeUndefined();
    expect(value(card, 'Now')).toBe('1,000 HP');
    expect(value(card, 'Level')).toBe('10 / 10');
    expect(card.percent).toBe(100);
  });

  it('writes numbers in the language on screen', () => {
    setLocale('hr');
    const card = find(cards('hull', defaultProfile(), { ...noComponents(), structuralIntegrity: 10 }), t('component.structuralIntegrity'));
    expect(value(card, t('hangar.best'))).toBe('1.000 HP');
  });
});
