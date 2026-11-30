// Each tool's code (and its libraries) is only downloaded on pages that use it.
const loaders = {
  image: () => import('./tools/image-converter.ts'),
  'merge-pdf': () => import('./tools/merge-pdf.ts'),
  'images-to-pdf': () => import('./tools/images-to-pdf.ts'),
  'pdf-to-jpg': () => import('./tools/pdf-to-jpg.ts'),
  'word-to-pdf': () => import('./tools/word-to-pdf.ts'),
  'pdf-to-word': () => import('./tools/pdf-to-word.ts'),
  media: () => import('./tools/media-converter.ts'),
};

const root = document.querySelector<HTMLElement>('[data-tool]');
if (root) {
  loaders[root.dataset.tool as keyof typeof loaders]()
    .then((module) => {
      module.default(root);
      root.querySelector<HTMLInputElement>('input[type="file"]')!.disabled = false;
      root.dataset.ready = 'true';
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
