/** Browser gate: the bot controls of the ship sandbox change what a hit really does. */
import type { Page } from 'playwright';

interface Health {
  readonly hp: number;
  readonly shieldHp: number;
}
interface Place {
  readonly x: number;
  readonly y: number;
}
type Check = (condition: boolean, message: string) => void;

const CONTROLS = ['droneWeapon', 'droneShoot', 'droneHp', 'hullMaxHp', 'shieldMaxHp', 'shieldEnabled', 'projectileDamage', 'beamDamage', 'pulseDamage'] as const;

async function set(page: Page, id: string, value: string | boolean): Promise<void> {
  await page.locator(`#${id}`).evaluate((element, next) => {
    const control = element as HTMLSelectElement | HTMLInputElement;
    if (typeof next === 'boolean') (control as HTMLInputElement).checked = next;
    else control.value = next;
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

const press = (page: Page, id: string): Promise<void> => page.locator(`#${id}`).evaluate((button) => { (button as HTMLButtonElement).click(); });

const health = (page: Page): Promise<Health> => page.evaluate(() => {
  const { ship } = (window as unknown as { __sandboxBeamPreviewDebug: { ship: Health } }).__sandboxBeamPreviewDebug;
  return { hp: ship.hp, shieldHp: ship.shieldHp };
});

/** Lets one new bot attack a repaired ship and tells what the first hit left. */
async function firstHit(page: Page, weapon: string): Promise<Health> {
  await set(page, 'droneShoot', false);
  await press(page, 'clearDroneBtn');
  await set(page, 'droneWeapon', weapon);
  await press(page, 'resetShipBtn');
  await press(page, 'spawnDroneBtn');
  // Near the ship, as a pulse reaches 200 units only.
  await page.evaluate(() => {
    const { ship, drones } = (window as unknown as { __sandboxBeamPreviewDebug: { ship: Place; drones: Place[] } }).__sandboxBeamPreviewDebug;
    for (const drone of drones) Object.assign(drone, { x: ship.x + 130, y: ship.y, vx: 0, vy: 0 });
  });
  const before = await health(page);
  await set(page, 'droneShoot', true);
  const handle = await page.waitForFunction((full) => {
    const { ship } = (window as unknown as { __sandboxBeamPreviewDebug: { ship: Health } }).__sandboxBeamPreviewDebug;
    return ship.hp < full.hp || ship.shieldHp < full.shieldHp ? { hp: ship.hp, shieldHp: ship.shieldHp } : null;
  }, before, { timeout: 15000 });
  const after = await handle.jsonValue();
  await set(page, 'droneShoot', false);
  if (after === null) throw new Error(`The bot never hit with ${weapon}`);
  return after;
}

export async function sandboxBots(page: Page, check: Check): Promise<void> {
  const before = await page.evaluate((ids) => ids.map((id) => {
    const control = document.getElementById(id) as HTMLInputElement;
    return { id, value: control.type === 'checkbox' ? control.checked : control.value };
  }), [...CONTROLS]);
  await set(page, 'hullMaxHp', '1500');
  await set(page, 'shieldMaxHp', '50');
  await set(page, 'shieldEnabled', true);
  await set(page, 'projectileDamage', '200');
  await set(page, 'pulseDamage', '120');

  const seen = {
    shot: await firstHit(page, 'projectile'),
    pulse: await firstHit(page, 'pulse'),
  };
  check(seen.shot.shieldHp === 0 && seen.shot.hp === 1350, `a shot of 200 should empty a shield of 50 and take 150 of 1500 hull: ${JSON.stringify(seen.shot)}`);
  check(seen.pulse.shieldHp === 0 && seen.pulse.hp === 1430, `an Ion Pulse of 120 should empty a shield of 50 and take 70 of the hull: ${JSON.stringify(seen.pulse)}`);

  await set(page, 'shieldMaxHp', '600');
  await set(page, 'shieldEnabled', false);
  await set(page, 'beamDamage', '300');
  const open = await firstHit(page, 'projectile');
  check(open.shieldHp === 600 && open.hp === 1300, `a shot should pass a shield that is switched off, which keeps its points: ${JSON.stringify(open)}`);
  const beam = await firstHit(page, 'beam');
  check(beam.shieldHp === 600 && beam.hp < 1500 && beam.hp > 1450, `a beam should take a little of the hull each frame: ${JSON.stringify(beam)}`);
  await set(page, 'shieldMaxHp', '0');
  await set(page, 'shieldEnabled', true);
  const empty = await firstHit(page, 'projectile');
  check(empty.shieldHp === 0 && empty.hp === 1300, `a shield without points should stop nothing: ${JSON.stringify(empty)}`);

  await page.locator('body').press('q');
  check(!(await page.locator('#shieldEnabled').isChecked()), 'the key Q should change the box of the shield too.');
  await page.locator('body').press('q');

  await press(page, 'clearDroneBtn');
  for (const { id, value } of before) await set(page, id, value);
  for (let bot = 0; bot < 3; bot++) await press(page, 'spawnDroneBtn');
  await press(page, 'resetShipBtn');
}
