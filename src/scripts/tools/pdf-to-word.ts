import { Document, HeadingLevel, Packer, PageOrientation, Paragraph, TextRun } from 'docx';
import { $, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, formatBytes, isPdf } from '../lib/files.ts';
import { openPdf, pdfErrorMessage } from '../lib/pdfjs.ts';
import { renderSelected, setOutputSize } from '../lib/queue.ts';
import { bodySize, buildLines, buildParagraphs, headingLevel, type Paragraph as TextBlock, type TextPiece } from '../lib/pdf-text.ts';

const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const TWIPS_PER_POINT = 20;

/** One Word page per PDF page. Empty PDF pages stay as empty pages. */
function buildDocument(pages: TextBlock[][], width: number, height: number): Document {
  const body = bodySize(pages.flat());
  const children = pages.flatMap((blocks, pageIndex) => {
    const list: (TextBlock | null)[] = blocks.length ? blocks : [null];
    return list.map((block, index) => {
      const pageBreakBefore = pageIndex > 0 && index === 0;
      if (!block) return new Paragraph({ pageBreakBefore });
      const level = headingLevel(block, body);
      return new Paragraph({
        pageBreakBefore,
        heading: level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : undefined,
        bidirectional: block.rtl,
        spacing: { after: 120 },
        children: block.text.split('\t').map(
          (text, part) =>
            new TextRun({
              // Tabs are written as real Word tabs.
              children: part ? ['\t', text] : [text],
              size: Math.round(Math.min(48, Math.max(6, block.size)) * 2), // Half-points.
              rightToLeft: block.rtl,
            }),
        ),
      });
    });
  });

  // Match the paper size of the first PDF page, within the limits Word accepts.
  const clamp = (points: number) => Math.round(Math.min(1584, Math.max(144, points)) * TWIPS_PER_POINT);
  return new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: clamp(Math.min(width, height)),
            height: clamp(Math.max(width, height)),
            orientation: width > height ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
          },
          margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 },
        },
      },
      children,
    }],
  });
}

export default function init(root: HTMLElement): void {
  let file: File | null = null;
  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const selected = $(root, '[data-selected]');

  function render(): void {
    renderSelected(selected, file);
    convert.disabled = !file;
    clear.hidden = !file;
  }

  setupDropzone(root, ([next]) => {
    if (!next || !isPdf(next)) {
      status(root, 'Please choose a PDF file.', 'error');
      return;
    }
    file = next;
    status(root, '');
    render();
  });
  clear.addEventListener('click', () => {
    file = null;
    status(root, '');
    render();
  });

  convert.addEventListener('click', async () => {
    if (!file) return;
    const source = file;
    status(root, '');
    setBusy(root, true);
    progress(root, 0, 'Opening the PDF');
    let task: Awaited<ReturnType<typeof openPdf>> | undefined;
    try {
      task = await openPdf(source);
      const pdf = await task.promise;
      const pages: TextBlock[][] = [];
      let size = { width: 612, height: 792 };

      for (let number = 1; number <= pdf.numPages; number += 1) {
        progress(root, ((number - 1) / pdf.numPages) * 0.95, `Reading page ${number} of ${pdf.numPages}`);
        await nextFrame();
        const page = await pdf.getPage(number);
        if (number === 1) size = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        const pieces: TextPiece[] = content.items.flatMap((item) =>
          'str' in item
            ? [{
                text: item.str,
                x: item.transform[4],
                y: item.transform[5],
                width: item.width,
                size: Math.hypot(item.transform[2], item.transform[3]) || item.height || 11,
                rtl: item.dir === 'rtl',
              }]
            : [],
        );
        pages.push(buildParagraphs(buildLines(pieces)));
        page.cleanup();
      }

      const empty = pages.filter((blocks) => blocks.length === 0).length;
      if (empty === pages.length) {
        status(root, 'No selectable text was found. This PDF is probably scanned images, which need OCR (text recognition). This tool does not do OCR.', 'error');
        return;
      }
      progress(root, 0.97, 'Creating the Word file');
      await nextFrame();
      const packed = await Packer.toBlob(buildDocument(pages, size.width, size.height));
      const blob = new Blob([packed], { type: DOCX_TYPE });
      saveBlob(blob, `${baseName(source.name)}.docx`);
      setOutputSize(root, blob.size);
      const note = empty ? ` ${empty} page(s) had no selectable text and were left blank.` : '';
      status(root, `Created a Word file from ${pages.length} page(s) (${formatBytes(blob.size)}). Your download has started.${note}`, 'success');
    } catch (error) {
      console.warn(errorMessage(error));
      status(root, pdfErrorMessage(error, 'Conversion'), 'error');
    } finally {
      await task?.destroy();
      progress(root, null);
      setBusy(root, false);
    }
  });

  render();
}
