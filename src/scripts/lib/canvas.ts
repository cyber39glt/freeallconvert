// Re-drawing an image on a canvas keeps only the pixels, which is what removes
// EXIF data such as GPS location and camera details.
import type { ImageType } from './files.ts';

export async function decodeImage(file: Blob): Promise<ImageBitmap> {
  try {
    // Applies the EXIF rotation to the pixels before the EXIF data is dropped.
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('This image could not be read. It may be damaged or unsupported.');
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: ImageType, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('The image is too large for this browser to process.'));
        // Browsers silently fall back to PNG for formats they cannot write.
        else if (blob.type !== type) reject(new Error(`This browser cannot create ${type.slice(6).toUpperCase()} files.`));
        else resolve(blob);
      },
      type,
      quality,
    );
  });
}

export async function reencodeImage(file: Blob, type: ImageType, quality: number) {
  const bitmap = await decodeImage(file);
  const { width, height } = bitmap;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The image is too large for this browser to process.');
    if (type === 'image/jpeg') {
      // JPG has no transparency, so see-through areas become white.
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(bitmap, 0, 0);
    const blob = await canvasToBlob(canvas, type, type === 'image/png' ? undefined : quality);
    return { blob, width, height };
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0; // Frees canvas memory right away.
  }
}
