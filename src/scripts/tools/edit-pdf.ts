import { boxBetween, hasRedaction, isBigEnough, type Annotation, type Point } from '../lib/annotations.ts';
import { $, downloadLink, el, errorMessage, progress, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, formatBytes, isPdf, safeScale } from '../lib/files.ts';
import { paint, TEXT_FONT } from '../lib/paint.ts';
import { flattenWithMarks, overlayMarks, type Marks, type PdfView } from '../lib/pdf-export.ts';
import { openPdf, pdfErrorMessage } from '../lib/pdfjs.ts';
import { renderSelected, setOutputSize } from '../lib/queue.ts';

type Tool = 'move' | 'text' | 'draw' | 'highlight' | 'redact';
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;

export default function init(root: HTMLElement): void {
  let file: File | null = null;
  let task: Awaited<ReturnType<typeof openPdf>> | undefined;
  let pdf: PdfView | null = null;
  let marks: Marks = new Map();
  let tool: Tool = 'move';
  let pageNumber = 1;
  let pageSize = { width: 1, height: 1 }; // In PDF points, as shown on screen.
  let scale = 1; // Screen pixels per PDF point.
  let pixelRatio = 1;
  let draft: Annotation | null = null;
  let dragStart: Point | null = null;
  let renderId = 0;
  let renderTask: { cancel: () => void } | null = null;
  let textEntry: HTMLInputElement | null = null;
  let unsaved = false;
  let resultUrl = '';

  const download = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const selected = $(root, '[data-selected]');
  const editor = $(root, '[data-editor]');
  const viewport = $(root, '[data-viewport]');
  const stage = $(root, '[data-stage]');
  const base = $<HTMLCanvasElement>(root, '[data-base]');
  const overlay = $<HTMLCanvasElement>(root, '[data-overlay]');
  const color = $<HTMLInputElement>(root, '[data-color]');
  const fontSize = $<HTMLSelectElement>(root, '[data-font-size]');
  const thickness = $<HTMLInputElement>(root, '[data-thickness]');
  const prev = $<HTMLButtonElement>(root, '[data-prev]');
  const next = $<HTMLButtonElement>(root, '[data-next]');
  const undo = $<HTMLButtonElement>(root, '[data-undo]');
  const clearPage = $<HTMLButtonElement>(root, '[data-clear-page]');
  const toolButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tool-button]'));
  const result = $(root, '[data-result]');

  const pageMarks = () => {
    if (!marks.has(pageNumber)) marks.set(pageNumber, []);
    return marks.get(pageNumber)!;
  };

  function resetResult(): void {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = '';
    result.replaceChildren();
  }

  function updateControls(): void {
    const total = pdf?.numPages ?? 0;
    $(root, '[data-page-label]').textContent = total ? `Page ${pageNumber} of ${total}` : '';
    $(root, '[data-zoom-label]').textContent = `${Math.round((scale / (96 / 72)) * 100)}%`;
    prev.disabled = pageNumber <= 1;
    next.disabled = pageNumber >= total;
    const here = marks.get(pageNumber)?.length ?? 0;
    undo.disabled = clearPage.disabled = here === 0;
    const all = [...marks.values()].reduce((sum, list) => sum + list.length, 0);
    download.disabled = !pdf || all === 0;
    $(root, '[data-mark-count]').textContent = all ? `${all} change${all === 1 ? '' : 's'} in this document` : 'No changes yet';
    $(root, '[data-redaction-note]').hidden = !hasRedaction(marks.values());
  }

  /** Redraws the marks. The page picture underneath is left as it is. */
  function repaint(): void {
    const context = overlay.getContext('2d')!;
    context.clearRect(0, 0, overlay.width, overlay.height);
    const list = marks.get(pageNumber) ?? [];
    paint(context, draft ? [...list, draft] : list, scale * pixelRatio);
  }

  function changed(): void {
    unsaved = true;
    resetResult();
    status(root, '');
    repaint();
    updateControls();
  }

  function closeTextEntry(keep: boolean): void {
    const input = textEntry;
    if (!input) return;
    textEntry = null; // First, because removing the input fires "blur" again.
    const text = input.value.trim();
    if (keep && text) {
      pageMarks().push({
        type: 'text',
        x: Number(input.dataset.x),
        y: Number(input.dataset.y),
        text,
        size: Number(input.dataset.size),
        color: input.dataset.color!,
      });
      changed();
    }
    input.remove();
  }

  function openTextEntry(point: Point): void {
    closeTextEntry(true);
    const size = Number(fontSize.value);
    const input = el('input', { type: 'text', className: 'text-entry', placeholder: 'Type, then press Enter', ariaLabel: 'Text to add' });
    Object.assign(input.dataset, { x: String(point.x), y: String(point.y), size: String(size), color: color.value });
    Object.assign(input.style, {
      left: `${point.x * scale}px`,
      top: `${point.y * scale}px`,
      fontSize: `${size * scale}px`,
      fontFamily: TEXT_FONT,
      color: color.value,
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') closeTextEntry(true);
      else if (event.key === 'Escape') closeTextEntry(false);
    });
    input.addEventListener('blur', () => closeTextEntry(true));
    textEntry = input;
    stage.append(input);
    input.focus({ preventScroll: true });
  }

  async function renderPage(): Promise<void> {
    if (!pdf) return;
    const id = (renderId += 1);
    renderTask?.cancel();
    const page = await pdf.getPage(pageNumber);
    if (id !== renderId) return;
    const natural = page.getViewport({ scale: 1 });
    pageSize = { width: natural.width, height: natural.height };
    const cssWidth = pageSize.width * scale;
    const cssHeight = pageSize.height * scale;
    pixelRatio = safeScale(cssWidth, cssHeight, Math.min(2, window.devicePixelRatio || 1));
    const view = page.getViewport({ scale: scale * pixelRatio });
    // Drawn off screen first, so a half-drawn or outdated page is never shown.
    const buffer = el('canvas', { width: Math.round(view.width), height: Math.round(view.height) });
    const running = page.render({ canvas: buffer, viewport: view, background: '#fff' });
    renderTask = running;
    try {
      await running.promise;
    } catch (error) {
      if ((error as Error).name === 'RenderingCancelledException') return;
      throw error;
    }
    if (id !== renderId) return;
    stage.style.width = `${cssWidth}px`;
    stage.style.height = `${cssHeight}px`;
    base.width = overlay.width = buffer.width;
    base.height = overlay.height = buffer.height;
    base.getContext('2d')!.drawImage(buffer, 0, 0);
    stage.dataset.page = String(pageNumber);
    stage.dataset.scale = String(scale);
    repaint();
  }

  function show(): void {
    updateControls();
    renderPage().catch((error) => status(root, `This page could not be shown: ${errorMessage(error)}`, 'error'));
  }

  function goTo(number: number): void {
    if (!pdf || number < 1 || number > pdf.numPages) return;
    closeTextEntry(true);
    draft = null;
    pageNumber = number;
    viewport.scrollTo(0, 0);
    show();
  }

  function zoomTo(value: number): void {
    closeTextEntry(true);
    scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    show();
  }

  async function fitWidth(): Promise<void> {
    if (!pdf) return;
    const { width } = (await pdf.getPage(pageNumber)).getViewport({ scale: 1 });
    zoomTo(Math.min(1.6, (viewport.clientWidth - 24) / width));
  }

  function chooseTool(chosen: Tool): void {
    closeTextEntry(true);
    tool = chosen;
    toolButtons.forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.toolButton === tool)));
    overlay.dataset.mode = tool; // The stylesheet allows touch scrolling only in "move" mode.
  }

  const pointOn = (event: MouseEvent): Point => {
    const box = overlay.getBoundingClientRect();
    return {
      x: Math.min(pageSize.width, Math.max(0, (event.clientX - box.left) / scale)),
      y: Math.min(pageSize.height, Math.max(0, (event.clientY - box.top) / scale)),
    };
  };

  overlay.addEventListener('click', (event) => {
    if (tool === 'text' && !overlay.dataset.busy) openTextEntry(pointOn(event));
  });
  // Stops this click from taking focus away from the text box it is about to open.
  overlay.addEventListener('mousedown', (event) => event.preventDefault());

  overlay.addEventListener('pointerdown', (event) => {
    if (tool === 'move' || tool === 'text' || overlay.dataset.busy || event.button !== 0 || !event.isPrimary) return;
    overlay.setPointerCapture(event.pointerId);
    dragStart = pointOn(event);
    draft =
      tool === 'draw'
        ? { type: 'path', points: [dragStart], color: color.value, width: Number(thickness.value) }
        : { type: tool, x: dragStart.x, y: dragStart.y, width: 0, height: 0 };
    repaint();
  });
  overlay.addEventListener('pointermove', (event) => {
    if (!draft || !dragStart || !event.isPrimary) return;
    const point = pointOn(event);
    if (draft.type === 'path') {
      const last = draft.points.at(-1)!;
      if (Math.hypot(point.x - last.x, point.y - last.y) * scale >= 1) draft.points.push(point);
    } else if (draft.type !== 'text') {
      Object.assign(draft, boxBetween(dragStart, point, pageSize.width, pageSize.height));
    }
    repaint();
  });
  overlay.addEventListener('pointerup', () => {
    const finished = draft;
    draft = null;
    dragStart = null;
    if (!finished) return;
    if (finished.type === 'highlight' || finished.type === 'redact') {
      if (!isBigEnough(finished)) return repaint();
    }
    pageMarks().push(finished);
    changed();
  });
  overlay.addEventListener('pointercancel', () => {
    draft = null;
    dragStart = null;
    repaint();
  });

  toolButtons.forEach((item) => item.addEventListener('click', () => chooseTool(item.dataset.toolButton as Tool)));
  prev.addEventListener('click', () => goTo(pageNumber - 1));
  next.addEventListener('click', () => goTo(pageNumber + 1));
  $(root, '[data-zoom-in]').addEventListener('click', () => zoomTo(scale * 1.25));
  $(root, '[data-zoom-out]').addEventListener('click', () => zoomTo(scale / 1.25));
  $(root, '[data-zoom-fit]').addEventListener('click', () => void fitWidth());
  function removeLast(): void {
    if (!marks.get(pageNumber)?.length) return;
    marks.get(pageNumber)!.pop();
    changed();
  }
  undo.addEventListener('click', removeLast);
  clearPage.addEventListener('click', () => {
    closeTextEntry(false);
    marks.delete(pageNumber);
    changed();
  });
  root.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !textEntry && !event.shiftKey) {
      event.preventDefault();
      removeLast();
    }
  });
  window.addEventListener('beforeunload', (event) => {
    if (unsaved && [...marks.values()].some((list) => list.length)) event.preventDefault();
  });

  async function unload(): Promise<void> {
    closeTextEntry(false);
    renderId += 1;
    renderTask?.cancel();
    const old = task;
    task = undefined;
    pdf = null;
    file = null;
    marks = new Map();
    draft = null;
    unsaved = false;
    pageNumber = 1;
    resetResult();
    editor.hidden = true;
    renderSelected(selected, null);
    clear.hidden = true;
    updateControls();
    await old?.destroy();
  }

  setupDropzone(root, async ([chosen]) => {
    if (!chosen || !isPdf(chosen)) {
      status(root, 'Please choose a PDF file.', 'error');
      return;
    }
    if (unsaved && !window.confirm('Open a new file? Changes you have not downloaded will be lost.')) return;
    await unload();
    status(root, '');
    setBusy(root, true);
    progress(root, 0.4, 'Opening the PDF');
    let opened = false;
    try {
      const loading = await openPdf(chosen);
      task = loading;
      pdf = await loading.promise;
      file = chosen;
      opened = true;
    } catch (error) {
      status(root, pdfErrorMessage(error, 'Opening'), 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
    }
    if (!opened) return updateControls();
    renderSelected(selected, file);
    clear.hidden = false;
    editor.hidden = false;
    chooseTool('move');
    await fitWidth();
  });

  clear.addEventListener('click', () => {
    if (unsaved && !window.confirm('Close this file? Changes you have not downloaded will be lost.')) return;
    status(root, '');
    void unload();
  });

  download.addEventListener('click', async () => {
    closeTextEntry(true);
    if (!pdf || !file) return;
    const source = file;
    const redacting = hasRedaction(marks.values());
    resetResult();
    status(root, '');
    setBusy(root, true);
    overlay.dataset.busy = 'true';
    progress(root, 0.2, 'Saving the PDF');
    try {
      const bytes = redacting
        ? await flattenWithMarks(pdf, marks, (number) =>
            progress(root, (number - 1) / pdf!.numPages, `Flattening page ${number} of ${pdf!.numPages}`),
          )
        : await overlayMarks(await source.arrayBuffer(), pdf, marks);
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const name = `${baseName(source.name)}-${redacting ? 'redacted' : 'edited'}.pdf`;
      resultUrl = URL.createObjectURL(blob);
      const link = downloadLink(resultUrl, name, `Download again (${formatBytes(blob.size)})`);
      result.append(link);
      el('a', { href: resultUrl, download: name }).click();
      setOutputSize(root, blob.size);
      unsaved = false;
      status(
        root,
        redacting
          ? 'Saved. Every page was flattened to an image, so the text under your black boxes is not in the new file. Open it and check every page before you share it.'
          : 'Saved. Your download has started. Open the file to check it.',
        'success',
      );
    } catch (error) {
      status(root, `Could not save the PDF: ${errorMessage(error)}`, 'error');
    } finally {
      delete overlay.dataset.busy;
      progress(root, null);
      setBusy(root, false);
      updateControls();
    }
  });

  updateControls();
}
