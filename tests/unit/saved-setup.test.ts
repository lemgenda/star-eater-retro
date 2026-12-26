import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiTransport } from '../../js/modules/accounts/api-transport.ts';
import { SetupApi, useSavedSetup } from '../../js/modules/config/saved-setup.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { MOUNT_TABLES } from '../../js/modules/render/ship-mounts.ts';
import { applyGameSetup, currentSetupSchema, FLIGHT_LIMITS } from '../../shared/game-setup.ts';
import { partLayoutOf, shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { shipFlightSettings } from '../../shared/ship-flight-settings.ts';
import { DEFAULT_PART_LAYOUT } from '../../shared/ship-part-layout.ts';
import { FakeBackend } from '../helpers/fake-backend.ts';
import { gameSetup } from '../helpers/game-setup.ts';

const ORIGINAL = gameSetup();
const DEFAULTS = structuredClone(shipAppearanceConfig.defaults);

const storage = (): VersionedStorage => new VersionedStorage(new MemoryStore());
const transport = (backend: FakeBackend): ApiTransport => backend.api().transport;

afterEach(() => {
  applyGameSetup(ORIGINAL);
});

describe('the saved ship setup in the game', () => {
  it('takes the place of the files everywhere the game reads them', async () => {
    const setup = gameSetup({ maxSpeed: 420 });
    setup.appearance.mounts.retro.engine = { x: -0.4, y: 0 };
    setup.appearance.parts = { modern: { ...structuredClone(DEFAULT_PART_LAYOUT), order: [...DEFAULT_PART_LAYOUT.order].reverse() } };
    await useSavedSetup(transport(new FakeBackend().on('GET', '/game-setup', { setup })), storage());
    expect(shipFlightSettings.flight.maxSpeed).toBe(420);
    expect(MOUNT_TABLES.retro.engine).toEqual({ x: -0.4, y: 0 });
    expect(partLayoutOf('modern').order).toEqual([...DEFAULT_PART_LAYOUT.order].reverse());
    // What a new player starts with is not part of it.
    expect(shipAppearanceConfig.defaults).toEqual(DEFAULTS);
    applyGameSetup(ORIGINAL);
    expect(partLayoutOf('modern')).toEqual(DEFAULT_PART_LAYOUT);
  });

  it('is kept on the device for a start without a connection', async () => {
    const store = storage();
    store.write(STORAGE_KEYS.gameSetup, { setup: gameSetup({ maxSpeed: 350 }) });
    await useSavedSetup(transport(new FakeBackend().fail('GET', '/game-setup', 'unavailable', 503)), store);
    expect(shipFlightSettings.flight.maxSpeed).toBe(350);
  });

  it('goes back to the files when the server has none', async () => {
    const store = storage();
    store.write(STORAGE_KEYS.gameSetup, { setup: gameSetup({ maxSpeed: 350 }) });
    await useSavedSetup(transport(new FakeBackend().on('GET', '/game-setup', { setup: null })), store);
    expect(shipFlightSettings.flight.maxSpeed).toBe(ORIGINAL.flight.maxSpeed);
  });

  it('does not hold up the start for a slow server, and keeps its answer for the next one', async () => {
    const store = storage();
    let answer: (response: Response) => void = () => undefined;
    const slow = new ApiTransport('https://lb.example', () => new Promise((resolve) => {
      answer = resolve;
    }));
    await useSavedSetup(slow, store, 1);
    expect(shipFlightSettings.flight.maxSpeed).toBe(ORIGINAL.flight.maxSpeed);
    answer(new Response(JSON.stringify({ setup: gameSetup({ maxSpeed: 410 }) })));
    await expect.poll(() => store.read(STORAGE_KEYS.gameSetup, currentSetupSchema)?.setup?.flight.maxSpeed).toBe(410);
    expect(shipFlightSettings.flight.maxSpeed).toBe(ORIGINAL.flight.maxSpeed);
  });

  it('is saved and brought back through the admin routes', async () => {
    const list = { versions: [{ id: 2, by: 'Root', createdAt: 5, restoredFrom: null, original: true }] };
    const backend = new FakeBackend().on('GET', '/admin/game-setups', list).on('POST', '/admin/game-setups', list).on('POST', '/admin/game-setups/1/restore', list);
    const api = new SetupApi(transport(backend));
    expect(await api.versions()).toEqual(list.versions);
    await api.save(null);
    await api.restore(1);
    expect(backend.sent('POST', '/admin/game-setups')[0]?.body).toEqual({ setup: null });
  });

  it('may go as far as the sliders of the sandbox', () => {
    const page = readFileSync(join(process.cwd(), 'sandbox/starship-sandbox.html'), 'utf8');
    for (const [id, { min, max }] of [['turnSpd', FLIGHT_LIMITS.turnSpeed], ['flightAcceleration', FLIGHT_LIMITS.acceleration], ['flightMaxSpeed', FLIGHT_LIMITS.maxSpeed]] as const) {
      expect(page).toContain(`id="${id}" min="${String(min)}" max="${String(max)}"`);
    }
  });
});
