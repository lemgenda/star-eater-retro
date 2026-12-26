import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

describe('zod under the Content Security Policy', () => {
  it('makes and uses a schema without trying to run code from text', async () => {
    vi.resetModules();
    const tried = vi.fn();
    vi.stubGlobal('Function', tried);
    try {
      await import('../../js/modules/config/zod-setup.ts');
      const { z } = await import('zod');
      expect(z.object({ level: z.int() }).parse({ level: 3 })).toEqual({ level: 3 });
    } finally {
      vi.unstubAllGlobals();
    }
    expect(tried).not.toHaveBeenCalled();
  });

  it('is the first script of the page', () => {
    const imports = [...readFileSync('js/above-the-fold.ts', 'utf8').matchAll(/^import .*?'([^']+)';/gmu)].map((found) => found[1] ?? '');
    expect(imports[0]).toBe('./modules/config/zod-setup.ts');
  });
});
