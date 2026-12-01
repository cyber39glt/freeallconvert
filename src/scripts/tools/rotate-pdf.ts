import { degrees, type PDFDocument } from 'pdf-lib';
import { $, el, errorMessage, progress, saveBlob, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, formatBytes, isPdf } from '../lib/files.ts';
import { addRotation } from '../lib/page-ranges.ts';
import { loadForEditing } from '../lib/pdf-pages.ts';
import { openPdf } from '../lib/pdfjs.ts';
import { icon, renderSelected, setOutputSize } from '../lib/queue.ts';

const THUMB = 150; // The longest side of a page preview, in pixels.

export default function init(root: HTMLElement): void {
  let file: File | null = null;
  let turns: number[] = []; // Extra rotation chosen for each page.
  let task: Awaited<ReturnType<typeof openPdf>> | undefined;
  let observer: IntersectionObserver | undefined;
  let loadId = 0;

  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const selected = $(root, '[data-selected]');
  const panel = $(root, '[data-panel]');
  const grid = $(root, '[data-grid]');
  const summary = $(root, '[data-summary]');

  function render(): void {
    renderSelected(selected, file);
    clear.hidden = !file;
    panel.hidden = !turns.length;
    const changed = turns.filter((turn) => turn !== 0).length;
    summary.textContent = turns.length ? `${changed} of ${turns.length} page(s) will be rotated.` : '';
    convert.disabled = changed === 0;
    grid.querySelectorAll<HTMLElement>('li').forEach((item, index) => {
      item.dataset.turn = String(turns[index]);
      item.querySelector<HTMLElement>('[data-sheet]')!.style.transform = `rotate(${turns[index]}deg)`;
      item.querySelector('[data-angle]')!.textContent = turns[index] ? `Turned ${turns[index]}°` : 'Unchanged';
    });
  }

  function rotate(indexes: number[], turn: number): void {
    for (const index of indexes) turns[index] = addRotation(turns[index]!, turn);
    status(root, '');
    render();
  }

  function pageCard(index: number): HTMLLIElement {
    const turnButton = (name: 'rotateLeft' | 'rotateRight' | 'rotateHalf', label: string, turn: number) => {
      const button = el('button', { type: 'button', className: 'btn-icon', title: label, ariaLabel: `${label}: page ${index + 1}` }, icon(name, 15));
      button.addEventListener('click', () => rotate([index], turn));
      return button;
    };
    return el(
      'li',
      { className: 'thumb' },
      el('div', { className: 'rotate-box' }, el('div', { className: 'rotate-sheet' })),
      el('p', { className: 'file-name', textContent: `Page ${index + 1}` }),
      el('p', { className: 'file-detail' }),
      el('div', { className: 'flex gap-1.5' }, turnButton('rotateLeft', 'Rotate left 90°', -90), turnButton('rotateRight', 'Rotate right 90°', 90), turnButton('rotateHalf', 'Rotate 180°', 180)),
    );
  }

  async function reset(): Promise<void> {
    loadId += 1;
    observer?.disconnect();
    file = null;
    turns = [];
    grid.replaceChildren();
    const old = task;
    task = undefined;
    await old?.destroy();
  }

  setupDropzone(root, async ([chosen]) => {
    if (!chosen || !isPdf(chosen)) {
      status(root, 'Please choose a PDF file.', 'error');
      return;
    }
    await reset();
    const mine = loadId;
    status(root, '');
    render();
    try {
      await loadForEditing(chosen); // Fails early for files that cannot be saved.
      const loading = await openPdf(chosen);
      const pdf = await loading.promise;
      if (mine !== loadId) return void loading.destroy();
      task = loading;
      file = chosen;
      turns = new Array<number>(pdf.numPages).fill(0);

      // Previews are only drawn for pages that scroll into view.
      let queue = Promise.resolve();
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer!.unobserve(entry.target);
            const item = entry.target as HTMLElement;
            queue = queue.then(async () => {
              if (mine !== loadId) return;
              try {
                const page = await pdf.getPage(Number(item.dataset.page));
                const natural = page.getViewport({ scale: 1 });
                const view = page.getViewport({ scale: THUMB / Math.max(natural.width, natural.height) });
                const canvas = el('canvas', { width: Math.round(view.width), height: Math.round(view.height) });
                await page.render({ canvas, viewport: view, background: '#fff' }).promise;
                item.querySelector('.rotate-sheet')!.replaceChildren(canvas);
              } catch {
                // A missing preview does not stop the page from being rotated.
              }
            });
          }
        },
        { root: grid.parentElement, rootMargin: '200px' },
      );
      grid.replaceChildren(
        ...turns.map((_, index) => {
          const card = pageCard(index);
          card.dataset.page = String(index + 1);
          card.querySelector<HTMLElement>('.rotate-sheet')!.dataset.sheet = '';
          card.querySelector<HTMLElement>('.file-detail')!.dataset.angle = '';
          return card;
        }),
      );
      render();
      grid.querySelectorAll('li').forEach((item) => observer!.observe(item));
    } catch (error) {
      if (mine !== loadId) return;
      status(root, errorMessage(error), 'error');
      render();
    }
  });

  root.querySelectorAll<HTMLButtonElement>('[data-turn-all]').forEach((button) =>
    button.addEventListener('click', () => rotate(turns.map((_, index) => index), Number(button.dataset.turnAll))),
  );
  $(root, '[data-reset]').addEventListener('click', () => {
    turns = turns.map(() => 0);
    status(root, '');
    render();
  });
  clear.addEventListener('click', () => {
    void reset();
    status(root, '');
    render();
  });

  convert.addEventListener('click', async () => {
    if (!file) return;
    const source = file;
    status(root, '');
    setBusy(root, true);
    progress(root, 0.3, 'Saving the PDF');
    try {
      const document: PDFDocument = await loadForEditing(source);
      document.getPages().forEach((page, index) => {
        if (turns[index]) page.setRotation(degrees(addRotation(page.getRotation().angle, turns[index]!)));
      });
      const blob = new Blob([(await document.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      saveBlob(blob, `${baseName(source.name)}-rotated.pdf`);
      setOutputSize(root, blob.size);
      status(root, `Saved the rotated PDF (${formatBytes(blob.size)}). Your download has started.`, 'success');
    } catch (error) {
      status(root, errorMessage(error), 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
    }
  });

  render();
}
