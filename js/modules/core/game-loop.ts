/** Fixed-timestep loop with render interpolation. */
export const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;

export interface LoopCallbacks {
  step(dt: number): void;
  render(alpha: number): void;
}

export interface FrameScheduler {
  request(callback: (time: number) => void): number;
  cancel(handle: number): void;
  now(): number;
}

export const browserScheduler: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => {
    cancelAnimationFrame(handle);
  },
  now: () => performance.now(),
};

export function startLoop(
  callbacks: LoopCallbacks,
  scheduler: FrameScheduler = browserScheduler,
): () => void {
  let acc = 0;
  let last = scheduler.now();
  let handle = 0;
  let running = true;
  const frame = (now: number): void => {
    if (!running) return;
    acc += Math.min(Math.max(0, now - last) / 1000, STEP * MAX_STEPS_PER_FRAME);
    last = now;
    while (acc >= STEP) {
      callbacks.step(STEP);
      acc -= STEP;
    }
    callbacks.render(acc / STEP);
    handle = scheduler.request(frame);
  };
  handle = scheduler.request(frame);
  return () => {
    running = false;
    scheduler.cancel(handle);
  };
}
