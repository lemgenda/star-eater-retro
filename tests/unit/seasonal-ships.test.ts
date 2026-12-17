import { describe, expect, it } from 'vitest';
import { isSantaShipAvailable } from '../../shared/seasonal-ships.ts';

describe('seasonal Santa ship availability (Europe/Zagreb)', () => {
  it('includes December 15 through January 15, inclusive', () => {
    expect(isSantaShipAvailable(new Date('2026-12-14T22:59:59.999Z'))).toBe(false);
    expect(isSantaShipAvailable(new Date('2026-12-14T23:00:00.000Z'))).toBe(true);
    expect(isSantaShipAvailable(new Date('2026-12-31T22:59:59.999Z'))).toBe(true);
    expect(isSantaShipAvailable(new Date('2027-01-15T22:59:59.999Z'))).toBe(true);
    expect(isSantaShipAvailable(new Date('2027-01-15T23:00:00.000Z'))).toBe(false);
  });
});
