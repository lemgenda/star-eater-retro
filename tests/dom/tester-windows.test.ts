/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { surveyOf, SURVEYS, type ReportPlace } from '../../shared/tester-contract.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import { StaffApi } from '../../js/modules/accounts/staff-api.ts';
import { TesterApi } from '../../js/modules/accounts/tester-api.ts';
import { GAME_VERSION } from '../../js/modules/app/game-version.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { pictureWishes } from '../../js/modules/ui/picture-wishes.ts';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import { stringsHr } from '../../js/modules/ui/strings-hr.ts';
import { ReportWindow } from '../../js/modules/ui/report-window.ts';
import { StaffPanel } from '../../js/modules/ui/staff-panel.ts';
import { SurveyWindow } from '../../js/modules/ui/survey-window.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { FakeBackend, me } from '../helpers/fake-backend.ts';

const PLACE: ReportPlace = { mode: 'endless', level: 90, score: 1200, playTimeS: 300, practice: true, style: 'retro', version: '0.112.0', screen: '1280x720', browser: 'Firefox' };

const FOLDER = 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing';

const text = (id: string): string => byId(id, HTMLElement).textContent;
const click = (id: string): void => {
  byId(id, HTMLButtonElement).click();
};
const isOpen = (id: string): boolean => byId(id, HTMLDialogElement).open;

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('Report a problem', () => {
  const type = (words: string): void => {
    byId('report-text', HTMLTextAreaElement).value = words;
  };
  const send = (): void => {
    byId('report-form', HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
  };

  it('is there for testers only', () => {
    let tester = false;
    const api = { report: vi.fn(() => Promise.resolve()) };
    const report = new ReportWindow({ modals: new ModalController(), api: () => (tester ? api : null), place: () => PLACE, wishes: () => [] });
    report.sync();
    expect(byId('pause-report', HTMLButtonElement).hidden).toBe(true);
    tester = true;
    report.sync();
    expect(byId('pause-report', HTMLButtonElement).hidden).toBe(false);
  });

  it('sends the words with the place, and keeps them when that fails', async () => {
    const backend = new FakeBackend().fail('POST', '/me/reports', 'rateLimited', 429);
    new ReportWindow({ modals: new ModalController(), api: () => new TesterApi(backend.api().transport), place: () => PLACE, wishes: () => [] }).open();
    expect(text('report-where')).toContain('90');
    type('short');
    send();
    expect(backend.sent('POST', '/me/reports')).toHaveLength(0);
    type('The boss flew out of the screen');
    send();
    await vi.waitFor(() => {
      expect(byId('report-send', HTMLButtonElement).disabled).toBe(false);
    });
    expect(byId('report-text', HTMLTextAreaElement).value).toBe('The boss flew out of the screen');
    backend.on('POST', '/me/reports', { ok: true }, 201);
    send();
    await vi.waitFor(() => {
      expect(byId('report-text', HTMLTextAreaElement).value).toBe('');
    });
    expect(backend.sent('POST', '/me/reports')[1]?.body).toEqual({ kind: 'broken', text: 'The boss flew out of the screen', place: PLACE });
  });
});

describe('the survey', () => {
  const survey = surveyOf('first-flight');
  const windowWith = (answer: () => Promise<void>, dueSurvey = vi.fn(() => Promise.resolve(survey))): { window: SurveyWindow; dueSurvey: typeof dueSurvey } => ({
    window: new SurveyWindow({ modals: new ModalController(), intro: byId('dlg-intro', HTMLDialogElement), api: () => ({ dueSurvey, answer }), folder: () => FOLDER }),
    dueSurvey,
  });

  it('waits its turn behind another window, and "Later" ends it for this visit', async () => {
    const { window: asked } = windowWith(() => Promise.resolve());
    expect(await asked.offer()).toBe(false);
    byId('dlg-intro', HTMLDialogElement).showModal();
    const santa = byId('dlg-santa', HTMLDialogElement);
    santa.showModal();
    const [first, second] = [asked.offer(), asked.offer()];
    await Promise.resolve();
    expect(isOpen('dlg-survey')).toBe(false);
    santa.close();
    expect(await first).toBe(true);
    expect(isOpen('dlg-survey')).toBe(true);
    click('survey-later');
    expect(isOpen('dlg-survey')).toBe(false);
    expect(await second).toBe(false);
    expect(await asked.offer()).toBe(false);
  });

  it('does not follow the player into a run', async () => {
    const intro = byId('dlg-intro', HTMLDialogElement);
    const santa = byId('dlg-santa', HTMLDialogElement);
    intro.showModal();
    santa.showModal();
    const offered = windowWith(() => Promise.resolve()).window.offer();
    await Promise.resolve();
    await Promise.resolve();
    intro.close();
    santa.close();
    expect(await offered).toBe(false);
    expect(isOpen('dlg-survey')).toBe(false);
  });

  it('asks in words where there is nothing to choose', async () => {
    const last = surveyOf('last-word');
    const answer = vi.fn(() => Promise.resolve());
    byId('dlg-intro', HTMLDialogElement).showModal();
    await windowWith(answer, vi.fn(() => Promise.resolve(last))).window.offer();
    const form = byId('survey-form', HTMLFormElement);
    const lines = [...form.querySelectorAll('textarea')].filter((line) => !line.hidden);
    expect(lines.map((line) => [line.name, line.required])).toEqual([['change-text', true], ['keep-text', true]]);
    for (const line of lines) line.value = 'The boss music';
    for (const name of ['whole', 'pace']) form.querySelector<HTMLInputElement>(`input[name="${name}"][value="right"]`)?.click();
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      expect(answer).toHaveBeenCalledWith(last, { change: { choice: '', text: 'The boss music' }, keep: { choice: '', text: 'The boss music' }, whole: { choice: 'right' }, pace: { choice: 'right' } });
    });
  });

  it('sends one choice for each question, with a line where one belongs', async () => {
    const answer = vi.fn(() => Promise.resolve()).mockRejectedValueOnce(new AccountsError('offline'));
    byId('dlg-intro', HTMLDialogElement).showModal();
    await windowWith(answer).window.offer();
    const form = byId('survey-form', HTMLFormElement);
    for (const question of survey?.questions ?? []) {
      const pick = question.id === 'broken' ? 'yes' : question.choices[0] ?? '';
      const input = form.querySelector<HTMLInputElement>(`input[name="${question.id}"][value="${pick}"]`);
      input?.click();
    }
    const line = form.querySelector<HTMLTextAreaElement>('textarea[name="broken-text"]');
    expect(line?.hidden).toBe(false);
    if (line !== null) line.value = ' No sound ';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      expect(text('survey-status')).not.toBe('');
    });
    expect(isOpen('dlg-survey')).toBe(true);
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      expect(isOpen('dlg-survey')).toBe(false);
    });
    expect(answer).toHaveBeenLastCalledWith(survey, expect.objectContaining({ start: { choice: 'yes' }, broken: { choice: 'yes', text: 'No sound' } }));
  });
});

