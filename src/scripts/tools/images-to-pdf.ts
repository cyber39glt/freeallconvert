import { PDFDocument } from 'pdf-lib';
import { reencodeImage } from '../lib/canvas.ts';
import { $, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { formatBytes, imageTypeOf, layoutPage, type PageSize } from '../lib/files.ts';
import { createOrderedList } from '../lib/ordered-list.ts';

export default function init(root: HTMLElement): void {
  const create = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const pageSize = $<HTMLSelectElement>(root, '[data-page-size]');
  const margin = $<HTMLSelectElement>(root, '[data-margin]');
  const list = createOrderedList($(root, '[data-list]'), (files) => {
    create.disabled = files.length === 0;
    clear.hidden = files.length === 0;
  });

  setupDropzone(root, (files) => {
    const accepted = files.filter((file) => ['image/jpeg', 'image/png'].includes(imageTypeOf(file) ?? ''));
    list.set([...list.get(), ...accepted]);
    const skipped = files.length - accepted.length;
    status(root, skipped ? `Skipped ${skipped} file(s). Only JPG and PNG images work here.` : '', 'error');
  });
  clear.addEventListener('click', () => {
    list.set([]);
    status(root, '');
  });

  create.addEventListener('click', async () => {
    const files = list.get();
    status(root, '');
    setBusy(root, true);
    try {
      const pdf = await PDFDocument.create();
      for (const [index, file] of files.entries()) {
        progress(root, index / files.length, `Adding image ${index + 1} of ${files.length}`);
        await nextFrame();
        // Images are re-drawn first. This fixes sideways phone photos and keeps
        // hidden EXIF data, such as GPS location, out of the PDF.
        const type = imageTypeOf(file) === 'image/png' ? 'image/png' : 'image/jpeg';
        const { blob, width, height } = await reencodeImage(file, type, 0.92).catch((error) => {
          throw new Error(`"${file.name}": ${errorMessage(error)}`);
        });
        const bytes = await blob.arrayBuffer();
        const image = type === 'image/png' ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        const layout = layoutPage(width, height, pageSize.value as PageSize, Number(margin.value));
        const page = pdf.addPage([layout.pageWidth, layout.pageHeight]);
        page.drawImage(image, { x: layout.x, y: layout.y, width: layout.width, height: layout.height });
      }
      progress(root, 0.99, 'Saving the PDF');
      await nextFrame();
      const blob = new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      saveBlob(blob, 'images.pdf');
      status(root, `Created a ${files.length}-page PDF (${formatBytes(blob.size)}). Your download has started.`, 'success');
    } catch (error) {
      status(root, errorMessage(error), 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
    }
  });

  list.set([]);
}
