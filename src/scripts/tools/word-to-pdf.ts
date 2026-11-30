import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import mammoth from 'mammoth';
import { $, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, extensionOf, formatBytes } from '../lib/files.ts';
import { renderSelected, setOutputSize } from '../lib/queue.ts';
import { createFrame, paginate, PAPER_SIZES, sanitize, type Paper } from '../lib/word-pages.ts';

const MAX_FILE = 50 * 1024 * 1024;
const MAX_PAGES = 200;
const SCALE = 2; // Twice screen resolution, so text stays sharp.

export default function init(root: HTMLElement): void {
  let file: File | null = null;
  let pages: HTMLElement[] = [];

  const download = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const paperSelect = $<HTMLSelectElement>(root, '[data-paper]');
  const selected = $(root, '[data-selected]');
  const previewSection = $(root, '[data-preview-section]');
  const viewport = $(root, '[data-preview]');
  const sizer = $(root, '[data-preview-sizer]');

  function render(): void {
    renderSelected(selected, file);
    download.disabled = pages.length === 0;
    clear.hidden = !file;
    previewSection.hidden = !file;
  }

  /** Shrinks the preview to fit narrow screens without changing the page layout. */
  function fitPreview(): void {
    const frame = sizer.querySelector('iframe');
    const body = frame?.contentDocument?.body;
    if (!frame || !body || !viewport.clientWidth) return;
    const height = Math.ceil(body.getBoundingClientRect().height);
    const scale = Math.min(1, viewport.clientWidth / frame.offsetWidth);
    frame.style.height = `${height}px`;
    frame.style.transform = `scale(${scale})`;
    sizer.style.width = `${frame.offsetWidth * scale}px`;
    sizer.style.height = `${height * scale}px`;
  }
  new ResizeObserver(fitPreview).observe(viewport);

  function reset(): void {
    pages = [];
    sizer.replaceChildren();
    sizer.removeAttribute('style');
  }

  async function buildPreview(): Promise<void> {
    if (!file) return;
    const paper = paperSelect.value as Paper;
    reset();
    status(root, '');
    render();
    setBusy(root, true);
    progress(root, 0.2, 'Reading the Word file');
    try {
      await nextFrame();
      const { value } = await mammoth.convertToHtml(
        { arrayBuffer: await file.arrayBuffer() },
        { styleMap: ["br[type='page'] => hr.page-break"] },
      ).catch(() => {
        throw new Error('This file could not be read. Make sure it is a real .docx file that is not password protected.');
      });
      const content = sanitize(value);
      if (!content.textContent?.trim() && !content.querySelector('img')) {
        throw new Error('No readable content was found in this document.');
      }
      progress(root, 0.6, 'Laying out pages');
      await nextFrame();
      const frame = await createFrame(sizer, paper);
      pages = await paginate(frame, content, paper);
      render();
      fitPreview();
      status(root, `Preview ready: about ${pages.length} page(s). Check it, then download the PDF.`, 'success');
    } catch (error) {
      reset();
      previewSection.hidden = true;
      status(root, errorMessage(error), 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
      download.disabled = pages.length === 0;
    }
  }

  setupDropzone(root, ([next]) => {
    if (!next) return;
    const extension = extensionOf(next.name);
    if (extension !== 'docx') {
      status(root, extension === 'doc'
        ? 'Old .doc files are not supported. Open it in your word processor, save it as .docx, and try again.'
        : 'Please choose a .docx Word file.', 'error');
      return;
    }
    if (next.size > MAX_FILE) {
      status(root, 'This file is over 50 MB, which is too large to convert here.', 'error');
      return;
    }
    file = next;
    void buildPreview();
  });

  paperSelect.addEventListener('change', () => void buildPreview());
  clear.addEventListener('click', () => {
    file = null;
    reset();
    status(root, '');
    render();
  });

  download.addEventListener('click', async () => {
    if (!file || !pages.length) return;
    const source = file;
    const paper = PAPER_SIZES[paperSelect.value as Paper];
    const [pointWidth, pointHeight] = paper.points;
    status(root, '');
    setBusy(root, true);
    // html2canvas measures text baselines with a test image on this page. The
    // site's "img { display: block }" style would push all drawn text downwards.
    const baselineFix = document.createElement('style');
    baselineFix.textContent = 'body > div > img { display: inline !important; }';
    document.head.append(baselineFix);
    try {
      const pdf = new jsPDF({ unit: 'pt', format: [pointWidth, pointHeight], compress: true });
      let count = 0;
      for (const [index, page] of pages.entries()) {
        progress(root, index / pages.length, `Creating page ${index + 1} of ${pages.length}`);
        await nextFrame();
        const canvas = await html2canvas(page, { scale: SCALE, backgroundColor: '#ffffff', logging: false });
        // An oversized block makes a tall page, which is cut into page-sized slices.
        const sliceHeight = paper.height * SCALE;
        const slices = Math.max(1, Math.ceil((canvas.height - 2) / sliceHeight));
        for (let slice = 0; slice < slices; slice += 1) {
          count += 1;
          if (count > MAX_PAGES) throw new Error(`This document is longer than ${MAX_PAGES} pages. Split it into smaller files.`);
          const sheet = document.createElement('canvas');
          sheet.width = paper.width * SCALE;
          sheet.height = sliceHeight;
          const context = sheet.getContext('2d')!;
          context.fillStyle = '#fff';
          context.fillRect(0, 0, sheet.width, sheet.height);
          context.drawImage(canvas, 0, -slice * sliceHeight);
          if (count > 1) pdf.addPage([pointWidth, pointHeight]);
          pdf.addImage(sheet.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pointWidth, pointHeight);
          sheet.width = sheet.height = 0;
        }
        canvas.width = canvas.height = 0;
      }
      const blob = pdf.output('blob');
      saveBlob(blob, `${baseName(source.name)}.pdf`);
      setOutputSize(root, blob.size);
      status(root, `Created a ${count}-page PDF (${formatBytes(blob.size)}). Your download has started.`, 'success');
    } catch (error) {
      status(root, `Could not create the PDF: ${errorMessage(error)}`, 'error');
    } finally {
      baselineFix.remove();
      progress(root, null);
      setBusy(root, false);
    }
  });

  render();
}
