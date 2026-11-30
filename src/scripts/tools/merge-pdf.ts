import { PDFDocument } from 'pdf-lib';
import { $, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { formatBytes, isPdf } from '../lib/files.ts';
import { createOrderedList } from '../lib/ordered-list.ts';

async function loadPdf(file: File): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(await file.arrayBuffer());
  } catch (error) {
    if (/encrypted/i.test(errorMessage(error))) {
      throw new Error(`"${file.name}" is password protected or encrypted. Remove the protection first.`);
    }
    throw new Error(`"${file.name}" could not be read. It may be damaged.`);
  }
}

export default function init(root: HTMLElement): void {
  const merge = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const list = createOrderedList($(root, '[data-list]'), (files) => {
    merge.disabled = files.length < 2;
    clear.hidden = files.length === 0;
  });

  setupDropzone(root, (files) => {
    const accepted = files.filter(isPdf);
    list.set([...list.get(), ...accepted]);
    const skipped = files.length - accepted.length;
    status(root, skipped ? `Skipped ${skipped} file(s) that are not PDFs.` : '', 'error');
  });
  clear.addEventListener('click', () => {
    list.set([]);
    status(root, '');
  });

  merge.addEventListener('click', async () => {
    const files = list.get();
    status(root, '');
    setBusy(root, true);
    try {
      const output = await PDFDocument.create();
      for (const [index, file] of files.entries()) {
        progress(root, index / files.length, `Adding file ${index + 1} of ${files.length}`);
        await nextFrame();
        const source = await loadPdf(file);
        const pages = await output.copyPages(source, source.getPageIndices());
        pages.forEach((page) => output.addPage(page));
      }
      progress(root, 0.99, 'Saving the merged PDF');
      await nextFrame();
      const blob = new Blob([(await output.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      saveBlob(blob, 'merged.pdf');
      status(root, `Merged ${files.length} files into ${output.getPageCount()} pages (${formatBytes(blob.size)}). Your download has started.`, 'success');
    } catch (error) {
      status(root, errorMessage(error), 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
    }
  });

  list.set([]);
}
