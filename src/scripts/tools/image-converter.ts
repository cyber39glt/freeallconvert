import { reencodeImage } from '../lib/canvas.ts';
import { $, button, downloadLink, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, compressedType, EXTENSIONS, imageTypeOf, sizeChange, uniqueName, type ImageType } from '../lib/files.ts';
import { queueRow, setPill } from '../lib/queue.ts';
import { makeZip } from '../lib/zip.ts';

interface Item {
  file: File;
  preview: string; // Object URL of the original, used as its thumbnail.
  result?: { blob: Blob; name: string; url: string };
  error?: string;
}

export default function init(root: HTMLElement): void {
  const compress = root.dataset.compress === 'true';
  let items: Item[] = [];
  const format = $<HTMLSelectElement>(root, '[data-format]');
  const quality = $<HTMLInputElement>(root, '[data-quality]');
  const qualityValue = $(root, '[data-quality-value]');
  const qualityNote = $(root, '[data-quality-note]');
  const list = $(root, '[data-list]');
  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const zip = $<HTMLButtonElement>(root, '[data-zip]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');

  const release = (item: Item) => {
    if (item.result) URL.revokeObjectURL(item.result.url);
    item.result = undefined;
    item.error = undefined;
  };

  function render(): void {
    list.replaceChildren(
      ...items.map((item) =>
        queueRow({
          name: item.result?.name ?? item.file.name,
          size: item.file.size,
          outputSize: item.result?.blob.size,
          state: item.result ? 'done' : item.error ? 'failed' : 'ready',
          note: item.result && compress ? sizeChange(item.file.size, item.result.blob.size) : undefined,
          error: item.error,
          preview: item.preview,
          actions: [
            ...(item.result ? [downloadLink(item.result.url, item.result.name)] : []),
            button('Remove', () => {
              release(item);
              URL.revokeObjectURL(item.preview);
              items = items.filter((other) => other !== item);
              render();
            }),
          ],
        }),
      ),
    );
    convert.disabled = items.length === 0;
    clear.hidden = items.length === 0;
    zip.hidden = items.filter((item) => item.result).length < 2;
  }

  /** Old results no longer match once a setting changes. */
  function resetResults(): void {
    items.forEach(release);
    status(root, '');
    render();
  }

  function updateQuality(): void {
    const lossless = format.value === 'image/png';
    quality.disabled = lossless;
    qualityValue.textContent = lossless ? 'Lossless' : `${quality.value}%`;
    qualityNote.hidden = !lossless;
  }

  setupDropzone(root, (files) => {
    const accepted = files.filter((file) => imageTypeOf(file));
    items.push(...accepted.map((file) => ({ file, preview: URL.createObjectURL(file) })));
    const skipped = files.length - accepted.length;
    status(root, skipped ? `Skipped ${skipped} file(s). Only JPG, PNG and WebP images work here.` : '', 'error');
    render();
  });

  format.addEventListener('change', () => {
    updateQuality();
    resetResults();
  });
  quality.addEventListener('input', () => {
    updateQuality();
    if (items.some((item) => item.result)) resetResults();
  });

  convert.addEventListener('click', async () => {
    const used = new Set<string>();
    items.forEach(release);
    status(root, '');
    render();
    setBusy(root, true);
    for (const [index, item] of items.entries()) {
      progress(root, index / items.length, `Converting ${index + 1} of ${items.length}`);
      // Only the pill is updated here. Redrawing the list would re-enable its buttons.
      const rowPill = list.children[index]!.querySelector<HTMLElement>('[data-pill]')!;
      setPill(rowPill, 'working');
      await nextFrame();
      try {
        const type =
          format.value === 'auto' ? compressedType(imageTypeOf(item.file)!) : (format.value as ImageType);
        const { blob } = await reencodeImage(item.file, type, Number(quality.value) / 100);
        const name = uniqueName(`${baseName(item.file.name)}.${EXTENSIONS[type]}`, used);
        item.result = { blob, name, url: URL.createObjectURL(blob) };
      } catch (error) {
        item.error = errorMessage(error);
      }
      setPill(rowPill, item.result ? 'done' : 'failed');
    }
    progress(root, null);
    setBusy(root, false);
    render();
    const done = items.filter((item) => item.result).length;
    const failed = items.length - done;
    const verb = compress ? 'Compressed' : 'Converted';
    status(
      root,
      failed
        ? `${verb} ${done} image(s). ${failed} failed.`
        : `${verb} ${done} image(s). EXIF metadata was removed.`,
      failed ? 'error' : 'success',
    );
  });

  zip.addEventListener('click', async () => {
    setBusy(root, true);
    try {
      const results = items.flatMap((item) => (item.result ? [item.result] : []));
      const blob = await makeZip(results, (fraction) => progress(root, fraction, 'Building ZIP'));
      saveBlob(blob, 'converted-images.zip');
    } catch (error) {
      status(root, `Could not build the ZIP: ${errorMessage(error)}`, 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
    }
  });

  clear.addEventListener('click', () => {
    items.forEach((item) => {
      release(item);
      URL.revokeObjectURL(item.preview);
    });
    items = [];
    status(root, '');
    render();
  });

  updateQuality();
  render();
}
