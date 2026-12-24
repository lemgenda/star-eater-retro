/** Pixel styled HUD paint over the semantic DOM HUD. */
const HUD_SELECTOR = '.hud-item, .power, .boss-bar';

/** The text of `selector`, or null when it is kept for screen readers only (clipped to one pixel). */
function shownText(item: HTMLElement, selector: string): string | null {
  const node = item.querySelector<HTMLElement>(selector);
  return node === null || node.getBoundingClientRect().width === 1 ? null : node.textContent.trim();
}

export class RetroHudLayer {
  readonly #host: HTMLElement;
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  #disposed = false;

  constructor(host: HTMLElement) {
    this.#host = host;
    this.#canvas = host.ownerDocument.createElement('canvas');
    this.#canvas.className = 'retro-hud-layer';
    this.#canvas.setAttribute('aria-hidden', 'true');
    this.#canvas.setAttribute('focusable', 'false');
    const ctx = this.#canvas.getContext('2d');
    if (ctx === null) throw new Error('Canvas 2D is not available for Retro HUD');
    this.#ctx = ctx;
    this.#canvas.hidden = true;
    host.append(this.#canvas);
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#canvas.remove();
  }

  render(active: boolean): void {
    if (this.#disposed) return;
    this.#canvas.hidden = !active;
    if (!active) return;
    const bounds = this.#host.getBoundingClientRect();
    const dpr = globalThis.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(bounds.width * dpr));
    const height = Math.max(1, Math.round(bounds.height * dpr));
    if (this.#canvas.width !== width) this.#canvas.width = width;
    if (this.#canvas.height !== height) this.#canvas.height = height;
    this.#canvas.style.width = `${bounds.width}px`;
    this.#canvas.style.height = `${bounds.height}px`;
    const ctx = this.#ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, bounds.width, bounds.height);
    ctx.textBaseline = 'middle';
    ctx.font = '8px "Press Start 2P", monospace';
    for (const item of this.#host.querySelectorAll<HTMLElement>(HUD_SELECTOR)) {
      if (item.hidden || item.closest('[hidden]') !== null) continue;
      const rect = item.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const x = rect.left - bounds.left;
      const y = rect.top - bounds.top;
      const w = rect.width;
      const h = rect.height;
      ctx.fillStyle = 'rgba(5, 6, 15, 0.92)';
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
      ctx.strokeStyle = '#6e7895';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.max(0, Math.round(w) - 1), Math.max(0, Math.round(h) - 1));
      const icon = item.querySelector<HTMLImageElement>('img');
      let textX = x + 7;
      if (icon?.complete === true && icon.naturalWidth > 0) {
        const size = Math.min(16, h - 6);
        ctx.drawImage(icon, textX, y + (h - size) / 2, size, size);
        textX += size + 5;
      }
      const label = shownText(item, '.hud-label, label, [data-i18n]');
      const value = shownText(item, '.hud-value, output, .power-status');
      ctx.fillStyle = '#d8e6ff';
      if (label !== null) ctx.fillText(label, textX, y + h / 2, Math.max(0, w - (textX - x) - 8));
      if (value !== null) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(value, x + w - 7, y + h / 2, Math.max(0, w * 0.55));
        ctx.textAlign = 'left';
      }
      const meter = item.querySelector<HTMLMeterElement | HTMLProgressElement>('meter, progress');
      if (meter !== null) {
        const min = 'min' in meter ? meter.min : 0;
        const ratio = meter.max > min ? Math.max(0, Math.min(1, (meter.value - min) / (meter.max - min))) : 0;
        const barY = y + h - 5;
        const barWidth = Math.max(0, w - 12);
        ctx.fillStyle = '#26314d';
        ctx.fillRect(x + 6, barY, barWidth, 3);
        ctx.fillStyle = item.classList.contains('boss-bar') ? '#f05b72' : '#50c8ff';
        ctx.fillRect(x + 6, barY, barWidth * ratio, 3);
      }
    }
  }
}
