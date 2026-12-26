/** A saved ship setup for tests: that of the game's files, with changes to the flight. */
import { gameSetupSchema, type GameSetup } from '../../shared/game-setup.ts';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { shipFlightSettings } from '../../shared/ship-flight-settings.ts';

export function gameSetup(flight: Partial<GameSetup['flight']> = {}): GameSetup {
  const { futuristic, mounts, parts } = structuredClone(shipAppearanceConfig);
  const setup = gameSetupSchema.parse({ version: 1, appearance: { futuristic, mounts, parts }, flight: shipFlightSettings.flight });
  return { ...setup, flight: { ...setup.flight, ...flight } };
}
