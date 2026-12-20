import { describe, expect, it } from 'vitest';
import { Parallax } from '../../js/modules/ui/parallax.ts';
import type { World } from '../../js/modules/world/types.ts';

class FakeElement {
  className = '';
  hidden = false;
  readonly dataset: Record<string, string> = {};
  readonly children: FakeElement[] = [];
  readonly attributes = new Map<string, string>();
  readonly style = {
    backgroundImage: '',
    values: new Map<string, string>(),
    setProperty: (name: string, value: string): void => {
      this.style.values.set(name, value);
    },
  };
  ownerDocument: FakeDocument | null = null;

  constructor(readonly tagName: string) {}

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  append(...nodes: FakeElement[]): void {
    this.children.push(...nodes);
  }

  prepend(node: FakeElement): void {
    this.children.unshift(node);
  }

  replaceChildren(...nodes: FakeElement[]): void {
    this.children.splice(0, this.children.length, ...nodes);
  }
}

class FakeDocument {
  readonly body = { dataset: { style: 'futuristic' } };

  createElement(tagName: string): FakeElement {
    const element = new FakeElement(tagName);
    element.ownerDocument = this;
    return element;
  }
}

function fixture() {
  const document = new FakeDocument();
  const root = document.createElement('div');
  const state = {
    tick: 1,
    run: { level: 1 },
    rng: { state: 12345 },
    config: { rules: { arena: { width: 1000, height: 1000 } } },
    player: { pos: { x: 750, y: 250 } },
  };
  return {
    parallax: new Parallax(root as unknown as HTMLElement),
    root,
    document,
    state,
    world: state as unknown as World,
  };
}

function getScene(root: FakeElement): FakeElement {
  const scene = root.children[0];
  if (scene === undefined) throw new Error('Futuristic scene was not created');
  return scene;
}

describe('Futuristic Parallax', () => {
  it('creates six base tiles with a Stars layer on every tile and optional upper layers', () => {
    const { parallax, root, world } = fixture();
    parallax.update(world);

    const scene = getScene(root);
    expect(scene.className).toBe('futuristic-background');
    expect(scene.children).toHaveLength(6);
    for (const tile of scene.children) {
      expect(tile.className).toBe('futuristic-background-tile');
      expect(tile.children.some((layer) => layer.className.endsWith('futuristic-background-layer-stars'))).toBe(true);
    }
    const gasCount = scene.children.filter((tile) =>
      tile.children.some((layer) => layer.className.endsWith('futuristic-background-layer-gasses')),
    ).length;
    const galaxyCount = scene.children.filter((tile) =>
      tile.children.some((layer) => layer.className.endsWith('futuristic-background-layer-galaxy-objects')),
    ).length;
    expect(gasCount).toBeGreaterThanOrEqual(1);
    expect(gasCount).toBeLessThanOrEqual(6);
    expect(galaxyCount).toBeGreaterThanOrEqual(1);
    expect(galaxyCount).toBeLessThanOrEqual(6);
    expect(root.style.values.get('--px')).toBe('0.500');
    expect(root.style.values.get('--py')).toBe('-0.500');
  });

  it('keeps the same level composition when the live simulation RNG advances', () => {
    const { parallax, root, world, state } = fixture();
    parallax.update(world);
    const scene = getScene(root);
    const tiles = scene.children;
    state.rng.state = 987654;
    state.tick++;
    parallax.update(world);
    expect(scene.children).toBe(tiles);
    const expectedSeed = (12345 ^ Math.imul(1, 0x9e3779b9)) >>> 0;
    expect(scene.dataset['seed']).toBe(String(expectedSeed));
  });

  it('hides the Futuristic scene for other styles and restores it without rebuilding', () => {
    const { parallax, root, document, world, state } = fixture();
    parallax.update(world);
    const scene = getScene(root);
    const tiles = scene.children;
    document.body.dataset.style = 'modern';
    state.tick++;
    parallax.update(world);
    expect(scene.hidden).toBe(true);
    document.body.dataset.style = 'futuristic';
    state.tick++;
    parallax.update(world);
    expect(scene.hidden).toBe(false);
    expect(scene.children).toBe(tiles);
  });

  it('regenerates on level changes, a new run, and a world reset', () => {
    const { parallax, root, document, world, state } = fixture();
    parallax.update(world);
    const scene = getScene(root);
    state.run.level = 2;
    state.tick++;
    parallax.update(world);
    expect(scene.dataset['level']).toBe('2');

    document.body.dataset.style = 'modern';
    state.tick = 0;
    state.rng.state = 777;
    parallax.update(world);
    document.body.dataset.style = 'futuristic';
    state.tick++;
    parallax.update(world);
    const expectedSeed = (777 ^ Math.imul(2, 0x9e3779b9)) >>> 0;
    expect(scene.dataset['seed']).toBe(String(expectedSeed));

    parallax.update(null);
    expect(scene.hidden).toBe(true);
    state.tick = 1;
    parallax.update(world);
    expect(scene.hidden).toBe(false);
  });
});
