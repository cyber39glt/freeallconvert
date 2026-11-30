import { canvasToBlob } from '../lib/canvas.ts';
import { $, downloadLink, el, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, formatBytes, isPdf, safeScale } from '../lib/files.ts';
import { openPdf, pdfErrorMessage } from '../lib/pdfjs.ts';
import { makeZip } from '../lib/zip.ts';

export default function init(root: HTMLElement): void {
  let file: File | null = null;
  let pages: { name: string; blob: Blob; url: string }[] = [];

  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const zip = $<HTMLButtonElement>(root, '[data-zip]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const resolution = $<HTMLSelectElement>(root, '[data-resolution]');
  const quality = $<HTMLInputElement>(root, '[data-quality]');
  const qualityValue = $(root, '[data-quality-value]');
  const selected = $(root, '[data-selected]');
  const grid = $(root, '[data-grid]');

  function resetResults(): void {
    pages.forEach((page) => URL.revokeObjectURL(page.url));
    pages = [];
    grid.replaceChildren();
    zip.hidden = true;
  }

  function render(): void {
    selected.textContent = file ? `${file.name} (${formatBytes(file.size)})` : '';
    selected.hidden = !file;
    convert.disabled = !file;
    clear.hidden = !file;
  }

  setupDropzone(root, ([next]) => {
    if (!next || !isPdf(next)) {
      status(root, 'Please choose a PDF file.', 'error');
      return;
    }
    resetResults();
    file = next;
    status(root, '');
    render();
  });

  clear.addEventListener('click', () => {
    resetResults();
    file = null;
    status(root, '');
    render();
  });
  quality.addEventListener('input', () => {
    qualityValue.textContent = `${quality.value}%`;
    resetResults();
  });
  resolution.addEventListener('change', resetResults);

  convert.addEventListener('click', async () => {
    if (!file) return;
    const source = file;
    resetResults();
    status(root, '');
    setBusy(root, true);
    progress(root, 0, 'Opening the PDF');
    let task: Awaited<ReturnType<typeof openPdf>> | undefined;
    try {
      task = await openPdf(source);
      const pdf = await task.promise;
      const digits = Math.max(3, String(pdf.numPages).length);
      let reduced = 0;

      for (let number = 1; number <= pdf.numPages; number += 1) {
        progress(root, (number - 1) / pdf.numPages, `Rendering page ${number} of ${pdf.numPages}`);
        await nextFrame();
        const page = await pdf.getPage(number);
        const natural = page.getViewport({ scale: 1 });
        const wanted = Number(resolution.value);
        const scale = safeScale(natural.width, natural.height, wanted);
        if (scale < wanted) reduced += 1;
        const viewport = page.getViewport({ scale });
        const canvas = el('canvas', { width: Math.floor(viewport.width), height: Math.floor(viewport.height) });
        await page.render({ canvas, viewport, background: '#fff' }).promise;
        const blob = await canvasToBlob(canvas, 'image/jpeg', Number(quality.value) / 100);
        canvas.width = canvas.height = 0;
        page.cleanup();

        const name = `${baseName(source.name)}-page-${String(number).padStart(digits, '0')}.jpg`;
        const url = URL.createObjectURL(blob);
        pages.push({ name, blob, url });
        grid.append(
          el(
            'li',
            { className: 'thumb' },
            el('img', { src: url, alt: `Page ${number}`, loading: 'lazy' }),
            el('p', { className: 'file-detail', textContent: `Page ${number} · ${formatBytes(blob.size)}` }),
            downloadLink(url, name, 'Download JPG'),
          ),
        );
      }
      zip.hidden = pages.length < 2;
      const note = reduced ? ` ${reduced} very large page(s) were rendered at a lower resolution.` : '';
      status(root, `Rendered ${pages.length} page(s).${note}`, 'success');
    } catch (error) {
      status(root, pdfErrorMessage(error, 'Rendering'), 'error');
    } finally {
      await task?.destroy();
      progress(root, null);
      setBusy(root, false);
    }
  });

  zip.addEventListener('click', async () => {
    if (!file) return;
    setBusy(root, true);
    try {
      const blob = await makeZip(pages, (fraction) => progress(root, fraction, 'Building ZIP'));
      saveBlob(blob, `${baseName(file.name)}-pages.zip`);
    } catch (error) {
      status(root, `Could not build the ZIP: ${errorMessage(error)}`, 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
    }
  });

  render();
}
