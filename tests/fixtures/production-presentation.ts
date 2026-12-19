import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { botInput } from '../helpers/bot.ts';
import { newWorld, run } from '../helpers/world.ts';
import { StylePresenter } from '../../js/modules/app/style-presenter.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';

interface Capture {
  readonly dataUrl: string;
  readonly worldUnchanged: boolean;
}

interface PresentationProbe extends Window {
  __productionPresentationReady?: boolean;
  __productionPresentationSetStyle?: (style: VisualStyleId) => Promise<Capture>;
  __productionPresentationRender?: () => { readonly width: number; readonly height: number };
  __productionPresentationDispose?: () => void;
  __productionPresentationCheckFallback?: () => Promise<{ readonly current: VisualStyleId; readonly dataset: string }>;
}

const canvas = document.getElementById('arena');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Production renderer canvas is missing.');

const world = newWorld({ seed: 7319, startLevel: 30 });
run(world, 12, botInput);

// Pin the same visible ship state for every style so the captures compare
// presentation, not progression or a different simulation snapshot.
world.run.arsenal.blaster = true;
world.run.arsenal.bullets = 12;
world.run.arsenal.cooldown = 0.1;
world.run.arsenal.alienLaser = true;
world.run.arsenal.energy = 100;
world.run.arsenal.energyCapacity = 100;
world.run.arsenal.beam.status = 'firing';
world.run.arsenal.beam.timer = 1;
world.run.arsenal.beam.dual = true;
world.powers.shield.status = 'active';
world.powers.shield.remaining = 1;
world.player.thrust = 1;
world.player.braking = 0.5;
world.player.sinceHit = 0.1;
world.player.invulnerable = 0;

const snapshot = (): string => JSON.stringify({
  player: world.player,
  run: world.run,
  powers: world.powers,
  enemies: world.enemies,
  projectiles: world.projectiles,
  beams: world.beams,
  hazards: world.hazards,
  collectables: world.collectables,
  bosses: world.bosses,
});
const initialState = snapshot();
let renderer: Renderer | null = null;
let selectedStyle: VisualStyleId = 'retro';
const sprites = new SpriteCache();
const styles = new StylePresenter({
  sprites,
  root: document.body,
  device: () => selectedStyle,
  saveDevice: (style) => {
    selectedStyle = style;
  },
  saveProfile: () => Promise.resolve(),
});
const look = () => ({ hull: '#d9a441', decal: '#f4f4f4', futuristicDesign: 'hunter' as const });
const render = (): void => {
  if (renderer === null) throw new Error('Production renderer is not initialised.');
  renderer.render(world, 0.5, 1 / 60);
};
const frame = (): Promise<void> => new Promise((resolve) => {
  requestAnimationFrame(() => {
    resolve();
  });
});
const probe = window as PresentationProbe;

probe.__productionPresentationSetStyle = async (style: VisualStyleId): Promise<Capture> => {
  renderer?.dispose();
  await styles.profile(style);
  if (styles.current !== style || document.body.dataset['style'] !== style) throw new Error(`StylePresenter did not show ${style}.`);
  renderer = new Renderer(canvas, sprites, new Effects(), look);
  for (let i = 0; i < 10; i++) {
    render();
    await frame();
  }
  // The Futuristic sheet and Modern inline SVG hull decode asynchronously
  // after their first production-renderer frame.
  await new Promise<void>((resolve) => {
    window.setTimeout(() => {
      resolve();
    }, 700);
  });
  render();
  return { dataUrl: canvas.toDataURL(), worldUnchanged: snapshot() === initialState };
};
probe.__productionPresentationRender = () => {
  render();
  return { width: canvas.width, height: canvas.height };
};
probe.__productionPresentationDispose = () => {
  renderer?.dispose();
};
probe.__productionPresentationCheckFallback = async () => {
  selectedStyle = 'futuristic';
  await styles.account('tourist', false);
  return { current: styles.current, dataset: document.body.dataset['style'] ?? '' };
};

await styles.account('admin', true);
await styles.profile('retro');
await frame();
probe.__productionPresentationReady = true;
