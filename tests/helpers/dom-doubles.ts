/** Test doubles for browser APIs jsdom does not implement. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi } from 'vitest';
import type { AudioPort } from '../../js/modules/audio/audio-port.ts';
import type { LoopLevels } from '../../js/modules/audio/sfx/loop-player.ts';
import type { MusicId, SoundId } from '../../js/modules/config/schemas.ts';

/** Load the real index.html body into the jsdom document. */
export function loadIndexHtml(): void {
  // jsdom has no layout, so nothing scrolls.
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, writable: true, value: () => undefined });
  // Vitest runs from the project root; jsdom gives modules an http: import.meta.url.
  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  document.documentElement.innerHTML = new DOMParser().parseFromString(html, 'text/html').documentElement.innerHTML;
}

/** Minimal modal dialog behaviour: open flag, returnValue, close and cancel events. */
export function installDialogs(): void {
  const proto = HTMLDialogElement.prototype;
  Object.defineProperty(proto, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(proto, 'close', {
    configurable: true,
    value(this: HTMLDialogElement, value?: string) {
      if (!this.hasAttribute('open')) return;
      if (value !== undefined) this.returnValue = value;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    },
  });
}

export interface RecordingContext {
  readonly calls: string[];
  readonly context: CanvasRenderingContext2D;
}

/** A 2D context that accepts every call and property, recording method names. */
export function recordingContext(): RecordingContext {
  const calls: string[] = [];
  const store = new Map<PropertyKey, unknown>();
  const handler: ProxyHandler<object> = {
    get(_target, key) {
      if (store.has(key)) return store.get(key);
      if (key === 'measureText') return () => ({ width: 10 });
      return () => {
        calls.push(String(key));
        return proxy;
      };
    },
    set(_target, key, value) {
      store.set(key, value);
      return true;
    },
  };
  const proxy = new Proxy({}, handler);
  return { calls, context: proxy as CanvasRenderingContext2D };
}

/** Route every canvas getContext('2d') to one recording context. */
export function installCanvas(): RecordingContext {
  const rec = recordingContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => rec.context);
  // The play area at its full size; counters and gauges at the size of a gauge, as in a browser.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return DOMRect.fromRect(this.matches('.hud-item, .power') ? { width: 72, height: 72 } : { width: 1280, height: 720 });
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {
        calls(rec, 'observe');
      }
      disconnect(): void {
        calls(rec, 'disconnect');
      }
    },
  );
  return rec;
}

const calls = (rec: RecordingContext, name: string): void => {
  rec.calls.push(`ResizeObserver.${name}`);
};

/** An audio port that records what it was asked to play. */
export class RecordingAudio implements AudioPort {
  readonly sounds: SoundId[] = [];
  readonly music: (MusicId | null)[] = [];
  unlock(): Promise<void> {
    this.unlocks += 1;
    return Promise.resolve();
  }
  play(id: SoundId): void {
    this.sounds.push(id);
  }
  /** Pieces that were asked to wait for the next bar. */
  readonly smooth: (MusicId | null)[] = [];
  playMusic(id: MusicId | null, at: 'beat' | 'bar' = 'beat'): void {
    this.music.push(id);
    if (at === 'bar') this.smooth.push(id);
  }
  get currentMusic(): MusicId | null {
    return this.music.at(-1) ?? null;
  }
  unlocks = 0;
  readonly intensity: number[] = [];
  setMusicIntensity(level: number): void {
    this.intensity.push(level);
  }
  readonly paused: boolean[] = [];
  setPaused(paused: boolean): void {
    this.paused.push(paused);
  }
  readonly hidden: boolean[] = [];
  setHidden(hidden: boolean): void {
    this.hidden.push(hidden);
  }
  readonly loops: LoopLevels[] = [];
  setLoops(levels: LoopLevels): void {
    this.loops.push(levels);
  }
  readonly settings: string[] = [];
  setMuted(muted: boolean): void {
    this.settings.push(`muted:${String(muted)}`);
  }
  setVolume(bus: string, value: number): void {
    this.settings.push(`${bus}:${String(value)}`);
  }
}
