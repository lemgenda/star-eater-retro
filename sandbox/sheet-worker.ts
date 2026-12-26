/** Loads, decodes and reads ship sheets away from the page, so that it never stands still for a picture (sheet-reader.ts). */
import { readSheetCells } from './sheet-cells.ts';
import type { ReadSheet, SheetAnswer, SheetQuestion } from './sheet-reader.ts';

async function blobOf(picture: string | Blob): Promise<Blob> {
  if (typeof picture !== 'string') return picture;
  const response = await fetch(picture);
  if (!response.ok) throw new Error(`The picture did not load: ${String(response.status)}.`);
  return response.blob();
}

async function read({ picture, threshold }: SheetQuestion): Promise<ReadSheet> {
  const bitmap = await createImageBitmap(await blobOf(picture));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('No canvas for the picture.');
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const cells = readSheetCells(image.data, canvas.width, canvas.height, threshold);
  context.putImageData(image, 0, 0);
  return { ...cells, canvas: canvas.transferToImageBitmap() };
}

const send = (answer: SheetAnswer, transfer: Transferable[]): void => {
  postMessage(answer, { transfer });
};

addEventListener('message', ({ data }: MessageEvent<SheetQuestion>) => {
  read(data).then(
    (sheet) => {
      send({ id: data.id, sheet }, [sheet.canvas]);
    },
    (error: unknown) => {
      send({ id: data.id, error: String(error) }, []);
    },
  );
});
