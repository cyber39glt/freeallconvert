// The homepage dropzone: detects each file's type and offers matching tools.
import { $, el, setupDropzone, status } from './lib/dom.ts';
import { detectKind, KIND_LABELS, suggestTools, type FileKind } from './lib/detect.ts';
import { clearHandoff, saveHandoff } from './lib/handoff.ts';
import { icon, queueRow } from './lib/queue.ts';

const SHOWN_FILES = 4;

export default function init(root: HTMLElement): void {
  const panel = $(root, '[data-smart-panel]');
  const list = $(root, '[data-smart-files]');
  const summary = $(root, '[data-smart-summary]');
  const actions = $(root, '[data-smart-actions]');
  let current = 0;

  // Nothing should stay in storage once a visitor is back on the homepage.
  const tidy = () => void clearHandoff().catch(() => {});
  tidy();
  window.addEventListener('pageshow', tidy);

  setupDropzone(root, async (files) => {
    const run = (current += 1);
    status(root, '');
    const kinds: FileKind[] = await Promise.all(
      files.map(async (file) => {
        try {
          return detectKind(file.name, file.type, new Uint8Array(await file.slice(0, 16).arrayBuffer()));
        } catch {
          return 'unknown' as const;
        }
      }),
    );
    if (run !== current) return; // A newer drop replaced this one.

    list.replaceChildren(...files.slice(0, SHOWN_FILES).map((file) => queueRow({ name: file.name, size: file.size })));
    list.querySelectorAll('[data-pill]').forEach((pill, index) => {
      pill.textContent = KIND_LABELS[kinds[index]!];
      pill.removeAttribute('data-pill');
    });

    const unique = [...new Set(kinds)];
    const what = unique.length === 1 ? KIND_LABELS[unique[0]!] : 'mixed types';
    summary.textContent =
      files.length === 1
        ? `Detected: ${what}`
        : `Detected ${files.length} files (${what})${files.length > SHOWN_FILES ? `, showing the first ${SHOWN_FILES}` : ''}`;

    const suggestions = suggestTools(kinds);
    actions.replaceChildren(
      ...suggestions.map(({ slug, label }) => {
        const link = el('a', { href: `/${slug}`, className: 'action-pill' }, label, icon('arrowRight', 13));
        link.addEventListener('click', async (event) => {
          // New-tab clicks keep their normal behaviour, without the files.
          if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          try {
            await saveHandoff(slug, files);
            location.assign(link.href);
          } catch {
            status(root, 'Your browser could not pass the file to the tool. Open the tool and add the file there.', 'error');
            link.addEventListener('click', (again) => again.stopImmediatePropagation(), { once: true });
          }
        });
        return el('li', {}, link);
      }),
    );

    if (!suggestions.length) {
      status(
        root,
        kinds.includes('doc')
          ? 'Old .doc files are not supported. Save it as .docx in your word processor first.'
          : unique.length > 1
            ? 'These files need different tools. Drop one type at a time.'
            : 'This file type is not supported yet. Try an image, PDF, Word (.docx) or video file.',
        'error',
      );
    }
    panel.hidden = false;
  });

  $(root, '[data-smart-clear]').addEventListener('click', () => {
    current += 1;
    list.replaceChildren();
    actions.replaceChildren();
    panel.hidden = true;
    status(root, '');
  });

  $<HTMLInputElement>(root, 'input[type="file"]').disabled = false;
  root.dataset.ready = 'true';
}
