// Pure logic for the "fit under a size limit" and passport photo tools.

/**
 * 1 KB is counted as 1,000 bytes. A file under this limit is accepted whether an
 * upload form counts a KB as 1,000 or as 1,024 bytes.
 */
export const targetBytes = (kb: number): number => kb * 1000;

/** PDF render settings, from best looking to smallest. */
export const PDF_LADDER: readonly { dpi: number; quality: number }[] = [
  { dpi: 150, quality: 0.82 },
  { dpi: 150, quality: 0.68 },
  { dpi: 130, quality: 0.64 },
  { dpi: 110, quality: 0.62 },
  { dpi: 100, quality: 0.52 },
  { dpi: 90, quality: 0.48 },
  { dpi: 80, quality: 0.45 },
  { dpi: 72, quality: 0.4 },
  { dpi: 60, quality: 0.38 },
  { dpi: 50, quality: 0.34 },
  { dpi: 42, quality: 0.28 },
];

/**
 * Binary search for the first index that fits, assuming results get smaller as
 * the index grows. Returns -1 if none of the tried settings fits.
 */
export async function firstFitting(count: number, fits: (index: number) => Promise<boolean>): Promise<number> {
  let low = 0;
  let high = count - 1;
  let best = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (await fits(middle)) {
      best = middle;
      high = middle - 1;
    } else {
      low = middle + 1;
    }
  }
  return best;
}

export interface Encoded<T> {
  data: T;
  size: number;
  width: number;
  height: number;
  quality: number;
  fits: boolean;
}

export interface FitOptions {
  width: number;
  height: number;
  maxBytes: number;
  /** When true the pixel size must not change, so only quality can be lowered. */
  fixedSize?: boolean;
}

/**
 * Finds the best looking encoding at or under maxBytes: first by lowering the
 * quality, then (unless the size is fixed) by making the picture smaller.
 */
export async function fitImage<T extends { size: number }>(
  encode: (width: number, height: number, quality: number) => Promise<T>,
  { width, height, maxBytes, fixedSize = false }: FitOptions,
): Promise<Encoded<T>> {
  // Below this quality, a smaller picture looks better than a blockier one.
  const floor = fixedSize ? 0.08 : 0.5;
  const top = 0.95;
  let scale = 1;
  for (;;) {
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const attempt = async (quality: number): Promise<Encoded<T>> => {
      const data = await encode(w, h, quality);
      return { data, size: data.size, width: w, height: h, quality, fits: data.size <= maxBytes };
    };

    const highest = await attempt(top);
    if (highest.fits) return highest;
    const lowest = await attempt(floor);
    if (lowest.fits) {
      let best = lowest;
      let low = floor;
      let high = top;
      for (let step = 0; step < 6; step += 1) {
        const middle = (low + high) / 2;
        const result = await attempt(middle);
        if (result.fits) {
          best = result;
          low = middle;
        } else {
          high = middle;
        }
      }
      return best;
    }
    if (fixedSize || Math.min(w, h) <= 16) return lowest;
    // File size roughly follows the pixel count. Always shrink by at least 8%.
    scale *= Math.min(0.92, Math.sqrt(maxBytes / lowest.size) * 0.98);
  }
}

export const PRINT_DPI = 300;
const fromMillimetres = (mm: number) => Math.round((mm / 25.4) * PRINT_DPI);

export const PASSPORT_PRESETS = {
  '2x2in': { label: '2 × 2 in (51 × 51 mm)', width: 2 * PRINT_DPI, height: 2 * PRINT_DPI },
  '35x45mm': { label: '35 × 45 mm', width: fromMillimetres(35), height: fromMillimetres(45) },
} as const;

export type PassportPreset = keyof typeof PASSPORT_PRESETS;

/**
 * The part of the source photo to keep. It has the shape of the output. Zoom 1
 * uses as much of the photo as possible. panX and panY run from 0 (left or top)
 * to 1 (right or bottom), so the crop can never leave the photo.
 */
export function cropRect(
  sourceWidth: number,
  sourceHeight: number,
  outputWidth: number,
  outputHeight: number,
  zoom = 1,
  panX = 0.5,
  panY = 0.5,
) {
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  const ratio = outputWidth / outputHeight;
  const widest = Math.min(sourceWidth, sourceHeight * ratio);
  const width = widest / Math.max(1, zoom);
  const height = width / ratio;
  return {
    x: (sourceWidth - width) * clamp(panX),
    y: (sourceHeight - height) * clamp(panY),
    width,
    height,
  };
}

/**
 * Writes the print resolution into a JPEG's JFIF header, so a 600 × 600 photo
 * prints at 2 × 2 inches. Files without that header are returned unchanged.
 */
export function setJpegDpi(bytes: Uint8Array, dpi: number): Uint8Array {
  const isJfif =
    bytes.length > 18 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[3] === 0xe0 &&
    String.fromCharCode(...bytes.subarray(6, 10)) === 'JFIF';
  if (!isJfif) return bytes;
  const copy = bytes.slice();
  copy[13] = 1; // Units: dots per inch.
  copy[14] = copy[16] = dpi >> 8;
  copy[15] = copy[17] = dpi & 0xff;
  return copy;
}
