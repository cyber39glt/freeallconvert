import { takeHandoff } from './lib/handoff.ts';

// Each tool's code (and its libraries) is only downloaded on pages that use it.
const loaders = {
  image: () => import('./tools/image-converter.ts'),
  'merge-pdf': () => import('./tools/merge-pdf.ts'),
  'images-to-pdf': () => import('./tools/images-to-pdf.ts'),
  'pdf-to-jpg': () => import('./tools/pdf-to-jpg.ts'),
  'word-to-pdf': () => import('./tools/word-to-pdf.ts'),
  'pdf-to-word': () => import('./tools/pdf-to-word.ts'),
  media: () => import('./tools/media-converter.ts'),
  'compress-pdf': () => import('./tools/compress-pdf.ts'),
  'resize-image': () => import('./tools/resize-image.ts'),
  passport: () => import('./tools/passport-photo.ts'),
  heic: () => import('./tools/heic-to-jpg.ts'),
  salary: () => import('./tools/salary-calculator.ts'),
  'edit-pdf': () => import('./tools/edit-pdf.ts'),
  'split-pdf': () => import('./tools/split-pdf.ts'),
  'rotate-pdf': () => import('./tools/rotate-pdf.ts'),
  'protect-pdf': () => import('./tools/protect-pdf.ts'),
};

const root = document.querySelector<HTMLElement>('[data-tool]');
if (root) {
  loaders[root.dataset.tool as keyof typeof loaders]()
    .then((module) => {
      module.default(root);
      const picker = root.querySelector<HTMLInputElement>('input[type="file"]');
      if (picker) picker.disabled = false; // The calculator has no file picker.
      root.dataset.ready = 'true';
      // Files chosen on the homepage, if this visit came from there.
      takeHandoff(location.pathname.replace(/^\/|\/$|\.html$/g, ''))
        .then((files) => {
          if (files.length) root.querySelector('[data-dropzone]')!.dispatchEvent(new CustomEvent('handoff', { detail: files }));
        })
        .catch(() => {}); // Storage may be blocked. The dropzone still works.
    })
    .catch((error) => {
      console.error(error);
      const box = root.querySelector<HTMLElement>('[data-status]');
      if (box) {
        box.textContent = 'This tool could not load. Refresh the page, or try an up-to-date browser.';
        box.dataset.kind = 'error';
        box.hidden = false;
      }
    });
}
