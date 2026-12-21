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
const DIALOG_ATLAS_URL = new URL(
  '../../../assets/images/styles/futuristic/hud/hud-dialogs.png',
  import.meta.url,
).href;
const DIALOG_FRAME = { x: 48, y: 38, width: 928, height: 442, insetX: 112, insetY: 96 } as const;

/** Inner luminous regions of the three matching fill strips in the fill atlas. */
const POOL_FILLS = {
  'hud-shield-meter': { x: 62, y: 68, width: 900, height: 52 },
  'hud-hull-meter': { x: 62, y: 232, width: 900, height: 52 },
  'hud-energy-meter': { x: 62, y: 398, width: 900, height: 52 },
} satisfies Record<string, Rect>;

/**
 * Provisional source rectangles visually bounded against the 1024 × 1024 production atlas.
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
  'hud-combo-item': FUTURISTIC_HUD_ATLAS.score,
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
  readonly #dialogImage = new Image();
  readonly #fillImage = new Image();
  readonly #dialogCanvases = new Map<HTMLDialogElement, HTMLCanvasElement>();
  readonly #dialogContexts = new Map<HTMLDialogElement, CanvasRenderingContext2D>();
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
    this.#dialogImage.decoding = 'async';
    this.#dialogImage.addEventListener('load', () => { this.#schedule(); }, { once: true });
    this.#dialogImage.src = DIALOG_ATLAS_URL;
    this.#fillImage.decoding = 'async';
    this.#fillImage.addEventListener('load', () => { this.#schedule(); }, { once: true });
    this.#fillImage.src = new URL(
      '../../../assets/images/styles/futuristic/hud/hud-elements-game-fillings.png',
      import.meta.url,
    ).href;
    this.#mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'class'] });
    this.#syncDialogs();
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
    for (const canvas of this.#dialogCanvases.values()) canvas.remove();
    this.#dialogCanvases.clear();
    this.#dialogContexts.clear();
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
    // Dialogs and topbar are independent layers: they must remain drawable
    // when the game HUD root is temporarily hidden or has no layout size.
    this.#syncDialogs();
    this.#drawDialogs();
    this.#drawTopbar();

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
      const scale = Math.min(bounds.width / source.width, bounds.height / source.height);
      const frameWidth = source.width * scale;
      const frameHeight = source.height * scale;
      const x = bounds.left - rootBounds.left + (bounds.width - frameWidth) / 2;
      const y = bounds.top - rootBounds.top + (bounds.height - frameHeight) / 2;
      this.#context.drawImage(
        this.#image,
        source.x, source.y, source.width, source.height,
        x, y, frameWidth, frameHeight,
      );
    }
    this.#drawPoolFills(rootBounds);
  }

  /** Paint live meter values with the matching cyan, green and magenta atlas fills. */
  #drawPoolFills(rootBounds: DOMRect): void {
    if (!this.#fillImage.complete || this.#fillImage.naturalWidth === 0) return;
    for (const [id, source] of Object.entries(POOL_FILLS)) {
      const meter = document.getElementById(id);
      if (!(meter instanceof HTMLMeterElement) || meter.closest('[hidden]') !== null) continue;
      const bounds = meter.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) continue;
      const maximum = meter.max;
      const minimum = meter.min;
      const ratio = maximum <= minimum ? 0 : Math.max(0, Math.min(1, (meter.value - minimum) / (maximum - minimum)));
      const x = bounds.left - rootBounds.left;
      const y = bounds.top - rootBounds.top;
      this.#context.save();
      this.#context.beginPath();
      this.#context.rect(x, y, bounds.width * ratio, bounds.height);
      this.#context.clip();
      this.#context.drawImage(
        this.#fillImage,
        source.x, source.y, source.width, source.height,
        x, y, bounds.width, bounds.height,
      );
      this.#context.restore();
    }
  }

  #syncDialogs(): void {
    const current = new Set(document.querySelectorAll<HTMLDialogElement>('dialog.modal'));
    for (const [dialog, canvas] of this.#dialogCanvases) {
      if (!current.has(dialog)) {
        canvas.remove();
        this.#dialogCanvases.delete(dialog);
        this.#dialogContexts.delete(dialog);
        this.#resize.unobserve(dialog);
      }
    }
    for (const dialog of current) {
      if (this.#dialogCanvases.has(dialog)) continue;
      const canvas = document.createElement('canvas');
      canvas.className = 'futuristic-dialog-atlas';
      canvas.setAttribute('aria-hidden', 'true');
      const context = canvas.getContext('2d');
      if (context === null) continue;
      dialog.prepend(canvas);
      this.#dialogCanvases.set(dialog, canvas);
      this.#dialogContexts.set(dialog, context);
      this.#resize.observe(dialog);
    }
  }

  #drawDialogs(): void {
    if (!this.#active || !this.#dialogImage.complete || this.#dialogImage.naturalWidth === 0) return;
    for (const [dialog, canvas] of this.#dialogCanvases) {
      const context = this.#dialogContexts.get(dialog);
      if (context === undefined) continue;
      const width = dialog.clientWidth;
      const height = dialog.clientHeight;
      if (width === 0 || height === 0) continue;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      const source = DIALOG_FRAME;
      const sourceX = source.insetX;
      const sourceY = source.insetY;
      const destX = Math.min(70, width / 3);
      const destY = Math.min(64, height / 3);
      const sx = [source.x, source.x + sourceX, source.x + source.width - sourceX];
      const sy = [source.y, source.y + sourceY, source.y + source.height - sourceY];
      const sw = [sourceX, source.width - sourceX * 2, sourceX];
      const sh = [sourceY, source.height - sourceY * 2, sourceY];
      const dx = [0, destX, width - destX];
      const dy = [0, destY, height - destY];
      const dw = [destX, width - destX * 2, destX];
      const dh = [destY, height - destY * 2, destY];
      for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 3; column++) {
          context.drawImage(
            this.#dialogImage,
            sx[column] ?? 0, sy[row] ?? 0, sw[column] ?? 0, sh[row] ?? 0,
            dx[column] ?? 0, dy[row] ?? 0, dw[column] ?? 0, dh[row] ?? 0,
          );
        }
      }
    }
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
