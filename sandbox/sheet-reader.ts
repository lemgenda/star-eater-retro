/** The page's side of the sheet worker: a picture goes in, the sheet ready to draw comes out. */
import type { SheetCells } from './sheet-cells.ts';

export interface ReadSheet extends SheetCells {
  readonly canvas: ImageBitmap;
}

export interface SheetQuestion {
  readonly id: number;
  /** An address, or a picture of the user. */
  readonly picture: string | Blob;
  readonly threshold: number;
}

export type SheetAnswer = { readonly id: number; readonly sheet: ReadSheet } | { readonly id: number; readonly error: string };

/** The part of a Worker the reader uses. */
export interface SheetWorker {
  postMessage: (question: SheetQuestion) => void;
  addEventListener: ((type: 'message', act: (event: MessageEvent<SheetAnswer>) => void) => void) & ((type: 'error', act: (event: ErrorEvent) => void) => void);
}

export class SheetReader {
  readonly #worker: SheetWorker;
  readonly #waiting = new Map<number, { readonly resolve: (sheet: ReadSheet) => void; readonly reject: (error: Error) => void }>();
  #last = 0;

  constructor(worker: SheetWorker = new Worker(new URL('./sheet-worker.ts', import.meta.url), { type: 'module' })) {
    this.#worker = worker;
    worker.addEventListener('message', ({ data }) => {
      const waiting = this.#waiting.get(data.id);
      this.#waiting.delete(data.id);
      if ('sheet' in data) waiting?.resolve(data.sheet);
      else waiting?.reject(new Error(data.error));
    });
    worker.addEventListener('error', (event) => {
      for (const { reject } of this.#waiting.values()) reject(new Error(`The sheet worker failed: ${event.message}`));
      this.#waiting.clear();
    });
  }

  read(picture: string | Blob, threshold: number): Promise<ReadSheet> {
    const id = ++this.#last;
    return new Promise((resolve, reject) => {
      this.#waiting.set(id, { resolve, reject });
      this.#worker.postMessage({ id, picture, threshold });
    });
  }
}
