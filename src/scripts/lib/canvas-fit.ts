// Draws (part of) a picture onto a white canvas and saves it as a JPG.
import { canvasToBlob } from './canvas.ts';

export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function drawRegion(canvas: HTMLCanvasElement, image: ImageBitmap, region: Region, width: number, height: number): void {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The image is too large for this browser to process.');
  context.fillStyle = '#fff'; // JPG has no transparency.
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, region.x, region.y, region.width, region.height, 0, 0, width, height);
}

/** An encoder for fitImage(). It redraws only when the pixel size changes. */
export function jpegEncoder(image: ImageBitmap, region: Region) {
  const canvas = document.createElement('canvas');
  return {
    encode(width: number, height: number, quality: number): Promise<Blob> {
      if (canvas.width !== width || canvas.height !== height) drawRegion(canvas, image, region, width, height);
      return canvasToBlob(canvas, 'image/jpeg', quality);
    },
    release(): void {
      canvas.width = canvas.height = 0;
    },
  };
}
