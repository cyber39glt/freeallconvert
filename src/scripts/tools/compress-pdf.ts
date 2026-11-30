// Shrinks a PDF to a size limit. It first tries a lossless re-save. If that is not
// enough, each page is turned into a JPG at a lower resolution and quality.
import { PDFDocument } from 'pdf-lib';
import { canvasToBlob } from '../lib/canvas.ts';
import { $, downloadLink, el, errorMessage, nextFrame, progress, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, formatBytes, isPdf, safeScale } from '../lib/files.ts';
import { openPdf, pdfErrorMessage } from '../lib/pdfjs.ts';
import { renderSelected, setOutputSize } from '../lib/queue.ts';
import { firstFitting, PDF_LADDER, targetBytes } from '../lib/targets.ts';

const MAX_PAGES = 60;
type Bytes = Uint8Array<ArrayBuffer>;
type PdfDocument = Awaited<Awaited<ReturnType<typeof openPdf>>['promise']>;

/** Re-saves the PDF compactly. Text stays selectable. Returns null if it cannot. */
async function resave(file: File): Promise<Bytes | null> {
  try {
    const source = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    return (await source.save({ useObjectStreams: true })) as Bytes;
  } catch {
    return null; // pdf.js gives a clearer message for damaged or protected files.
  }
}

/** Builds a PDF of page images. Returns null as soon as it cannot fit maxBytes. */
async function rasterize(
  pdf: PdfDocument,
  setting: (typeof PDF_LADDER)[number],
  maxBytes: number,
  onPage: (page: number) => void,
): Promise<Bytes | null> {
  const output = await PDFDocument.create();
  let imageBytes = 0;
  for (let number = 1; number <= pdf.numPages; number += 1) {
    onPage(number);
    await nextFrame();
    const page = await pdf.getPage(number);
    const natural = page.getViewport({ scale: 1 }); // The page size in points.
    const viewport = page.getViewport({ scale: safeScale(natural.width, natural.height, setting.dpi / 72) });
    const canvas = el('canvas', { width: Math.max(1, Math.round(viewport.width)), height: Math.max(1, Math.round(viewport.height)) });
    await page.render({ canvas, viewport, background: '#fff' }).promise;
    const jpg = await canvasToBlob(canvas, 'image/jpeg', setting.quality);
    canvas.width = canvas.height = 0;
    page.cleanup();
    imageBytes += jpg.size;
    if (imageBytes > maxBytes) return null;
    const image = await output.embedJpg(await jpg.arrayBuffer());
    output.addPage([natural.width, natural.height]).drawImage(image, { x: 0, y: 0, width: natural.width, height: natural.height });
  }
  const bytes = (await output.save({ useObjectStreams: true })) as Bytes;
  return bytes.length <= maxBytes ? bytes : null;
}

export default function init(root: HTMLElement): void {
  const kb = Number(root.dataset.targetKb);
  const limit = targetBytes(kb);
  let file: File | null = null;
  let resultUrl = '';

  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const selected = $(root, '[data-selected]');
  const result = $(root, '[data-result]');

  function resetResult(): void {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = '';
    result.replaceChildren();
  }

  function render(): void {
    renderSelected(selected, file);
    convert.disabled = !file;
    clear.hidden = !file;
  }

  function offer(bytes: Bytes, name: string, label: string): void {
    resetResult();
    resultUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const link = downloadLink(resultUrl, name, `${label} (${formatBytes(bytes.length)})`);
    link.className = 'btn-primary';
    result.append(link);
    setOutputSize(root, bytes.length);
  }

  setupDropzone(root, ([next]) => {
    if (!next || !isPdf(next)) {
      status(root, 'Please choose a PDF file.', 'error');
      return;
    }
    resetResult();
    file = next;
    status(root, '');
    render();
  });
  clear.addEventListener('click', () => {
    resetResult();
    file = null;
    status(root, '');
    render();
  });

  convert.addEventListener('click', async () => {
    if (!file) return;
    const source = file;
    const name = `${baseName(source.name)}-under-${kb}kb.pdf`;
    resetResult();
    status(root, '');
    setBusy(root, true);
    progress(root, 0.02, 'Opening the PDF');
    let task: Awaited<ReturnType<typeof openPdf>> | undefined;
    try {
      task = await openPdf(source);
      const pdf = await task.promise;

      if (source.size <= limit) {
        status(root, `This PDF is already under ${kb}KB (${source.size.toLocaleString('en-US')} bytes), so you can use it as it is.`, 'success');
        return;
      }

      progress(root, 0.08, 'Trying a lossless re-save');
      const compact = await resave(source);
      if (compact && compact.length <= limit) {
        offer(compact, name, 'Download PDF');
        status(root, `Done. The file is now under ${kb}KB without lowering quality, and its pages were not turned into images.`, 'success');
        return;
      }

      if (pdf.numPages > MAX_PAGES) {
        throw new Error(`This PDF has ${pdf.numPages} pages. The limit for this tool is ${MAX_PAGES}; split the file first.`);
      }

      let attempts = 0;
      const note = (page: number) =>
        progress(root, Math.min(0.95, 0.1 + attempts * 0.17), `Attempt ${attempts + 1}: page ${page} of ${pdf.numPages}`);
      const made = new Map<number, Bytes>();
      const best = await firstFitting(PDF_LADDER.length, async (index) => {
        const bytes = await rasterize(pdf, PDF_LADDER[index]!, limit, note);
        attempts += 1;
        if (bytes) made.set(index, bytes);
        return bytes !== null;
      });

      if (best >= 0) {
        offer(made.get(best)!, name, 'Download PDF');
        const setting = PDF_LADDER[best]!;
        const warning = setting.dpi < 80 ? ' The resolution is low, so check that small text can still be read.' : ' Check that it is easy to read.';
        status(root, `Done. Under ${kb}KB at ${setting.dpi} DPI. Pages are now images, so text cannot be selected.${warning}`, 'success');
        return;
      }

      // The target is out of reach. Say so, and offer the smallest version made.
      const smallest = await rasterize(pdf, PDF_LADDER.at(-1)!, Number.POSITIVE_INFINITY, note);
      const candidates = [smallest, compact].filter((bytes): bytes is Bytes => bytes !== null && bytes.length < source.size);
      candidates.sort((a, b) => a.length - b.length);
      const fallback = candidates[0];
      if (fallback) offer(fallback, `${baseName(source.name)}-compressed.pdf`, `Download smaller PDF, still over ${kb}KB`);
      status(
        root,
        fallback
          ? `Could not get this PDF under ${kb}KB. The smallest version is ${formatBytes(fallback.length)}. Try removing pages or splitting the file.`
          : `Could not make this PDF any smaller, so it is still over ${kb}KB. Try removing pages or splitting the file.`,
        'error',
      );
    } catch (error) {
      console.warn(errorMessage(error));
      status(root, pdfErrorMessage(error, 'Compression'), 'error');
    } finally {
      await task?.destroy();
      progress(root, null);
      setBusy(root, false);
    }
  });

  render();
}
