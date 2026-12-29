/**
 * @vitest-environment jsdom
 *
 * The application page of the beta test, in both languages.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BETA_BROWSERS,
  BETA_CONTROLS,
  BETA_DEVICES,
  BETA_GAMES_MAX,
  BETA_HOURS,
  BETA_PLAYS,
  BETA_REASON_MAX,
  BETA_SKILL_MAX,
  BETA_TESTED,
  betaApplySchema,
  betaStepSchema,
} from '../../shared/beta-contract.ts';
import { LOCALES } from '../../shared/locales.ts';
import { AGE_GROUPS, GENDERS } from '../../shared/player-about.ts';
import { ApplicationPage } from '../../js/modules/beta/application-page.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { FakeBackend } from '../helpers/fake-backend.ts';

const TOKEN = 'a'.repeat(43);
const FILES = ['beta.html', 'beta-hr.html'] as const;
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function load(file: string): void {
  const html = new DOMParser().parseFromString(readFileSync(resolve(import.meta.dirname, '../..', file), 'utf8'), 'text/html');
  document.documentElement.lang = html.documentElement.lang;
  document.body.replaceChildren(...html.body.childNodes);
  Element.prototype.scrollBy = () => undefined;
}

const values = (name: string): string[] =>
  [...document.querySelectorAll<HTMLOptionElement | HTMLInputElement>(`[name="${name}"] option, [name="${name}[]"]`)].map((o) => o.value).filter((v) => v !== '');
const shown = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>('[data-state]')].filter((n) => !n.hidden).map((n) => n.dataset['state']);
const said = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>('[data-message]')].filter((n) => !n.hidden).map((n) => n.dataset['message']);

function fill(): void {
  for (const [name, value] of Object.entries({
    email: 'nova@example.com', nickname: 'NovaKid', ageGroup: '25-34', country: 'HR', plays: 'daily', hours: '1-3', skill: '3', tested: 'no',
  })) {
    const field = document.getElementById(`beta-${name}`);
    if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = value;
  }
  for (const box of document.querySelectorAll<HTMLInputElement>('[value="windows"], [value="touch"], [value="safari"], [name="age18"], [name="consent"], [name="recordings"], [name="privacy"]')) box.click();
}

async function submit(id: string): Promise<void> {
  byId(id, HTMLFormElement).dispatchEvent(new SubmitEvent('submit', { cancelable: true, bubbles: true }));
  await settle();
}

describe.each(FILES)('%s', (file) => {
  beforeEach(() => {
    load(file);
  });

  it('offers exactly what the server takes', () => {
    expect({
      ageGroup: values('ageGroup'), gender: values('gender'), devices: values('devices'), browsers: values('browsers'), controls: values('controls'),
      plays: values('plays'), hours: values('hours'), skill: values('skill'), tested: values('tested'), locale: values('locale'),
    }).toEqual({
      ageGroup: [...AGE_GROUPS], gender: [...GENDERS], devices: [...BETA_DEVICES], browsers: [...BETA_BROWSERS], controls: [...BETA_CONTROLS],
      plays: [...BETA_PLAYS], hours: [...BETA_HOURS], skill: Array.from({ length: BETA_SKILL_MAX }, (_, i) => String(i + 1)), tested: [...BETA_TESTED], locale: [...LOCALES],
    });
    expect(byId('beta-reason', HTMLTextAreaElement).maxLength).toBe(BETA_REASON_MAX);
    expect(byId('beta-games', HTMLInputElement).maxLength).toBe(BETA_GAMES_MAX);
  });

  it('has a text for every step of the server', () => {
    const states = [...document.querySelectorAll<HTMLElement>('[data-state]')].map((n) => n.dataset['state']);
    expect(states).toEqual(expect.arrayContaining([...betaStepSchema.shape.next.options, 'withdraw', 'linkInvalid']));
  });

  it('sends a filled form that fits, and says what follows', async () => {
    const backend = new FakeBackend().on('POST', '/beta/applications', { next: 'checkEmail' });
    new ApplicationPage(backend.api().transport);
    fill();
    await submit('beta-form');
    expect(betaApplySchema.safeParse(backend.calls[0]?.body).error).toBeUndefined();
    expect(shown()).toEqual(['checkEmail']);
    expect(byId('beta-form', HTMLFormElement).hidden).toBe(true);
  });
});

describe('the application page', () => {
  beforeEach(() => {
    load('beta.html');
  });

  it('asks for at least one tick in each group', () => {
    new ApplicationPage(null);
    const first = document.querySelector<HTMLInputElement>('[value="chrome"]');
    expect(first?.validationMessage).toBe('Choose at least one.');
    document.querySelector<HTMLInputElement>('[value="safari"]')?.click();
    expect(first?.validity.valid).toBe(true);
  });

  it('confirms with the link of the email, and asks again when the nickname is taken', async () => {
    const backend = new FakeBackend().on('POST', '/beta/applications/confirm', (body: unknown) => ({
      next: JSON.stringify(body).includes('Nova2') ? 'received' : 'nicknameTaken',
    }));
    await new ApplicationPage(backend.api().transport).open(`#confirm=${TOKEN}`);
    expect(shown()).toEqual(['nicknameTaken']);
    byId('beta-other', HTMLInputElement).value = 'Nova2';
    await submit('beta-rename');
    expect(backend.calls[1]?.body).toEqual({ token: TOKEN, nickname: 'Nova2' });
    expect(shown()).toEqual(['received']);
  });

  it('deletes an application only after a press', async () => {
    const backend = new FakeBackend().on('POST', '/beta/applications/withdraw', { next: 'withdrawn' });
    await new ApplicationPage(backend.api().transport).open(`#withdraw=${TOKEN}`);
    expect([shown(), backend.calls.length]).toEqual([['withdraw'], 0]);
    await submit('beta-withdraw');
    expect(shown()).toEqual(['withdrawn']);
  });

  it('leads from a dead link back to the form', async () => {
    const backend = new FakeBackend().fail('POST', '/beta/applications/confirm', 'linkInvalid', 400);
    await new ApplicationPage(backend.api().transport).open(`#confirm=${TOKEN}`);
    expect(shown()).toEqual(['linkInvalid']);
    byId('beta-again', HTMLButtonElement).click();
    expect([shown(), byId('beta-form', HTMLFormElement).hidden]).toEqual([[], false]);
  });

  it.each([['rateLimited', 429, 'rateLimited'], ['nicknameRejected', 400, 'nicknameRejected'], ['internal', 500, 'other']] as const)(
    'keeps the form and says so after %s',
    async (code, status, message) => {
      const backend = new FakeBackend().fail('POST', '/beta/applications', code, status);
      new ApplicationPage(backend.api().transport);
      await submit('beta-form');
      expect([said(), byId('beta-form', HTMLFormElement).hidden]).toEqual([[message], false]);
    },
  );

  it('says that the server does not answer on a copy without one', async () => {
    new ApplicationPage(null);
    await submit('beta-form');
    expect(said()).toEqual(['offline']);
  });
});
