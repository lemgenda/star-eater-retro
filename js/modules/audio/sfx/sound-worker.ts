/** Dedicated worker that computes the sounds, so the game never waits for them. */
import type { SoundOrder } from './sound-workshop.ts';
import { renderEffect, renderLoop } from './chip-synth.ts';

self.addEventListener('message', (event: MessageEvent<SoundOrder>) => {
  const { effects, loops } = event.data;
  const send = (id: string, samples: Float32Array<ArrayBuffer>): void => {
    self.postMessage({ id, samples }, { transfer: [samples.buffer] });
  };
  for (const [id, def] of Object.entries(effects)) send(id, renderEffect(def));
  for (const [id, def] of Object.entries(loops)) send(id, renderLoop(def));
});
