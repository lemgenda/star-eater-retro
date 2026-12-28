import { describe, expect, it } from 'vitest';
import { dueSurvey, fitsSurvey, SURVEYS, surveyOf, tally } from '../../shared/tester-contract.ts';
import { LOCALES } from '../../shared/locales.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { surveyWords } from '../../js/modules/ui/survey-window.ts';

describe('surveys', () => {
  it.each(LOCALES)('have words for every question and choice (%s)', (locale) => {
    setLocale(locale);
    for (const survey of SURVEYS) {
      expect(survey.questions.length).toBeLessThanOrEqual(6);
      for (const { id, choices } of survey.questions) {
        expect(surveyWords(survey.id, id)).not.toBe('');
        expect(new Set(choices.map((choice) => surveyWords(survey.id, id, choice))).size).toBe(choices.length);
      }
    }
  });

  it('allow a line only after choices that exist', () => {
    for (const { questions } of SURVEYS) for (const { choices, textAfter } of questions) expect(choices).toEqual(expect.arrayContaining([...textAfter]));
  });

  it('come one after the other', () => {
    expect(dueSurvey(3599, new Set())).toBeNull();
    expect(dueSurvey(50_000, new Set())?.id).toBe('first-flight');
    expect(dueSurvey(50_000, new Set(['first-flight']))?.id).toBe('weapons');
  });

  it('take an answer in words where there is nothing to choose', () => {
    const survey = surveyOf('last-word');
    if (survey === null) throw new Error('no survey');
    const answers = { change: { choice: '', text: 'More waves' }, keep: { choice: '', text: 'The ship' }, whole: { choice: 'right' }, pace: { choice: 'right' } };
    expect(fitsSurvey(survey, answers)).toBe(true);
    expect(fitsSurvey(survey, { ...answers, change: { choice: '' } })).toBe(false);
    expect(fitsSurvey(survey, { ...answers, change: { choice: 'x', text: 'More waves' } })).toBe(false);
  });

  it('count choices and keep the lines without names', () => {
    const survey = surveyOf('first-flight');
    if (survey === null) throw new Error('no survey');
    const first = Object.fromEntries(survey.questions.map(({ id, choices }) => [id, { choice: choices[0] ?? '' }]));
    const second = { ...first, broken: { choice: 'yes', text: 'No sound' } };
    expect([fitsSurvey(survey, first), fitsSurvey(survey, second)]).toEqual([true, true]);
    expect(tally(survey, [first, second]).questions.find(({ id }) => id === 'broken')).toEqual({ id: 'broken', counts: { no: 1, yes: 1 }, texts: ['No sound'] });
  });
});
