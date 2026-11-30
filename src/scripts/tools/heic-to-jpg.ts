import { createBatch } from '../lib/batch.ts';
import { $ } from '../lib/dom.ts';
import { baseName, extensionOf, EXTENSIONS } from '../lib/files.ts';
import { convertHeic } from '../lib/heic.ts';

export default function init(root: HTMLElement): void {
  const format = $<HTMLSelectElement>(root, '[data-format]');
  const quality = $<HTMLInputElement>(root, '[data-quality]');
  const qualityValue = $(root, '[data-quality-value]');

  const batch = createBatch(root, {
    accepts: (file) => ['heic', 'heif'].includes(extensionOf(file.name)) || /^image\/hei[cf]/.test(file.type),
    rejected: 'Only .heic and .heif photos work here.',
    thumbnails: false,
    zipName: 'converted-photos.zip',
    done: (count) => `Converted ${count} photo(s).`,
    async convert(file) {
      const type = format.value as 'image/jpeg' | 'image/png';
      const blob = await convertHeic(file, type, Number(quality.value) / 100);
      return { blob, name: `${baseName(file.name)}.${EXTENSIONS[type]}` };
    },
  });

  function updateQuality(): void {
    const lossless = format.value === 'image/png';
    quality.disabled = lossless;
    qualityValue.textContent = lossless ? 'Lossless' : `${quality.value}%`;
  }
  format.addEventListener('change', () => {
    updateQuality();
    batch.reset();
  });
  quality.addEventListener('input', () => {
    updateQuality();
    batch.reset();
  });
  updateQuality();
}
