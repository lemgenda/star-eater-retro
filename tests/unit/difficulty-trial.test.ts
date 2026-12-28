import { describe, expect, it, vi } from 'vitest';
import { DifficultyTrial, trialLevel, type DifficultyTrialOptions } from '../../js/modules/app/difficulty-trial.ts';
import type { NoticeCard } from '../../js/modules/ui/notice.ts';

function setup(over: Partial<DifficultyTrialOptions> = {}) {
  const log: string[] = [];
  const options: DifficultyTrialOptions = {
    level: 165,
    allowed: () => true,
    account: Promise.resolve(),
    start: () => log.push('start'),
    refuse: (message) => log.push(`refused: ${message}`),
    session: { jumpToLevel: vi.fn((level: number) => log.push(`level ${String(level)}`) > 0) },
    notice: { clear: () => log.push('clear'), show: (card: NoticeCard) => log.push(card.text) },
    say: vi.fn(),
    warpKey: () => ['KeyT', ''],
    ...over,
  };
  return { trial: new DifficultyTrial(options), log, options };
}

describe('the tab of a difficulty test', () => {
  it('reads its level from the address', () => {
    expect(trialLevel('', 76)).toBeNull();
    expect(trialLevel('#difficulty-test', 76)).toBe(76);
    expect(trialLevel('#difficulty-test=165', 76)).toBe(165);
    expect(trialLevel('#difficulty-test=x', 76)).toBeNull();
    expect(trialLevel('#auth=login:abc', 76)).toBeNull();
  });

  it('starts once, when it is known who plays', async () => {
    let known = (): void => undefined;
    const { trial, log } = setup({ account: new Promise<void>((resolve) => { known = resolve; }) });
    const begun = trial.begin();
    expect(log).toEqual([]);
    known();
    await begun;
    await trial.begin();
    expect(log).toEqual(['start']);
  });

  it('says why it does not start for anybody but an admin', async () => {
    const { trial, log } = setup({ allowed: () => false });
    await trial.begin();
    expect(log).toEqual(['refused: The difficulty test needs you to be signed in as an admin.']);
  });

  it('flies to its level, and says first that it is a test and which key jumps', () => {
    const { trial, log } = setup();
    trial.flying();
    expect(log).toEqual(['clear', 'Nothing is saved. Press T for another level.', 'level 165']);
  });

  it('says when the level cannot be flown', () => {
    const { trial, options } = setup({ session: { jumpToLevel: () => false } });
    trial.flying();
    expect(options.say).toHaveBeenLastCalledWith('No warp to level 165');
  });

  it('does nothing in every other tab', async () => {
    const { trial, log } = setup({ level: null });
    await trial.begin();
    trial.flying();
    expect(log).toEqual([]);
  });
});
