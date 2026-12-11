/**
 * Dedicated-worker metronome for the music scheduler. Timers in workers are
 * not throttled like main-thread timers when the page is busy or in the
 * background, so the look-ahead window keeps getting filled.
 * Message a positive interval in milliseconds to start ticking, 0 to stop.
 */
let timer: ReturnType<typeof setInterval> | null = null;

self.addEventListener('message', (event: MessageEvent<number>) => {
  if (timer !== null) clearInterval(timer);
  timer = null;
  if (event.data > 0) {
    timer = setInterval(() => {
      self.postMessage('tick');
    }, event.data);
  }
});
