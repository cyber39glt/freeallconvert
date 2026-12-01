// Saves an edited PDF. There are two ways, and the difference matters:
//
// 1. No redaction: marks are drawn on top of the original pages with pdf-lib.
//    Everything already in the file, such as selectable text, stays in it.
// 2. Any redaction: drawing a black box on top would leave the hidden text in the
//    file for anyone to copy. So a new PDF is made, and EVERY page in it is a flat
//    picture with the boxes painted in. Nothing is copied from the original file.
//    All pages are flattened because PDF pages can share text and images, so
//    copying an unmarked page could carry hidden content along with it.
import {
  BlendMode, degrees, lineTo, moveTo, PDFDocument, popGraphicsState, pushGraphicsState, rgb,
  setLineCap, setLineJoin, setLineWidth, setStrokingColor, stroke, StandardFonts, LineCapStyle,
  LineJoinStyle, type PDFFont, type PDFPage,
} from 'pdf-lib';
import { BASELINE, HIGHLIGHT, hexToRgb, type Annotation, type Point } from './annotations.ts';
import { canvasToBlob } from './canvas.ts';
import { el, errorMessage, nextFrame } from './dom.ts';
import { safeScale } from './files.ts';
import { paint, TEXT_FONT } from './paint.ts';
import type { openPdf } from './pdfjs.ts';

export type PdfView = Awaited<Awaited<ReturnType<typeof openPdf>>['promise']>;
export type Marks = Map<number, Annotation[]>; // Keyed by page number, from 1.

export const MAX_FLATTEN_PAGES = 100;
const FLATTEN_DPI = 200;
type Viewport = ReturnType<Awaited<ReturnType<PdfView['getPage']>>['getViewport']>;
type Bytes = Uint8Array<ArrayBuffer>;

/** A picture of some text, for characters the built-in PDF font cannot write. */
async function textPicture(text: string, size: number, color: string) {
  const scale = 4;
  const canvas = el('canvas');
  const measure = canvas.getContext('2d')!;
  measure.font = `${size}px ${TEXT_FONT}`;
  const width = Math.ceil(measure.measureText(text).width) + 4;
  const height = Math.ceil(size * 1.4);
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext('2d')!;
  context.scale(scale, scale);
  context.font = `${size}px ${TEXT_FONT}`;
  context.fillStyle = color;
  context.fillText(text, 0, size * BASELINE);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The added text could not be saved.');
  return { bytes: await blob.arrayBuffer(), width, height };
}

async function drawMark(document: PDFDocument, page: PDFPage, view: Viewport, font: PDFFont, mark: Annotation) {
  // pdf.js converts screen positions to PDF positions, covering rotated and cropped pages.
  const at = ({ x, y }: Point) => {
    const [px, py] = view.convertToPdfPoint(x, y);
    return { x: px!, y: py! };
  };
  const turn = degrees(view.rotation);

  if (mark.type === 'highlight' || mark.type === 'redact') {
    const a = at({ x: mark.x, y: mark.y });
    const b = at({ x: mark.x + mark.width, y: mark.y + mark.height });
    page.drawRectangle({
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(a.x - b.x),
      height: Math.abs(a.y - b.y),
      color: rgb(...hexToRgb(HIGHLIGHT.color)),
      opacity: HIGHLIGHT.opacity,
      blendMode: BlendMode.Multiply,
    });
  } else if (mark.type === 'path') {
    const points = (mark.points.length > 1 ? mark.points : [mark.points[0]!, mark.points[0]!]).map(at);
    page.pushOperators(
      pushGraphicsState(),
      setStrokingColor(rgb(...hexToRgb(mark.color))),
      setLineWidth(mark.width),
      setLineCap(LineCapStyle.Round),
      setLineJoin(LineJoinStyle.Round),
      moveTo(points[0]!.x, points[0]!.y),
      ...points.slice(1).map((point) => lineTo(point.x, point.y)),
      stroke(),
      popGraphicsState(),
    );
  } else {
    let writable = true;
    try {
      font.encodeText(mark.text);
    } catch {
      writable = false; // For example ₦, or letters with marks such as ẹ and ọ.
    }
    if (writable) {
      const origin = at({ x: mark.x, y: mark.y + mark.size * BASELINE });
      page.drawText(mark.text, { ...origin, size: mark.size, font, color: rgb(...hexToRgb(mark.color)), rotate: turn });
    } else {
      const picture = await textPicture(mark.text, mark.size, mark.color);
      const image = await document.embedPng(picture.bytes);
      const origin = at({ x: mark.x, y: mark.y + picture.height });
      page.drawImage(image, { ...origin, width: picture.width, height: picture.height, rotate: turn });
    }
  }
}

/** Adds marks on top of the original pages. Not for redaction. */
export async function overlayMarks(original: ArrayBuffer, view: PdfView, marks: Marks): Promise<Bytes> {
  if ([...marks.values()].some((list) => list.some((mark) => mark.type === 'redact'))) {
    // A safety net: a box drawn on top would not remove anything.
    throw new Error('Redacted files must be flattened.');
  }
  let document: PDFDocument;
  try {
    document = await PDFDocument.load(original);
  } catch (error) {
    throw new Error(
      /encrypted/i.test(errorMessage(error))
        ? 'This PDF is encrypted or has editing restrictions, so it cannot be saved with changes here.'
        : 'This PDF has a structure that cannot be edited here.',
    );
  }
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const [number, list] of marks) {
    if (!list.length) continue;
    const viewport = (await view.getPage(number)).getViewport({ scale: 1 });
    const page = document.getPage(number - 1);
    for (const mark of list) await drawMark(document, page, viewport, font, mark);
  }
  return (await document.save()) as Bytes;
}

/** Builds a new PDF of flat page pictures, with every mark painted into them. */
export async function flattenWithMarks(view: PdfView, marks: Marks, onPage: (page: number) => void): Promise<Bytes> {
  if (view.numPages > MAX_FLATTEN_PAGES) {
    throw new Error(`Redaction works on PDFs of up to ${MAX_FLATTEN_PAGES} pages. Split this file first, then redact each part.`);
  }
  const output = await PDFDocument.create();
  for (let number = 1; number <= view.numPages; number += 1) {
    onPage(number);
    await nextFrame();
    const page = await view.getPage(number);
    const natural = page.getViewport({ scale: 1 });
    const scale = safeScale(natural.width, natural.height, FLATTEN_DPI / 72);
    const viewport = page.getViewport({ scale });
    const canvas = el('canvas', { width: Math.round(viewport.width), height: Math.round(viewport.height) });
    await page.render({ canvas, viewport, background: '#fff' }).promise;
    paint(canvas.getContext('2d')!, marks.get(number) ?? [], scale);
    const jpg = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    canvas.width = canvas.height = 0;
    page.cleanup();
    const image = await output.embedJpg(await jpg.arrayBuffer());
    output.addPage([natural.width, natural.height]).drawImage(image, { x: 0, y: 0, width: natural.width, height: natural.height });
  }
  return (await output.save()) as Bytes;
}
