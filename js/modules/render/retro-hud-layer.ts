/**
 * Retro HUD presentation: draw the visual HUD on a pixel-aligned canvas while
 * retaining the live DOM HUD as the accessible semantic and layout mirror.
 */
const HUD_SELECTOR = '.hud-item, .power, .boss-bar';

export class RetroHudLayer {
  readonly #host: HTMLElement;
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;

  constructor(host: HTMLElement) {
    this.#host = host;
    this.#canvas = host.ownerDocument.createElement('canvas');
    this.#canvas.className = 'retro-hud-layer';
    this.#canvas.setAttribute('aria-hidden', 'true');
    const ctx = this.#canvas.getContext('2d');
    if (ctx === null) throw new Error('Canvas 2D is not available for Retro HUD');
    this.#ctx = ctx;
    host.append(this.#canvas);
  }

  dispose(): void {
    this.#canvas.remove();
  }

  render(active: boolean): void {
    this.#canvas.hidden = !active;
    if (!active) return;
    const rect = this.#host.getBoundingClientRect();
    const dpr = globalThis.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.#canvas.width !== width) this.#canvas.width = width;
    if (this.#canvas.height !== height) this.#canvas.height = height;
    this.#canvas.style.width = `${rect.width}px`;
    this.#canvas.style.height = `${rect.height}px`;
    const ctx = this.#ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.textBaseline = 'middle';
    ctx.font = '8px "Press Start 2P", monospace';
    for (const item of this.#host.querySelectorAll<HTMLElement>(HUD_SELECTOR)) {
      if (item.hidden || item.closest('[hidden]') !== null) continue;
      const bounds = item.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) continue;
      const x = bounds.left - rect.left;
      const y = bounds.top - rect.top;
      const w = bounds.width;
      const h = bounds.height;
      ctx.fillStyle = 'rgba(5, 6, 15, 0.92)';
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
      ctx.strokeStyle = '#6e7895';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.max(0, Math.round(w) - 1), Math.max(0, Math.round(h) - 1));
      const icon = item.querySelector<HTMLImageElement>('img');
      let textX = x + 7;
      if (icon?.complete && icon.naturalWidth > 0) {
        const size = Math.min(16, h - 6);
        ctx.drawImage(icon, textX, y + (h - size) / 2, size, size);
        textX += size + 5;
      }
      const label = item.querySelector<HTMLElement>('.hud-label, label, [data-i18n]');
      const value = item.querySelector<HTMLElement>('.hud-value, output, .power-status');
      ctx.fillStyle = '#d8e6ff';
      if (label !== null) {
        const labelText = label.textContent.trim();
        ctx.fillText(labelText, textX, y + h / 2, Math.max(0, w - (textX - x) - 8));
      }
      if (value !== null) {
        const valueText = value.textContent.trim();
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(valueText, x + w - 7, y + h / 2, Math.max(0, w * 0.55));
        ctx.textAlign = 'left';
      }
      const meter = item.querySelector<HTMLMeterElement | HTMLProgressElement>('meter, progress');
      if (meter !== null) {
        const min = 'min' in meter ? meter.min : 0;
        const max = meter.max;
        const value = meter.value;
        const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
        const barY = y + h - 5;
        const barWidth = Math.max(0, w - 12);
        ctx.fillStyle = item.classList.contains('boss-bar') ? '#26314d' : '#26314d';
        ctx.fillRect(x + 6, barY, barWidth, 3);
        ctx.fillStyle = item.classList.contains('boss-bar') ? '#f05b72' : '#50c8ff';
        ctx.fillRect(x + 6, barY, barWidth * ratio, 3);
      }
    }
  }
}
