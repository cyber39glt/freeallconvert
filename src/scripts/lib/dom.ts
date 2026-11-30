// Browser helpers shared by all tools. Text is always set with textContent,
// so a file name can never be read as HTML.
import { setPill, sizeText, type PillState } from './queue.ts';

/** Pills in lists marked "data-follow" show what the whole tool is doing. */
function followingPills(root: ParentNode): NodeListOf<HTMLElement> {
  return root.querySelectorAll<HTMLElement>('[data-follow] [data-pill]');
}

export function $<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const node = root.querySelector<T>(selector);
  if (!node) throw new Error(`Missing element: ${selector}`);
  return node;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function button(label: string, onClick: () => void, className = 'btn-ghost'): HTMLButtonElement {
  const node = el('button', { type: 'button', className, textContent: label });
  node.addEventListener('click', onClick);
  return node;
}

export function downloadLink(url: string, name: string, label = 'Download'): HTMLAnchorElement {
  return el('a', { href: url, download: name, className: 'btn-ghost', textContent: label });
}

export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before freeing the memory.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function status(root: ParentNode, message: string, kind: 'info' | 'error' | 'success' = 'info'): void {
  const node = $(root, '[data-status]');
  node.textContent = message;
  node.dataset.kind = kind;
  node.hidden = !message;
  if (kind === 'info') return;
  followingPills(root).forEach((item) => {
    if (item.dataset.state === 'working') setPill(item, kind === 'success' ? 'done' : 'failed');
  });
}

export function progress(root: ParentNode, fraction: number | null, label = ''): void {
  const box = $(root, '[data-progress]');
  box.hidden = fraction === null;
  if (fraction === null) return;
  const percent = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  const bar = $<HTMLProgressElement>(box, 'progress');
  bar.value = percent;
  bar.setAttribute('aria-label', label || 'Progress');
  $(box, '[data-progress-label]').textContent = label;
  $(box, '[data-progress-percent]').textContent = `${percent}%`;
}

/** Wires up the drop area and file picker. */
export function setupDropzone(root: ParentNode, onFiles: (files: File[]) => void): void {
  const zone = $(root, '[data-dropzone]');
  const input = $<HTMLInputElement>(zone, 'input[type="file"]');

  input.addEventListener('change', () => {
    const files = Array.from(input.files ?? []);
    input.value = ''; // Lets the same file be picked again.
    if (files.length) onFiles(files);
  });
  for (const type of ['dragenter', 'dragover']) {
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      if (!input.disabled) zone.dataset.over = 'true';
    });
  }
  zone.addEventListener('dragleave', (event) => {
    if (!zone.contains((event as DragEvent).relatedTarget as Node | null)) delete zone.dataset.over;
  });
  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    delete zone.dataset.over;
    const files = Array.from((event as DragEvent).dataTransfer?.files ?? []);
    if (!input.disabled && files.length) onFiles(input.multiple ? files : files.slice(0, 1));
  });

  // Files passed on from the homepage arrive as an event.
  zone.addEventListener('handoff', (event) => {
    const files = (event as CustomEvent<File[]>).detail;
    onFiles(input.multiple ? files : files.slice(0, 1));
  });

  // A changed setting means any earlier result no longer matches.
  for (const type of ['input', 'change']) {
    root.addEventListener(type, (event) => {
      if (!(event.target as Element).matches('select, input[type="range"]')) return;
      followingPills(root).forEach((item) => setPill(item, 'ready'));
      root.querySelectorAll<HTMLElement>('[data-follow] [data-size]').forEach((badge) => {
        badge.textContent = sizeText(Number(badge.dataset.size));
      });
    });
  }

  // A file dropped outside the box would otherwise replace the page.
  for (const type of ['dragover', 'drop']) {
    window.addEventListener(type, (event) => event.preventDefault());
  }
}

/** Disables every control in the tool while work is running. */
export function setBusy(root: ParentNode, busy: boolean): void {
  followingPills(root).forEach((item) => {
    if (busy) {
      item.dataset.before = item.dataset.state;
      setPill(item, 'working');
    } else if (item.dataset.state === 'working') {
      // No result was reported, for example after a ZIP download or a cancel.
      setPill(item, (item.dataset.before ?? 'ready') as PillState);
    }
  });
  root
    .querySelectorAll<HTMLInputElement>('input, select, button:not([data-keep-enabled])')
    .forEach((control) => {
      if (busy) {
        control.dataset.wasDisabled = String(control.disabled);
        control.disabled = true;
      } else if (control.dataset.wasDisabled !== undefined) {
        control.disabled = control.dataset.wasDisabled === 'true';
        delete control.dataset.wasDisabled;
      }
    });
}

/** Lets the browser repaint between heavy steps. */
export function nextFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
