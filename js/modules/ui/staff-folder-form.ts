/** The shared folder of a tester, on the page of that tester in Staff tools. */
import type { TesterTeam } from '../../../shared/tester-contract.ts';
import { uploadsUrlSchema } from '../../../shared/uploads-url.ts';
import type { StaffApi } from '../accounts/staff-api.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';

type Tester = TesterTeam['testers'][number];

export class StaffFolderForm {
  readonly #url = byId('staff-folder-url', HTMLInputElement);
  readonly #open = byId('staff-folder-open', HTMLAnchorElement);
  readonly #status = byId('staff-folder-status', HTMLElement);
  #tester: Tester | null = null;
  /** Folders saved since the list was loaded. */
  readonly #saved = new Map<string, string | null>();

  constructor(api: Pick<StaffApi, 'setUploads'>, guard: (errorId: string, action: () => Promise<void>) => void) {
    this.#open.target = '_blank';
    this.#open.rel = 'noopener noreferrer';
    byId('staff-folder-form', HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      const tester = this.#tester;
      if (tester === null) return;
      const text = this.#url.value.trim();
      const parsed = uploadsUrlSchema.nullable().safeParse(text === '' ? null : text);
      setText(this.#status, '');
      if (!parsed.success) {
        setText(this.#status, t('team.folderWrong'));
        this.#url.focus();
        return;
      }
      guard('staff-folder-error', async () => {
        await api.setUploads(tester.id, parsed.data);
        this.#saved.set(tester.id, parsed.data);
        // Another tester may be on show by now.
        if (this.#tester?.id !== tester.id) return;
        this.#link(parsed.data);
        setText(this.#status, t(parsed.data === null ? 'team.folderGone' : 'team.folderSaved'));
      });
    });
  }

  show(tester: Tester): void {
    const saved = this.#saved.get(tester.id);
    const url = saved === undefined ? tester.uploads : saved;
    this.#tester = tester;
    this.#url.value = url ?? '';
    this.#link(url);
    setText(this.#status, '');
    setText(byId('staff-folder-error', HTMLElement), '');
  }

  #link(url: string | null): void {
    this.#open.hidden = url === null;
    if (url === null) this.#open.removeAttribute('href');
    else this.#open.href = url;
  }
}
