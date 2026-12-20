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

const TOPBAR_CONTROLS = {
  pause: { x: 592, y: 150, width: 80, height: 80 },
  soundOn: { x: 36, y: 150, width: 216, height: 100 },
  soundOff: { x: 280, y: 150, width: 216, height: 100 },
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
  readonly #topbar: HTMLElement | null;
  readonly #topbarCanvas: HTMLCanvasElement | null;
  readonly #topbarContext: CanvasRenderingContext2D | null;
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

    this.#topbar = document.querySelector<HTMLElement>('.topbar');
    this.#topbarCanvas = this.#topbar === null ? null : document.createElement('canvas');
    this.#topbarContext = this.#topbarCanvas?.getContext('2d') ?? null;
    if (this.#topbar !== null && this.#topbarCanvas !== null) {
      this.#topbarCanvas.className = 'futuristic-topbar-atlas';
      this.#topbarCanvas.setAttribute('aria-hidden', 'true');
      this.#topbar.prepend(this.#topbarCanvas);
    }

    this.#resize = new ResizeObserver(() => { this.#schedule(); });
    this.#resize.observe(root);
    this.#resize.observe(document.querySelector('.hud') ?? root);
    if (this.#topbar !== null) this.#resize.observe(this.#topbar);
    this.#mutations = new MutationObserver(() => { this.#schedule(); });
    this.#mutations.observe(root, { attributes: true, attributeFilter: ['hidden', 'class', 'data-style'], childList: true, subtree: true });
    if (this.#topbar !== null) this.#mutations.observe(this.#topbar, { attributes: true, attributeFilter: ['aria-pressed', 'aria-label', 'hidden'], childList: true, subtree: true });

    this.#image.decoding = 'async';
    this.#image.addEventListener('load', () => { this.#schedule(); }, { once: true });
    this.#image.src = ATLAS_URL;
    this.setStyle(document.body.dataset['style'] ?? 'retro');
  }

  setStyle(style: string): void {
    this.#active = style === 'futuristic';
    this.#canvas.hidden = !this.#active;
    if (this.#topbarCanvas !== null) this.#topbarCanvas.hidden = !this.#active;
    this.#schedule();
  }

  dispose(): void {
    cancelAnimationFrame(this.#frame);
    this.#resize.disconnect();
    this.#mutations.disconnect();
    this.#canvas.remove();
    this.#topbarCanvas?.remove();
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
    this.#drawTopbar();
  }

  #drawTopbar(): void {
    if (this.#topbar === null || this.#topbarCanvas === null || this.#topbarContext === null) return;
    const width = this.#topbar.clientWidth;
    const height = this.#topbar.clientHeight;
    if (width === 0 || height === 0) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.#topbarCanvas.width = Math.round(width * ratio);
    this.#topbarCanvas.height = Math.round(height * ratio);
    this.#topbarCanvas.style.width = `${width}px`;
    this.#topbarCanvas.style.height = `${height}px`;
    this.#topbarContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.#topbarContext.clearRect(0, 0, width, height);

    const rootBounds = this.#topbar.getBoundingClientRect();
    const pause = document.getElementById('btn-pause');
    const mute = document.getElementById('btn-mute');
    if (pause instanceof HTMLElement) {
      const bounds = pause.getBoundingClientRect();
      if (bounds.width > 0 && bounds.height > 0) {
        this.#topbarContext.drawImage(this.#image, TOPBAR_CONTROLS.pause.x, TOPBAR_CONTROLS.pause.y, TOPBAR_CONTROLS.pause.width, TOPBAR_CONTROLS.pause.height, bounds.left - rootBounds.left, bounds.top - rootBounds.top, bounds.width, bounds.height);
      }
    }
    if (mute instanceof HTMLElement) {
      const bounds = mute.getBoundingClientRect();
      const source = mute.getAttribute('aria-pressed') === 'true' ? TOPBAR_CONTROLS.soundOff : TOPBAR_CONTROLS.soundOn;
      if (bounds.width > 0 && bounds.height > 0) {
        this.#topbarContext.drawImage(this.#image, source.x, source.y, source.width, source.height, bounds.left - rootBounds.left, bounds.top - rootBounds.top, bounds.width, bounds.height);
      }
    }
  }
}
