/** "Save play recording" in the pause window and at the end of a run: the controls of the run as a file for the training of the AI player. */
import type { PlayRecorder } from '../recording/play-recorder.ts';
import { byId } from './dom.ts';
import { t } from './i18n.ts';
import { saveFile } from './save-file.ts';

/** Ten seconds: less than that teaches nothing. */
const STEPS_MIN = 600;

export interface RecordingButtonsOptions {
  readonly recorder: Pick<PlayRecorder, 'recording' | 'steps'>;
  /** Beta testers, and staff who test. */
  readonly allowed: () => boolean;
  readonly now: () => Date;
  readonly say: (message: string) => void;
}

export class RecordingButtons {
  readonly #o: RecordingButtonsOptions;
  readonly #buttons = ['pause-recording', 'over-recording'].map((id) => byId(id, HTMLButtonElement));

  constructor(options: RecordingButtonsOptions) {
    this.#o = options;
    for (const button of this.#buttons) {
      button.addEventListener('click', () => {
        this.#save();
      });
    }
  }

  /** One of the windows is about to open. */
  sync(): void {
    const { recorder, allowed } = this.#o;
    const hidden = !allowed() || recorder.recording === null || recorder.steps < STEPS_MIN;
    for (const button of this.#buttons) button.hidden = hidden;
  }

  #save(): void {
    const { recorder, now, say } = this.#o;
    if (recorder.recording === null) return;
    const stamp = now().toISOString().slice(0, 19).replaceAll(':', '-');
    saveFile(`star-eater-play-${stamp}.json`, JSON.stringify(recorder.recording), 'application/json');
    say(t('recording.saved'));
  }
}
