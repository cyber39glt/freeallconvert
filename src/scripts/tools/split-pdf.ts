import type { PDFDocument } from 'pdf-lib';
import { $, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, formatBytes, isPdf } from '../lib/files.ts';
import { describePages, parsePageRanges } from '../lib/page-ranges.ts';
import { detachCrossPageReferences, extractPages, loadForEditing } from '../lib/pdf-pages.ts';
import { renderSelected, setOutputSize } from '../lib/queue.ts';
import { makeZip } from '../lib/zip.ts';

const MAX_SPLIT_PAGES = 300;

export default function init(root: HTMLElement): void {
  let file: File | null = null;
  let source: PDFDocument | null = null;
  let formKept = true;
  let loadId = 0;

  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const selected = $(root, '[data-selected]');
  const mode = $<HTMLSelectElement>(root, '[data-mode]');
  const ranges = $<HTMLInputElement>(root, '[data-ranges]');
  const rangeField = $(root, '[data-range-field]');
  const count = $(root, '[data-page-count]');
  const preview = $(root, '[data-range-preview]');

  function render(): void {
    renderSelected(selected, file);
    clear.hidden = !file;
    count.textContent = source ? `This PDF has ${source.getPageCount()} page(s).` : '';
    rangeField.hidden = mode.value !== 'ranges';
    convert.textContent = mode.value === 'ranges' ? 'Extract pages' : 'Split into single pages';

    // Check the typed range as the visitor types.
    let ready = source !== null;
    preview.textContent = '';
    ranges.removeAttribute('aria-invalid');
    if (source && mode.value === 'ranges') {
      const selection = parsePageRanges(ranges.value, source.getPageCount());
      if ('error' in selection) {
        ready = false;
        if (ranges.value.trim()) {
          preview.textContent = selection.error;
          ranges.setAttribute('aria-invalid', 'true');
        }
      } else {
        preview.textContent = `${selection.pages.length} page(s) will be saved in one PDF.`;
      }
    }
    convert.disabled = !ready;
  }

  setupDropzone(root, async ([chosen]) => {
    if (!chosen || !isPdf(chosen)) {
      status(root, 'Please choose a PDF file.', 'error');
      return;
    }
    const mine = (loadId += 1);
    file = chosen;
    source = null;
    status(root, '');
    render();
    try {
      const loaded = await loadForEditing(chosen);
      if (mine !== loadId) return;
      formKept = detachCrossPageReferences(loaded);
      source = loaded;
    } catch (error) {
      if (mine !== loadId) return;
      file = null;
      status(root, errorMessage(error), 'error');
    }
    render();
  });

  clear.addEventListener('click', () => {
    loadId += 1;
    file = null;
    source = null;
    ranges.value = '';
    status(root, '');
    render();
  });
  mode.addEventListener('change', () => {
    status(root, '');
    render();
  });
  ranges.addEventListener('input', () => {
    status(root, '');
    render();
  });

  convert.addEventListener('click', async () => {
    if (!file || !source) return;
    const name = baseName(file.name);
    const total = source.getPageCount();
    status(root, '');
    setBusy(root, true);
    progress(root, 0.05, 'Preparing pages');
    try {
      let blob: Blob;
      let message: string;
      if (mode.value === 'ranges') {
        const selection = parsePageRanges(ranges.value, total);
        if ('error' in selection) throw new Error(selection.error);
        await nextFrame();
        blob = new Blob([await extractPages(source, selection.pages)], { type: 'application/pdf' });
        saveBlob(blob, `${name}-pages-${describePages(selection.pages)}.pdf`);
        message = `Saved ${selection.pages.length} page(s) as one PDF`;
      } else {
        if (total > MAX_SPLIT_PAGES) {
          throw new Error(`Splitting every page works up to ${MAX_SPLIT_PAGES} pages. Extract a smaller range first.`);
        }
        const digits = Math.max(3, String(total).length);
        const files: { name: string; blob: Blob }[] = [];
        for (let page = 1; page <= total; page += 1) {
          progress(root, (page - 1) / total, `Saving page ${page} of ${total}`);
          await nextFrame();
          files.push({
            name: `${name}-page-${String(page).padStart(digits, '0')}.pdf`,
            blob: new Blob([await extractPages(source, [page])], { type: 'application/pdf' }),
          });
        }
        blob = await makeZip(files, (fraction) => progress(root, fraction, 'Building ZIP'));
        saveBlob(blob, `${name}-split.zip`);
        message = `Split into ${total} PDF(s) inside a ZIP`;
      }
      setOutputSize(root, blob.size);
      const note = formKept ? '' : ' Fillable form fields could not be kept.';
      status(root, `${message} (${formatBytes(blob.size)}). Your download has started.${note}`, 'success');
    } catch (error) {
      status(root, errorMessage(error), 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
    }
  });

  render();
}
