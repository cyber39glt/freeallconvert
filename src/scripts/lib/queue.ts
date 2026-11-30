// Builds the rows of the file queue. This is presentation only: it never reads or
// converts file contents.
import { ICONS, type IconName } from '../../data/icons.ts';
import { el } from './dom.ts';
import { extensionOf, formatBytes } from './files.ts';

export type PillState = 'ready' | 'working' | 'done' | 'failed';
const PILL_LABELS: Record<PillState, string> = { ready: 'Ready', working: 'Working', done: 'Done', failed: 'Failed' };

export function icon(name: IconName, size = 16): SVGSVGElement {
  const template = document.createElement('template');
  // The markup is a constant from icons.ts. No user text is ever placed in it.
  template.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  return template.content.firstElementChild as SVGSVGElement;
}

export function setPill(pill: HTMLElement, state: PillState): void {
  pill.dataset.state = state;
  pill.textContent = PILL_LABELS[state];
}

export function pill(state: PillState): HTMLSpanElement {
  const node = el('span', { className: 'pill' });
  node.dataset.pill = '';
  setPill(node, state);
  return node;
}

/** "1.5 KB", or "1.5 KB → 1.2 KB" once there is a result. */
export function sizeText(before: number, after?: number): string {
  return after === undefined ? formatBytes(before) : `${formatBytes(before)} → ${formatBytes(after)}`;
}

interface RowOptions {
  name: string;
  size: number;
  outputSize?: number;
  state?: PillState;
  note?: string;
  error?: string;
  preview?: string; // Object URL of an image, used as the thumbnail.
  actions?: Node[];
}

export function queueRow({ name, size, outputSize, state = 'ready', note, error, preview, actions = [] }: RowOptions): HTMLLIElement {
  const thumb = el('span', { className: 'file-thumb' });
  if (preview) {
    const image = el('img', { src: preview, alt: '', loading: 'lazy' });
    image.addEventListener('error', () => thumb.replaceChildren(icon('file', 18)));
    thumb.append(image);
  } else {
    thumb.append(icon('file', 18));
  }

  const badge = el('span', { className: 'size-badge', textContent: sizeText(size, outputSize) });
  badge.dataset.size = String(size);
  const meta = el('div', { className: 'file-meta' });
  const extension = extensionOf(name);
  if (extension) meta.append(el('span', { className: 'format-pill', textContent: extension }));
  meta.append(badge);
  if (note) meta.append(el('span', { className: 'file-detail', textContent: note }));

  const main = el('div', { className: 'file-main' }, el('p', { className: 'file-name', textContent: name, title: name }), meta);
  if (error) main.append(el('p', { className: 'file-error', textContent: error }));

  const row = el('li', { className: 'file-row' }, thumb, main, pill(state));
  if (actions.length) row.append(el('div', { className: 'row-actions' }, ...actions));
  return row;
}

const shown = new WeakMap<HTMLElement, File>();

/** Shows the one chosen file. The row is kept as it is while the file is unchanged. */
export function renderSelected(container: HTMLElement, file: File | null): void {
  container.hidden = !file;
  if (!file) {
    shown.delete(container);
    container.replaceChildren();
  } else if (shown.get(container) !== file) {
    shown.set(container, file);
    container.replaceChildren(queueRow({ name: file.name, size: file.size }));
  }
}

/** Adds the result size to the chosen file's size badge. */
export function setOutputSize(root: ParentNode, bytes: number): void {
  const badge = root.querySelector<HTMLElement>('[data-selected] [data-size]');
  if (badge) badge.textContent = sizeText(Number(badge.dataset.size), bytes);
}
