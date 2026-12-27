/** Paints the pictures of one background layer onto a canvas of its own, dimmed as its style asks. */
import type { Box, LayerLook, Picture, Size } from './background-layers.ts';

type Context = CanvasRenderingContext2D;

/** The size and place of a picture whose own size is `own`. */
export function placePicture({ fit, at }: Pick<Picture, 'fit' | 'at'>, box: Box, own: Size): Box {
  const scale = fit === 'cover' ? Math.max(box.width / own.width, box.height / own.height) : (box.height * fit) / own.height;
  const width = own.width * scale;
  const height = own.height * scale;
  return { x: box.x + (box.width - width) * at[0], y: box.y + (box.height - height) * at[1], width, height };
}

/** Takes the colour out of what is painted in `box`, down to `saturation`. The box must be opaque. */
function fadeColour(ctx: Context, { x, y, width, height }: Box, saturation: number): void {
  ctx.globalCompositeOperation = 'saturation';
  ctx.globalAlpha = 1 - saturation;
  ctx.fillStyle = '#000';
  ctx.fillRect(x, y, width, height);
}

/** Lets the sides of `box` run out into nothing. */
function fadeSides(ctx: Context, { x, y, width, height }: Box, [across, down]: readonly [number, number]): void {
  ctx.globalCompositeOperation = 'destination-in';
  ctx.globalAlpha = 1;
  for (const [gradient, share] of [[ctx.createLinearGradient(x, 0, x + width, 0), across], [ctx.createLinearGradient(0, y, 0, y + height), down]] as const) {
    gradient.addColorStop(0, 'transparent');
    gradient.addColorStop(share, '#000');
    gradient.addColorStop(1 - share, '#000');
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, width, height);
  }
}

/** One picture, or a row of it, cut off at its window. */
function drawPicture(ctx: Context, picture: Picture, image: HTMLImageElement, layer: Size, scale: number): void {
  const box = picture.box(layer);
  const seen = picture.window?.(layer) ?? box;
  const at = placePicture(picture, box, { width: image.naturalWidth, height: image.naturalHeight });
  // The finer ways soften the smallest stars; below half its size a picture needs them.
  ctx.imageSmoothingQuality = at.width * scale < image.naturalWidth / 2 ? 'high' : 'low';
  ctx.beginPath();
  ctx.rect(seen.x, seen.y, seen.width, seen.height);
  ctx.clip();
  const first = picture.repeat === true ? at.x - Math.ceil((at.x - box.x) / at.width) * at.width : at.x;
  const end = picture.repeat === true ? box.x + box.width : first + 1;
  for (let x = first; x < end; x += at.width) ctx.drawImage(image, x, at.y, at.width, at.height);
}

/**
 * `ctx` and `spare` are canvases of the same size, `scale` pixels to a page
 * pixel. A picture without an image is left out.
 */
export function paintLayer(ctx: Context, spare: Context, layer: Size, scale: number, pictures: readonly Picture[], look: LayerLook, images: ReadonlyMap<string, HTMLImageElement>): void {
  for (const each of [ctx, spare]) each.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, layer.width, layer.height);
  if (look.ground !== undefined) {
    ctx.fillStyle = look.ground;
    ctx.fillRect(0, 0, layer.width, layer.height);
  }
  for (const picture of pictures) {
    const image = images.get(picture.url);
    if (image === undefined) continue;
    const alone = picture.fade !== undefined;
    const target = alone ? spare : ctx;
    target.save();
    if (alone) target.clearRect(0, 0, layer.width, layer.height);
    else target.globalCompositeOperation = look.join;
    drawPicture(target, picture, image, layer, scale);
    if (picture.fade !== undefined) {
      const box = picture.box(layer);
      if (look.saturation !== undefined) fadeColour(target, box, look.saturation);
      fadeSides(target, box, picture.fade);
    }
    target.restore();
    if (!alone) continue;
    ctx.globalCompositeOperation = look.join;
    ctx.drawImage(spare.canvas, 0, 0, spare.canvas.width / scale, spare.canvas.height / scale);
  }
  const whole = { x: 0, y: 0, ...layer };
  // Pictures that fade have lost their colour one by one: half transparent, a layer cannot any more.
  if (look.saturation !== undefined && !pictures.some(({ fade }) => fade !== undefined)) fadeColour(ctx, whole, look.saturation);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 1 - look.brightness;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, layer.width, layer.height);
}
