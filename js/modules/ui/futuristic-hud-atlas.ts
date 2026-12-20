/**
 * Decorative Futuristic HUD atlas layer.
 *
 * The DOM remains authoritative for values, labels, visibility and controls.
 * This renderer paints only the measured frame artwork behind existing HUD
 * list items. It deliberately does not share SpriteCache: atlas pixels must
 * never be tinted or resized as individual gameplay sprites.
 */
type Rect = Readonly<{ x: number; y: number; width: number; height: number }>;

const ATLAS_URL = new URL(
  '../../../assets/images/styles/futuristic/hud/hud-elements-game-empty.png',
  import.meta.url,
).href;

/**
 * Source rectangles measured against the 1024 × 1024 production atlas.
 * Keep these as source-pixel coordinates; the labeled sheet is never loaded.
 */
const FUTURISTIC_HUD_ATLAS = {
  score: { x: 144, y: 804, width: 240, height: 78 },
  goldScore: { x: 636, y: 804, width: 244, height: 78 },
  level: { x: 108, y: 906, width: 312, height: 88 },
  stage: { x: 596, y: 906, width: 328, height: 88 },
  shieldPool: { x: 34, y: 266, width: 462, height: 76 },
  hullPool: { x: 528, y: 266, width: 462, height: 76 },
  energyPool: { x: 34, y: 478, width: 462, height: 82 },
  lives: { x: 96, y: 700, width: 336, height: 76 },
  stars: { x: 592, y: 700, width: 336, height: 76 },
  ammunition: { x: 118, y: 370, width: 292, height: 78 },
  missiles: { x: 610, y: 370, width: 292, height: 78 },
} satisfies Record<string, Rect>;

const HUD_FRAMES: Readonly<Record<string, Rect>> = {
  'hud-score': FUTURISTIC_HUD_ATLAS.score,
  'hud-level': FUTURISTIC_HUD_ATLAS.level,
  'hud-lives-item': FUTURISTIC_HUD_ATLAS.lives,
  'hud-stars-item': FUTURISTIC_HUD_ATLAS.stars,
  'hud-shield-item': FUTURISTIC_HUD_ATLAS.shieldPool,
  'hud-hull-item': FUTURISTIC_HUD_ATLAS.hullPool,
  'hud-energy-item': FUTURISTIC_HUD_ATLAS.energyPool,
  'hud-ammo-item': FUTURISTIC_HUD_ATLAS.ammunition,
  'hud-combo-item': FUTURISTIC_HUD_ATLAS.goldScore,
  'hud-miniboss-item': FUTURISTIC_HUD_ATLAS.stage,
};

export class FuturisticHudAtlasRenderer {
  readonly #root: HTMLElement;
  readonly #canvas: HTMLCanvasElement;
  readonly #context: CanvasRenderingContext2D;
  readonly #image = new Image();
  readonly #resize: ResizeObserver;
  readonly #mutations: MutationObserver;
  #frame = 0;
  #active = false;

  constructor(root: HTMLElement) {
    this.#root = root;
    this.#canvas = document.createElement('canvas');
    this.#canvas.className = 'futuristic-hud-atlas';
    this.#canvas.setAttribute('aria-hidden', 'true');
    const context = this.#canvas.getContext('2d');
    if (context === null) throw new Error('Futuristic HUD atlas canvas is unavailable.');
    this.#context = context;
    root.prepend(this.#canvas);

    this.#resize = new ResizeObserver(() => { this.#schedule(); });
    this.#resize.observe(root);
    this.#resize.observe(document.querySelector('.hud') ?? root);
    this.#mutations = new MutationObserver(() => { this.#schedule(); });
    this.#mutations.observe(root, { attributes: true, attributeFilter: ['hidden', 'class', 'data-style'], childList: true, subtree: true });

    this.#image.decoding = 'async';
    this.#image.addEventListener('load', () => { this.#schedule(); }, { once: true });
    this.#image.src = ATLAS_URL;
    this.setStyle(document.body.dataset['style'] ?? 'retro');
  }

  setStyle(style: string): void {
    this.#active = style === 'futuristic';
    this.#canvas.hidden = !this.#active;
    this.#schedule();
  }

  dispose(): void {
    cancelAnimationFrame(this.#frame);
    this.#resize.disconnect();
    this.#mutations.disconnect();
    this.#canvas.remove();
  }

  #schedule(): void {
    if (this.#frame !== 0) cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#draw();
    });
  }

  #draw(): void {
    const width = this.#root.clientWidth;
    const height = this.#root.clientHeight;
    if (!this.#active || !this.#image.complete || this.#image.naturalWidth === 0 || width === 0 || height === 0) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.#canvas.width = Math.round(width * ratio);
    this.#canvas.height = Math.round(height * ratio);
    this.#canvas.style.width = `${width}px`;
    this.#canvas.style.height = `${height}px`;
    this.#context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.#context.clearRect(0, 0, width, height);

    const rootBounds = this.#root.getBoundingClientRect();
    for (const [id, source] of Object.entries(HUD_FRAMES)) {
      const target = document.getElementById(id);
      const item = target instanceof HTMLElement ? target.closest<HTMLElement>('.hud-item') : null;
      if (item === null || item.hidden) continue;
      const bounds = item.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) continue;
      const x = bounds.left - rootBounds.left;
      const y = bounds.top - rootBounds.top;
      this.#context.drawImage(
        this.#image,
        source.x, source.y, source.width, source.height,
        x, y, bounds.width, bounds.height,
      );
    }
  }
}
