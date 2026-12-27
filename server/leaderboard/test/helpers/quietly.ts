import { expect, vi } from 'vitest';

/** What a refusal logs is part of the test, not of its output. */
export async function quietly(sink: 'warn' | 'error', run: () => Promise<void>): Promise<void> {
  const spy = vi.spyOn(console, sink).mockReturnValue(undefined);
  try {
    await run();
    expect(spy).toHaveBeenCalled();
  } finally {
    spy.mockRestore();
  }
}