describe('the wished pictures', () => {
  it('has a picture and a film for every survey in both languages, and the folder', () => {
    for (const each of SURVEYS) {
      const words = pictureWishes(each, FOLDER).map((part) => part.textContent).join(' ');
      expect(words).toContain(stringsEn['pictures.folder']);
      for (const kind of ['picture', 'film']) {
        for (const table of [stringsEn, stringsHr] as Record<string, string>[]) expect(table[`survey.${each.id}.${kind}`]).toBeTruthy();
      }
    }
  });

  it('says so while there is no folder, and shows only the folder before the first survey', () => {
    expect(pictureWishes(SURVEYS[0] ?? null, null).at(-1)?.textContent).toContain('not ready yet');
    expect(pictureWishes(null, null)).toEqual([]);
    expect(pictureWishes(null, FOLDER)[0]?.querySelector('a')?.href).toBe(FOLDER);
  });
});

describe('Feedback in Staff tools', () => {
  const REPORT = { id: 'r1', nickname: 'Tess', kind: 'broken', text: 'The boss flew away', status: 'open', createdAt: Date.UTC(2026, 11, 28, 12), place: PLACE };

  it('lists reports, marks one as finished and counts a survey', async () => {
    const backend = new FakeBackend()
      .on('GET', '/me/mfa', { state: 'enrolled', verified: true })
      .on('GET', '/admin/reports?status=open', { reports: [REPORT], open: 1 })
      .on('POST', '/admin/reports/r1', { ok: true })
      .on('GET', '/admin/surveys/first-flight', { answered: 1, questions: [{ id: 'broken', counts: { no: 0, yes: 1 }, texts: ['No sound'] }] });
    const api = backend.api();
    await new StaffPanel(new StaffApi(api.transport, api.prover), new ModalController(), { draw: vi.fn() }).open(me({ role: 'admin' }));
    click('staff-tab-feedback');
    const rows = byId('staff-feedback-rows', HTMLUListElement);
    await vi.waitFor(() => {
      expect(rows.children).toHaveLength(1);
    });
    const lists = byId('staff-feedback-list', HTMLSelectElement);
    lists.value = 'team';
    lists.dispatchEvent(new Event('change'));
    // The server does not answer that list: no rows of the old one under it.
    await vi.waitFor(() => {
      expect(text('staff-feedback-error')).not.toBe('');
      expect(rows.children).toHaveLength(0);
    });
    lists.value = 'open';
    lists.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      expect(rows.children).toHaveLength(1);
    });
    rows.querySelector('button')?.click();
    expect(text('staff-report-text')).toBe('The boss flew away');
    expect(text('staff-report-place')).toContain('Survival');
    backend.on('GET', '/admin/reports?status=open', { reports: [], open: 0 });
    click('staff-report-mark');
    await vi.waitFor(() => {
      expect(rows.children).toHaveLength(0);
    });
    expect(backend.sent('POST', '/admin/reports/r1')[0]?.body).toEqual({ status: 'done', version: GAME_VERSION });
    const picker = byId('staff-feedback-list', HTMLSelectElement);
    backend.on('GET', '/admin/testers', { testers: [{ id: 'u1', nickname: 'Tess', since: 0, playedS: 7200, shots: 200, hits: 50, bestLevel: 80, surveys: 1, reports: 2, skill: 4, claimed: 5 }] });
    picker.value = 'team';
    picker.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      expect(rows.children).toHaveLength(1);
    });
    rows.querySelector('button')?.click();
    expect(text('staff-tester-facts')).toContain('4 of 5');
    expect(text('staff-tester-facts')).toContain('25%');
    const folder = byId('staff-folder-url', HTMLInputElement);
    const saveFolder = (url: string): void => {
      folder.value = url;
      byId('staff-folder-form', HTMLFormElement).requestSubmit();
    };
    saveFolder('https://example.com/folders/1AbCdEfGhIjKlMnOp');
    expect(text('staff-folder-status')).toContain('not the link');
    backend.on('POST', '/admin/testers/u1/uploads', { ok: true });
    saveFolder(FOLDER);
    await vi.waitFor(() => {
      expect(text('staff-folder-status')).toContain('Saved');
    });
    expect(backend.sent('POST', '/admin/testers/u1/uploads')[0]?.body).toEqual({ url: FOLDER });
    expect(byId('staff-folder-open', HTMLAnchorElement).href).toBe(FOLDER);
    byId('staff-feedback-results', HTMLElement).querySelector('button')?.click();
    expect(byId('staff-end-page', HTMLElement).hidden).toBe(false);
    backend.on('POST', '/admin/testers/end', { ok: true }).on('GET', '/admin/testers', { testers: [] });
    byId('staff-end-confirm', HTMLInputElement).checked = true;
    byId('staff-end-form', HTMLFormElement).requestSubmit();
    await vi.waitFor(() => {
      expect(text('staff-feedback-error')).toBe('The test has ended.');
    });
    expect(rows.children).toHaveLength(0);
    backend.on('GET', '/admin/testers', {
      testers: ['Tess', 'Nova'].map((nickname) => ({
        id: nickname, nickname, since: 0, playedS: 7200, shots: 0, hits: 0, bestLevel: 80, surveys: 0, reports: 0, skill: null, claimed: null,
        ships: [{ level: 5, runs: 2, playedS: 1800, levels: 3, bosses: 1, losses: 2 }],
      })),
    });
    picker.value = 'ships';
    picker.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      expect(text('staff-feedback-results')).toContain('Level 5');
    });
    expect(text('staff-feedback-results')).toContain('Levels cleared per run1.5');
    picker.value = 'first-flight';
    picker.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      expect(text('staff-feedback-results')).toContain('No sound');
    });
    const files: Blob[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined);
    URL.createObjectURL = (file) => {
      if (file instanceof Blob) files.push(file);
      return 'blob:x';
    };
    URL.revokeObjectURL = vi.fn();
    byId('staff-feedback-results', HTMLElement).querySelector('button')?.click();
    expect(files[0]?.type).toBe('text/csv');
  });
});
