// Turns mammoth's HTML into fixed-size pages inside a locked-down preview frame.
// The same pages are used for the preview and for the PDF.
import DOMPurify from 'dompurify';

export type Paper = 'a4' | 'letter';

// Page sizes in CSS pixels (96 per inch) and in PDF points (72 per inch).
export const PAPER_SIZES = {
  a4: { width: 794, height: 1123, points: [595.28, 841.89] },
  letter: { width: 816, height: 1056, points: [612, 792] },
} as const;
export const MARGIN = 72; // 0.75 inch.

const ALLOWED_TAGS = [
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'sup', 'sub',
  'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'br', 'hr', 'img', 'a', 'blockquote', 'pre',
];

/** A .docx file is untrusted input, so only plain formatting and embedded images survive. */
export function sanitize(html: string): DocumentFragment {
  const fragment = DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    // No "href": links are dropped, so nothing in the preview can navigate away.
    ALLOWED_ATTR: ['src', 'alt', 'colspan', 'rowspan', 'class'],
    ALLOW_DATA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  });
  fragment.querySelectorAll('img').forEach((image) => {
    if (!/^data:image\//i.test(image.getAttribute('src') ?? '')) image.remove();
  });
  return fragment;
}

function frameHtml(paper: Paper): string {
  const { width, height } = PAPER_SIZES[paper];
  // The policy blocks every network request from the document being previewed.
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<style>
  html, body { margin: 0; padding: 0; background: #cbd5e1; }
  body { padding: 16px; width: ${width}px; }
  .page { box-sizing: border-box; width: ${width}px; height: ${height}px; padding: ${MARGIN}px; margin: 0 auto 16px; background: #fff; overflow: hidden; }
  .page.tall { height: auto; min-height: ${height}px; }
  .content { display: flow-root; color: #111; font: 15px/1.5 Calibri, Carlito, "Segoe UI", Arial, sans-serif; overflow-wrap: break-word; }
  h1, h2, h3, h4, h5, h6 { line-height: 1.25; margin: 0.8em 0 0.4em; }
  .content > :first-child { margin-top: 0; }
  h1 { font-size: 26px; } h2 { font-size: 21px; } h3 { font-size: 18px; } h4, h5, h6 { font-size: 15px; }
  p { margin: 0 0 0.65em; }
  ul, ol { margin: 0 0 0.65em; padding-left: 28px; }
  table { border-collapse: collapse; width: 100%; margin: 0 0 0.8em; }
  td, th { border: 1px solid #64748b; padding: 4px 8px; vertical-align: top; text-align: left; }
  td p, th p { margin: 0; }
  img { max-width: 100%; max-height: ${height - 2 * MARGIN}px; height: auto; }
  pre { white-space: pre-wrap; }
</style></head><body></body></html>`;
}

export async function createFrame(container: HTMLElement, paper: Paper): Promise<HTMLIFrameElement> {
  const frame = document.createElement('iframe');
  frame.title = 'Document preview';
  // No "allow-scripts": nothing inside the preview can run code.
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.style.width = `${PAPER_SIZES[paper].width + 32}px`;
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  frame.srcdoc = frameHtml(paper);
  container.replaceChildren(frame);
  await loaded;
  return frame;
}

const isHeading = (node: Element) => /^H[1-6]$/.test(node.tagName);

/** Moves the content into pages. Long lists and tables are split between pages. */
export async function paginate(frame: HTMLIFrameElement, content: DocumentFragment, paper: Paper): Promise<HTMLElement[]> {
  const doc = frame.contentDocument!;
  const limit = PAPER_SIZES[paper].height - 2 * MARGIN + 1;

  // Image sizes must be known before anything can be measured.
  const holder = doc.createElement('div');
  holder.append(doc.importNode(content, true));
  await Promise.all(Array.from(holder.querySelectorAll('img'), (image) => image.decode().catch(() => image.remove())));

  const pages: HTMLElement[] = [];
  let area!: HTMLElement;
  function newPage(): void {
    const page = doc.createElement('div');
    page.className = 'page';
    area = doc.createElement('div');
    area.className = 'content';
    page.append(area);
    doc.body.append(page);
    pages.push(page);
  }
  const fits = () => area.getBoundingClientRect().height <= limit;

  /** Starts a new page, taking along any headings left at the bottom of the old one. */
  function breakPage(): void {
    const old = area;
    const headings: Element[] = [];
    while (old.lastElementChild && isHeading(old.lastElementChild) && old.children.length > 1) {
      headings.unshift(old.lastElementChild);
      old.lastElementChild.remove();
    }
    newPage();
    area.append(...headings);
  }

  /** A single block that is taller than a page. It is sliced when the PDF is made. */
  function keepTall(): void {
    area.parentElement!.classList.add('tall');
  }

  function splitBlock(block: Element): void {
    const table = block instanceof frame.contentWindow!.window.HTMLTableElement ? block : null;
    const items = table ? Array.from(table.rows) : Array.from(block.children);
    let shell!: Element;
    let target!: Element;
    let count = 0;
    const openShell = () => {
      shell = block.cloneNode(false) as Element;
      if (block.tagName === 'OL') shell.setAttribute('start', String(count + 1));
      target = table ? shell.appendChild(doc.createElement('tbody')) : shell;
      area.append(shell);
    };
    openShell();
    for (const item of items) {
      target.append(item);
      if (!fits()) {
        const alone = target.children.length === 1;
        if (alone && area.children.length === 1) {
          keepTall();
        } else {
          item.remove();
          if (alone) shell.remove();
          breakPage();
          openShell();
          target.append(item);
          if (!fits()) keepTall();
        }
      }
      count += 1;
    }
  }

  newPage();
  for (const node of Array.from(holder.children)) {
    if (node.matches('hr.page-break')) {
      if (area.children.length) newPage();
      continue;
    }
    // A page break inside a paragraph ends the page after that paragraph.
    const breakAfter = node.querySelector('hr.page-break') !== null;
    node.querySelectorAll('hr.page-break').forEach((mark) => mark.remove());

    if (area.parentElement!.classList.contains('tall')) newPage();
    area.append(node);
    if (!fits()) {
      node.remove();
      if (['TABLE', 'UL', 'OL'].includes(node.tagName)) {
        splitBlock(node);
      } else {
        if (area.children.length) breakPage();
        area.append(node);
        if (!fits()) keepTall();
      }
    }
    if (breakAfter) newPage();
  }
  while (pages.length > 1 && !pages.at(-1)!.querySelector('.content')!.children.length) pages.pop()!.remove();
  return pages;
}
