import { describe, expect, it, vi } from 'vitest';
import { isSantaShipAvailable } from '../../shared/seasonal-ships.ts';

describe('seasonal Santa ship availability (Europe/Zagreb)', () => {
  it('includes December 15 through January 15, inclusive', () => {
    expect(isSantaShipAvailable(new Date('2026-12-14T22:59:59.999Z'))).toBe(false);
    expect(isSantaShipAvailable(new Date('2026-12-14T23:00:00.000Z'))).toBe(true);
    expect(isSantaShipAvailable(new Date('2026-12-31T22:59:59.999Z'))).toBe(true);
    expect(isSantaShipAvailable(new Date('2027-01-15T22:59:59.999Z'))).toBe(true);
    expect(isSantaShipAvailable(new Date('2027-01-15T23:00:00.000Z'))).toBe(false);
  });

  it('asks the calendar once an hour, because the drawing code asks for every shot', () => {
    const format = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    const start = Date.parse('2026-12-20T10:00:00.000Z');
    for (let i = 0; i < 1000; i += 1) expect(isSantaShipAvailable(new Date(start + i))).toBe(true);
    expect(format).toHaveBeenCalledOnce();
    format.mockRestore();
  });
});
