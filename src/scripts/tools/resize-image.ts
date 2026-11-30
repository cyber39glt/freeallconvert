import { createBatch } from '../lib/batch.ts';
import { decodeImage } from '../lib/canvas.ts';
import { jpegEncoder } from '../lib/canvas-fit.ts';
import { $ } from '../lib/dom.ts';
import { baseName, imageTypeOf } from '../lib/files.ts';
import { fitImage, targetBytes } from '../lib/targets.ts';

export default function init(root: HTMLElement): void {
  const target = $<HTMLSelectElement>(root, '[data-target]');

  const batch = createBatch(root, {
    accepts: (file) => ['image/jpeg', 'image/png'].includes(imageTypeOf(file) ?? ''),
    rejected: 'Only JPG and PNG images work here.',
    thumbnails: true,
    zipName: 'resized-images.zip',
    done: (count) => `${count} image(s) ready, each at or under ${target.value}KB.`,
    async convert(file) {
      const kb = Number(target.value);
      const image = await decodeImage(file);
      const encoder = jpegEncoder(image, { x: 0, y: 0, width: image.width, height: image.height });
      try {
        const best = await fitImage(encoder.encode, { width: image.width, height: image.height, maxBytes: targetBytes(kb) });
        if (!best.fits) throw new Error(`This image could not be made ${kb}KB or smaller.`);
        const resized = best.width !== image.width ? `resized from ${image.width}×${image.height}` : 'same dimensions';
        return {
          blob: best.data,
          name: `${baseName(file.name)}-${kb}kb.jpg`,
          note: `${best.width}×${best.height} px, ${resized}`,
        };
      } finally {
        encoder.release();
        image.close();
      }
    },
  });

  target.addEventListener('change', batch.reset);
}
