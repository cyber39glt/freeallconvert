// Small pure helpers. No browser APIs here, so they can be unit tested in Node.

export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';

export const EXTENSIONS: Record<ImageType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function baseName(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

/** Returns a name not in `used` (ignoring case) and records it there. */
export function uniqueName(name: string, used: Set<string>): string {
  const extension = extensionOf(name);
  const suffix = extension ? name.slice(-(extension.length + 1)) : '';
  const stem = name.slice(0, name.length - suffix.length);
  let candidate = name;
  for (let n = 2; used.has(candidate.toLowerCase()); n += 1) {
    candidate = `${stem} (${n})${suffix}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

/** The file's image type, from its MIME type or, failing that, its extension. */
export function imageTypeOf(file: { name: string; type: string }): ImageType | null {
  if (Object.hasOwn(EXTENSIONS, file.type)) return file.type as ImageType;
  if (file.type) return null;
  const extension = extensionOf(file.name);
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg';
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  return null;
}

export function isPdf(file: { name: string; type: string }): boolean {
  return file.type === 'application/pdf' || extensionOf(file.name) === 'pdf';
}

/** The compressor's output format. PNG has no quality setting, so it becomes WebP. */
export function compressedType(input: ImageType): ImageType {
  return input === 'image/png' ? 'image/webp' : input;
}

/** Describes how a file size changed, without hiding it when the file grew. */
export function sizeChange(before: number, after: number): string {
  if (after === before) return 'same size';
  const percent = Math.max(1, Math.round((Math.abs(before - after) / before) * 100));
  return after < before ? `${percent}% smaller` : `${percent}% larger, so keep your original`;
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) return items;
  const copy = items.slice();
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}

export type PageSize = 'fit' | 'a4' | 'letter';

export interface PageLayout {
  pageWidth: number;
  pageHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

// Sizes in PDF points (72 per inch), portrait.
const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const MAX_PAGE = 14400; // Largest page side that PDF readers support.

/** Works out the page size and where the image goes on it. */
export function layoutPage(
  imageWidth: number,
  imageHeight: number,
  size: PageSize,
  margin: number,
): PageLayout {
  if (size === 'fit') {
    // Treat image pixels as CSS pixels: 96 per inch.
    const scale = Math.min(0.75, (MAX_PAGE - 2 * margin) / Math.max(imageWidth, imageHeight));
    const width = imageWidth * scale;
    const height = imageHeight * scale;
    return { pageWidth: width + 2 * margin, pageHeight: height + 2 * margin, x: margin, y: margin, width, height };
  }
  const [short, long] = PAPER[size];
  const landscape = imageWidth > imageHeight;
  const pageWidth = landscape ? long : short;
  const pageHeight = landscape ? short : long;
  const scale = Math.min((pageWidth - 2 * margin) / imageWidth, (pageHeight - 2 * margin) / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return { pageWidth, pageHeight, x: (pageWidth - width) / 2, y: (pageHeight - height) / 2, width, height };
}

/** Lowers a render scale so the canvas stays within the browser's pixel limit. */
export function safeScale(width: number, height: number, scale: number, maxPixels = 16_000_000): number {
  const pixels = width * height * scale * scale;
  return pixels > maxPixels ? scale * Math.sqrt(maxPixels / pixels) : scale;
}

export type MediaJob = 'mp3' | 'mp4';

export interface MediaOptions {
  bitrate: string;
  crf: string;
  maxHeight: string; // "" keeps the original size
}

/** Builds the FFmpeg arguments. Arguments are passed as a list, never a shell string. */
export function ffmpegArgs(job: MediaJob, input: string, output: string, options: MediaOptions): string[] {
  if (job === 'mp3') {
    return ['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', options.bitrate, output];
  }
  // H.264 needs even width and height.
  const scale = options.maxHeight
    ? `scale=-2:'trunc(min(${Number(options.maxHeight)},ih)/2)*2'`
    : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
  return [
    '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?',
    '-vf', scale,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', options.crf, '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    output,
  ];
}
