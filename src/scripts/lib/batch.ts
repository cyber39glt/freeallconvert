// A queue that turns each file into one result, with downloads and a ZIP. Used by
// the KB resizer and the HEIC converter.
import { $, button, downloadLink, errorMessage, nextFrame, progress, saveBlob, setBusy, setupDropzone, status } from './dom.ts';
import { uniqueName } from './files.ts';
import { queueRow, setPill } from './queue.ts';
import { makeZip } from './zip.ts';

export interface BatchResult {
  blob: Blob;
  name: string;
  note?: string;
}

interface Item {
  file: File;
  preview?: string;
  result?: BatchResult & { url: string };
  error?: string;
}

interface BatchOptions {
  accepts: (file: File) => boolean;
  rejected: string; // Explains which files are accepted.
  thumbnails: boolean; // False when the browser cannot show the original format.
  zipName: string;
  done: (count: number) => string;
  convert: (file: File) => Promise<BatchResult>;
}

export function createBatch(root: HTMLElement, options: BatchOptions) {
  let items: Item[] = [];
  const list = $(root, '[data-list]');
  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const zip = $<HTMLButtonElement>(root, '[data-zip]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');

  const release = (item: Item) => {
    if (item.result) URL.revokeObjectURL(item.result.url);
    item.result = undefined;
    item.error = undefined;
  };
  const discard = (item: Item) => {
    release(item);
    if (item.preview) URL.revokeObjectURL(item.preview);
  };

  function render(): void {
    list.replaceChildren(
      ...items.map((item) =>
        queueRow({
          name: item.result?.name ?? item.file.name,
          size: item.file.size,
          outputSize: item.result?.blob.size,
          state: item.result ? 'done' : item.error ? 'failed' : 'ready',
          note: item.result?.note,
          error: item.error,
          preview: item.preview ?? (item.result ? item.result.url : undefined),
          actions: [
            ...(item.result ? [downloadLink(item.result.url, item.result.name)] : []),
            button('Remove', () => {
              discard(item);
              items = items.filter((other) => other !== item);
              render();
            }),
          ],
        }),
      ),
    );
    convert.disabled = items.length === 0;
    clear.hidden = items.length === 0;
    zip.hidden = items.filter((item) => item.result).length < 2;
  }

  setupDropzone(root, (files) => {
    const accepted = files.filter(options.accepts);
    items.push(...accepted.map((file) => ({ file, preview: options.thumbnails ? URL.createObjectURL(file) : undefined })));
    const skipped = files.length - accepted.length;
    status(root, skipped ? `Skipped ${skipped} file(s). ${options.rejected}` : '', 'error');
    render();
  });

  convert.addEventListener('click', async () => {
    const used = new Set<string>();
    items.forEach(release);
    status(root, '');
    render();
    setBusy(root, true);
    for (const [index, item] of items.entries()) {
      progress(root, index / items.length, `Converting ${index + 1} of ${items.length}`);
      // Only the pill is updated here. Redrawing the list would re-enable its buttons.
      const rowPill = list.children[index]!.querySelector<HTMLElement>('[data-pill]')!;
      setPill(rowPill, 'working');
      await nextFrame();
      try {
        const output = await options.convert(item.file);
        item.result = { ...output, name: uniqueName(output.name, used), url: URL.createObjectURL(output.blob) };
      } catch (error) {
        item.error = errorMessage(error);
      }
      setPill(rowPill, item.result ? 'done' : 'failed');
    }
    progress(root, null);
    setBusy(root, false);
    render();
    const done = items.filter((item) => item.result).length;
    const failed = items.length - done;
    status(root, failed ? `${done} file(s) ready. ${failed} failed; see the list.` : options.done(done), failed ? 'error' : 'success');
  });

  zip.addEventListener('click', async () => {
    setBusy(root, true);
    try {
      const results = items.flatMap((item) => (item.result ? [item.result] : []));
      saveBlob(await makeZip(results, (fraction) => progress(root, fraction, 'Building ZIP')), options.zipName);
    } catch (error) {
      status(root, `Could not build the ZIP: ${errorMessage(error)}`, 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
    }
  });

  clear.addEventListener('click', () => {
    items.forEach(discard);
    items = [];
    status(root, '');
    render();
  });

  render();

  /** Old results no longer match once a setting changes. */
  return {
    reset(): void {
      if (!items.some((item) => item.result || item.error)) return;
      items.forEach(release);
      status(root, '');
      render();
    },
  };
}
