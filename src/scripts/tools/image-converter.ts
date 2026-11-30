import { reencodeImage } from '../lib/canvas.ts';
import { $, button, downloadLink, el, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, compressedType, EXTENSIONS, formatBytes, imageTypeOf, sizeChange, uniqueName, type ImageType } from '../lib/files.ts';
import { makeZip } from '../lib/zip.ts';

interface Item {
  file: File;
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
      ...items.map((item) => {
        let detail = formatBytes(item.file.size);
        if (item.result) {
          detail += ` → ${formatBytes(item.result.blob.size)}`;
          if (compress) detail += ` (${sizeChange(item.file.size, item.result.blob.size)})`;
        }
        if (item.error) detail = item.error;
        const actions = el('div', { className: 'row-actions' });
        if (item.result) actions.append(downloadLink(item.result.url, item.result.name));
        actions.append(
          button('Remove', () => {
            release(item);
            items = items.filter((other) => other !== item);
            render();
          }),
        );
        return el(
          'li',
          { className: 'file-row' },
          el(
            'div',
            { className: 'min-w-0' },
            el('p', { className: 'file-name', textContent: item.result?.name ?? item.file.name }),
            el('p', { className: item.error ? 'file-error' : 'file-detail', textContent: detail }),
          ),
          actions,
        );
      }),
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
    items.push(...accepted.map((file) => ({ file })));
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
    items.forEach(release);
    items = [];
    status(root, '');
    render();
  });

  updateQuality();
  render();
}
