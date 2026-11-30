// HEIC decoding. Safari can open HEIC itself. Other browsers use heic2any, which
// is downloaded only when it is first needed.
import { canvasToBlob } from './canvas.ts';
import type { ImageType } from './files.ts';

const TIME_LIMIT = 90_000;

type Convert = typeof import('heic2any').default;
type WorkerHost = Window & { __heic2any__worker?: Worker | null };

/*
 * heic2any 0.0.4 starts one background worker when it loads and reuses it for
 * every photo. After decoding some files (10-bit photos, for example) that worker
 * stops answering, which would freeze every later conversion. So each photo gets
 * a fresh worker, which is shut down afterwards. To make new ones, the address of
 * the library's worker script is noted while the library loads.
 */
let loading: Promise<{ convert: Convert; script: string | URL }> | undefined;

function loadLibrary() {
  loading ??= (async () => {
    const NativeWorker = window.Worker;
    let script: string | URL | undefined;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        script = url;
      }
    };
    try {
      const { default: convert } = await import('heic2any');
      if (!script) throw new Error('The HEIC converter did not start.');
      return { convert, script };
    } finally {
      window.Worker = NativeWorker;
    }
  })();
  // A failed download can be tried again.
  loading.catch(() => (loading = undefined));
  return loading;
}

async function withLibrary(file: Blob, type: ImageType, quality: number): Promise<Blob> {
  const { convert, script } = await loadLibrary().catch(() => {
    throw new Error('The HEIC converter could not load. Check your connection and try again.');
  });
  const host = window as WorkerHost;
  host.__heic2any__worker ??= new Worker(script);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const output = await Promise.race([
      convert({ blob: file, toType: type, quality }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), TIME_LIMIT);
      }),
    ]);
    return Array.isArray(output) ? output[0]! : output;
  } catch {
    throw new Error('This photo could not be converted. It may be damaged, or use a newer HEIC format that this converter cannot read.');
  } finally {
    clearTimeout(timer);
    host.__heic2any__worker?.terminate();
    host.__heic2any__worker = null;
  }
}

async function withBrowser(file: Blob, type: ImageType, quality: number): Promise<Blob | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The image is too large for this browser to process.');
    context.drawImage(bitmap, 0, 0);
    return await canvasToBlob(canvas, type, quality);
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}

export async function convertHeic(file: Blob, type: 'image/jpeg' | 'image/png', quality: number): Promise<Blob> {
  return (await withBrowser(file, type, quality)) ?? withLibrary(file, type, quality);
}
