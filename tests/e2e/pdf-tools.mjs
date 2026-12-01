// Checks the PDF editor (including that redaction really removes text), Split PDF,
// Rotate PDF and Protect PDF.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { BASE, launchBrowser, useOutputFolder } from './helpers.mjs';

const require = createRequire(import.meta.url);
const JSZip = require('jszip');
const { PDFDocument, StandardFonts, PDFName, PDFRawStream, PDFString, decodePDFRawStream, degrees } = require('pdf-lib');
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
useOutputFolder();

const browser = await launchBrowser();
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 950 } });
const page = await context.newPage();
const errors = [];
const outside = [];
const sent = [];
page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
context.on('request', (r) => {
  if (/^(https?|wss?):/.test(r.url()) && !r.url().startsWith(`${BASE}/`)) outside.push(r.url());
  sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`);
});
let failures = 0;
const check = (ok, label, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} ${extra}`); };
const open = async (slug) => { await page.goto(`${BASE}/${slug}`); await page.waitForSelector('[data-tool][data-ready="true"]'); };
const file = (name, data) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(data) });
const pick = (files) => page.setInputFiles('[data-dropzone] input', files);
const grab = async (action) => {
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), action()]);
  return { name: d.suggestedFilename(), data: readFileSync(await d.path()) };
};
const message = async () => { await page.waitForSelector('[data-status]:not([hidden])', { timeout: 120000 }); return page.textContent('[data-status]'); };

/** Opens a PDF outside the site, with pdf.js running in Node. */
async function read(data, password) {
  const task = pdfjs.getDocument({ data: new Uint8Array(data), password, verbosity: 0 });
  try {
    const doc = await task.promise;
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const p = await doc.getPage(n);
      const items = (await p.getTextContent()).items;
      pages.push({ text: items.map((i) => i.str).join(' '), items, view: p.getViewport({ scale: 1 }) });
    }
    return { pages };
  } finally {
    await task.destroy();
  }
}

/** Everything readable in a file: raw bytes plus every stream, decompressed. */
async function everything(data) {
  const parts = [Buffer.from(data).toString('latin1')];
  const doc = await PDFDocument.load(data, { updateMetadata: false });
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (object instanceof PDFRawStream) {
      try { parts.push(Buffer.from(decodePDFRawStream(object).decode()).toString('latin1')); } catch { /* Image data. */ }
    }
    parts.push(object.toString());
  }
  return parts.join('\n');
}
/** True if the word appears as plain text, as hex (how pdf-lib writes it) or as UTF-16. */
function contains(haystack, word) {
  const hex = Buffer.from(word, 'latin1').toString('hex');
  const wide = [...word].map((c) => `00${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join('');
  const lower = haystack.toLowerCase();
  return haystack.includes(word) || lower.includes(hex.toLowerCase()) || lower.includes(wide);
}

/** Renders a page at 1 pixel per point and returns the colors at the given points. */
async function colors(data, pageNumber, points) {
  const task = await page.evaluate(async () => document.title); // Keeps the page alive.
  void task;
  await open('pdf-to-jpg');
  await pick([file('probe.pdf', data)]);
  await page.selectOption('[data-resolution]', '1');
  await page.fill('[data-quality]', '100');
  await page.click('[data-convert]');
  await page.waitForSelector('[data-status][data-kind="success"]', { timeout: 120000 });
  return page.evaluate(async ([index, list]) => {
    const image = document.querySelectorAll('[data-grid] img')[index];
    image.loading = 'eager';
    await image.decode();
    const canvas = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
    const x = canvas.getContext('2d');
    x.drawImage(image, 0, 0);
    return {
      size: [canvas.width, canvas.height],
      at: list.map(([px, py]) => [...x.getImageData(px, py, 1, 1).data].slice(0, 3)),
      dark: list.map(([px, py]) => {
        const d = x.getImageData(px, py, 90, 24).data;
        let count = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] < 140 && d[i + 1] < 140 && d[i + 2] < 140) count++;
        return count;
      }),
    };
  }, [pageNumber - 1, points]);
}
const isBlack = (c) => c.every((v) => v < 40);
const isWhite = (c) => c.every((v) => v > 235);
const isRed = (c) => c[0] > 170 && c[1] < 100 && c[2] < 100;
const isYellow = (c) => c[0] > 225 && c[1] > 200 && c[2] < 190;

// ---------- Editor helpers: all positions are in points on the page as shown ----------
const stage = () => page.evaluate(() => {
  const s = document.querySelector('[data-stage]');
  return { page: Number(s.dataset.page), scale: Number(s.dataset.scale) };
});
const shownPage = (n) => page.waitForFunction((n) => document.querySelector('[data-stage]').dataset.page === String(n), n);
async function screen(x, y) {
  const { scale } = await stage();
  await page.locator('[data-overlay]').evaluate((node, [px, py]) => {
    const view = document.querySelector('[data-viewport]');
    view.scrollTo(Math.max(0, px - view.clientWidth / 2), Math.max(0, py - view.clientHeight / 2));
  }, [x * scale, y * scale]);
  await page.locator('[data-viewport]').scrollIntoViewIfNeeded();
  const box = await page.locator('[data-overlay]').boundingBox();
  return [box.x + x * scale, box.y + y * scale];
}
/** Scrolls so that a point is visible below the sticky header, then returns it. */
async function visible(x, y) {
  let [sx, sy] = await screen(x, y);
  await page.evaluate((dy) => window.scrollBy({ top: dy, behavior: 'instant' }), sy - 500);
  const box = await page.locator('[data-overlay]').boundingBox();
  const { scale } = await stage();
  return [box.x + x * scale, box.y + y * scale];
}
const tool = (id) => page.click(`[data-tool-button="${id}"]`);
async function drag(from, to) {
  const a = await visible(...from);
  await page.mouse.move(...a);
  await page.mouse.down();
  const { scale } = await stage();
  await page.mouse.move(a[0] + (to[0] - from[0]) * scale, a[1] + (to[1] - from[1]) * scale, { steps: 8 });
  await page.mouse.up();
}
async function addText(x, y, text) {
  await tool('text');
  await page.mouse.click(...(await visible(x, y)));
  await page.fill('.text-entry', text);
  await page.press('.text-entry', 'Enter');
}
const count = () => page.textContent('[data-mark-count]');

// ---------- A document full of places a secret can hide ----------
async function secretDocument() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const one = doc.addPage([400, 500]);
  one.drawText('ACCOUNT TOPSECRET123', { x: 50, y: 400, size: 20, font }); // Shown about y=100.
  one.drawText('Public heading', { x: 50, y: 250, size: 16, font });
  const two = doc.addPage([400, 500]);
  two.drawText('Second page PAGETWOTEXT', { x: 50, y: 400, size: 14, font });
  // A link back to page one, a note, metadata, an attachment and a form value.
  const link = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [50, 100, 150, 120], Dest: [one.ref, PDFName.of('Fit')] }));
  const note = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Text', Rect: [300, 440, 320, 460], Contents: PDFString.of('NOTESECRET456') }));
  two.node.set(PDFName.of('Annots'), doc.context.obj([link, note]));
  doc.setTitle('TITLESECRET789');
  await doc.attach(Buffer.from('ATTACHSECRET000'), 'hidden.txt', { mimeType: 'text/plain' });
  const field = doc.getForm().createTextField('name');
  field.setText('FORMSECRET111');
  field.addToPage(one, { x: 50, y: 150, width: 200, height: 24, font });
  return Buffer.from(await doc.save());
}
const SECRETS = ['TOPSECRET123', 'NOTESECRET456', 'TITLESECRET789', 'FORMSECRET111'];

// ---------- Editor: marks without redaction ----------
const secret = await secretDocument();
const original = await everything(secret);
check(SECRETS.every((word) => contains(original, word)), 'redaction control: the search finds every secret in the original', SECRETS.filter((w) => !contains(original, w)).join());

await open('edit-pdf');
await pick([file('contract.pdf', secret)]);
await page.waitForSelector('[data-editor]:visible');
await shownPage(1);
check((await page.textContent('[data-page-label]')) === 'Page 1 of 2' && (await page.isDisabled('[data-prev]')) && (await page.isDisabled('[data-convert]')), 'editor: opens on page 1; nothing to download yet');
check((await page.getAttribute('[data-tool-button="move"]', 'aria-pressed')) === 'true' && (await page.evaluate(() => getComputedStyle(document.querySelector('[data-overlay]')).touchAction)) === 'auto', 'editor: starts in Scroll mode');

await tool('text');
await page.mouse.click(...(await visible(60, 300)));
await page.fill('.text-entry', 'cancel me');
await page.press('.text-entry', 'Escape');
check((await count()) === 'No changes yet' && (await page.locator('.text-entry').count()) === 0, 'editor: Escape cancels text');
await addText(60, 300, 'Approved by me');
await page.fill('[data-color]', '#e01010');
await tool('draw');
await page.fill('[data-thickness]', '8');
await drag([60, 360], [220, 360]);
await tool('highlight');
await drag([60, 420], [220, 450]);
check((await count()) === '3 changes in this document', 'editor: text, drawing and highlight added', await count());
await page.click('[data-undo]');
check((await count()) === '2 changes in this document', 'editor: Undo removes the last change');
await drag([60, 420], [220, 450]);
await page.keyboard.press('Control+z');
check((await count()) === '2 changes in this document', 'editor: Ctrl+Z also undoes');
await drag([60, 420], [220, 450]);
await tool('highlight');
await drag([300, 300], [301, 301]);
check((await count()) === '3 changes in this document', 'editor: a stray click makes no box');

await page.click('[data-next]');
await shownPage(2);
await tool('draw');
await drag([40, 200], [140, 200]);
await page.click('[data-clear-page]');
check((await count()) === '3 changes in this document' && (await page.isDisabled('[data-undo]')), 'editor: Clear page only clears that page');
await page.click('[data-prev]');
await shownPage(1);

// Zooming must not move marks.
const before = (await stage()).scale;
await page.click('[data-zoom-in]');
await page.waitForFunction((s) => Number(document.querySelector('[data-stage]').dataset.scale) > s, before);
await tool('draw');
await drag([250, 470], [350, 470]);
await page.screenshot({ path: 'pdf-editor.png' });

const edited = await grab(() => page.click('[data-convert]'));
const editedRead = await read(edited.data);
check(edited.name === 'contract-edited.pdf' && editedRead.pages.length === 2, 'editor: downloads the edited PDF', edited.name);
check(editedRead.pages[0].text.includes('Approved by me') && editedRead.pages[0].text.includes('TOPSECRET123') && editedRead.pages[1].text.includes('PAGETWOTEXT'), 'editor: without redaction, original and new text stay as text');
const placed = editedRead.pages[0].items.find((i) => i.str.includes('Approved'));
check(placed && Math.abs(placed.transform[4] - 60) < 1.5 && Math.abs(500 - placed.transform[5] - (300 + 14 * 0.8)) < 1.5, 'editor: text is saved where it was placed', placed && `${placed.transform[4].toFixed(1)}, ${placed.transform[5].toFixed(1)}`);
let seen = await colors(edited.data, 1, [[140, 360], [140, 440], [300, 470], [140, 385]]);
check(isRed(seen.at[0]) && isYellow(seen.at[1]) && isRed(seen.at[2]) && isWhite(seen.at[3]), 'editor: pen and highlight are saved in the right places, also after zoom', JSON.stringify(seen.at));

// ---------- Redaction ----------
await open('edit-pdf');
await pick([file('contract.pdf', secret)]);
await page.waitForSelector('[data-editor]:visible');
await shownPage(1);
await tool('redact');
await drag([40, 75], [380, 112]); // The account line.
await drag([40, 322], [270, 354]); // The form field.
check(await page.isVisible('[data-redaction-note]'), 'redaction: the effect is explained before saving');
await page.screenshot({ path: 'pdf-redaction.png' });
const redacted = await grab(() => page.click('[data-convert]'));
check(redacted.name === 'contract-redacted.pdf' && /every page/i.test(await message()), 'redaction: saved with a clear message');
const hidden = await everything(redacted.data);
const leaked = [...SECRETS, 'ATTACHSECRET000', 'PAGETWOTEXT', 'Public heading'].filter((word) => contains(hidden, word));
check(leaked.length === 0, 'redaction: no original text, note, title, form value or attachment remains in the file', leaked.join());
const redactedRead = await read(redacted.data);
check(redactedRead.pages.length === 2 && redactedRead.pages.every((p) => p.text.trim() === ''), 'redaction: no text can be selected or extracted');
const rebuilt = await PDFDocument.load(redacted.data);
check(rebuilt.getPages().every((p) => !p.node.Annots()?.size()) && !rebuilt.catalog.has(PDFName.of('Names')) && !rebuilt.catalog.has(PDFName.of('AcroForm')) && !rebuilt.getTitle(), 'redaction: no annotations, attachments, form or title');
seen = await colors(redacted.data, 1, [[60, 95], [200, 95], [370, 95], [150, 338], [350, 200]]);
check(seen.at.slice(0, 4).every(isBlack) && isWhite(seen.at[4]) && seen.size.join() === '400,500', 'redaction: boxes are solid black at the same page size', JSON.stringify(seen.at));

// ---------- Rotated and cropped pages ----------
const odd = await PDFDocument.create();
const oddFont = await odd.embedFont(StandardFonts.Helvetica);
for (const angle of [90, 180, 270]) odd.addPage([300, 500]).setRotation(degrees(angle));
const cropped = odd.addPage([500, 600]);
cropped.setCropBox(100, 150, 300, 350);
odd.getPages().forEach((p) => p.drawText('.', { x: 150, y: 200, size: 4, font: oddFont }));
const oddBytes = await odd.save();
await open('edit-pdf');
await pick([file('odd.pdf', oddBytes)]);
await page.waitForSelector('[data-editor]:visible');
for (let n = 1; n <= 4; n++) {
  if (n > 1) await page.click('[data-next]');
  await shownPage(n);
  await tool('highlight');
  await drag([30, 40], [130, 80]);
  await page.fill('[data-color]', '#e01010');
  await tool('draw');
  await page.fill('[data-thickness]', '8');
  await drag([30, 140], [130, 140]);
  await page.fill('[data-color]', '#111111');
  await page.selectOption('[data-font-size]', '24');
  await addText(30, 180, 'MMMMM');
}
const oddOut = await grab(() => page.click('[data-convert]'));
const oddRead = await read(oddOut.data);
for (let n = 1; n <= 4; n++) {
  // Point 4 is where the text should be; point 5 is the same size area well below it.
  const result = await colors(oddOut.data, n, [[80, 60], [80, 140], [80, 100], [30, 180], [30, 230]]);
  const label = ['rotated 90°', 'rotated 180°', 'rotated 270°', 'cropped'][n - 1];
  check(isYellow(result.at[0]) && isRed(result.at[1]) && isWhite(result.at[2]) && result.dark[3] > 150 && result.dark[4] === 0, `editor: marks and upright text land correctly on a ${label} page`, JSON.stringify({ at: result.at.slice(0, 3), dark: result.dark.slice(3) }));
  const item = oddRead.pages[n - 1].items.find((i) => i.str === 'MMMMM');
  const [vx, vy] = oddRead.pages[n - 1].view.convertToViewportPoint(item.transform[4], item.transform[5]);
  check(Math.abs(vx - 30) < 1.5 && Math.abs(vy - (180 + 24 * 0.8)) < 1.5, `editor: text position on the ${label} page`, `${vx.toFixed(1)}, ${vy.toFixed(1)}`);
}

// ---------- Characters outside the built-in font ----------
const plain = await PDFDocument.create();
plain.addPage([400, 500]);
const plainBytes = await plain.save();
await open('edit-pdf');
await pick([file('plain.pdf', plainBytes)]);
await page.waitForSelector('[data-editor]:visible');
await shownPage(1);
await page.selectOption('[data-font-size]', '24');
await addText(30, 100, '₦5,000 Ọlá ẹ̀kọ́ 你好');
const unicode = await grab(() => page.click('[data-convert]'));
seen = await colors(unicode.data, 1, [[30, 100], [30, 300]]);
check(seen.dark[0] > 100 && seen.dark[1] === 0, 'editor: ₦, Yoruba and Chinese text are saved', seen.dark.join());

await open('edit-pdf');
await pick([file('locked.pdf', 'not a pdf')]);
await page.waitForSelector('[data-status][data-kind="error"]');
check(/could not be read/.test(await message()) && !(await page.isVisible('[data-editor]')), 'editor: damaged file explained');
await pick([file('a.pdf', plainBytes)]);
await page.waitForSelector('[data-editor]:visible');
await shownPage(1);
await tool('redact');
await drag([10, 10], [90, 90]);
page.once('dialog', (dialog) => dialog.dismiss());
await pick([file('b.pdf', plainBytes)]);
await page.waitForTimeout(400);
check((await count()) === '1 change in this document' && /a\.pdf/.test(await page.textContent('[data-selected]')), 'editor: asks before discarding unsaved work');
page.once('dialog', (dialog) => dialog.accept());
await page.click('[data-clear]');
await page.waitForSelector('[data-editor]', { state: 'hidden' });
check(true, 'editor: close file');

// ---------- Split ----------
async function labelled(pages) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= pages; n++) doc.addPage([200 + n * 10, 400]).drawText(`CONTENT-OF-PAGE-${n}`, { x: 20, y: 300, size: 12, font });
  return doc;
}
const book = await labelled(6);
// Page 1 links to page 6, which must not travel along with page 1.
book.getPage(0).node.set(PDFName.of('Annots'), book.context.obj([book.context.register(book.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [20, 20, 90, 40], Dest: [book.getPage(5).ref, PDFName.of('Fit')] }))]));
const bookBytes = await book.save();
await open('split-pdf');
await pick([file('book.pdf', bookBytes)]);
await page.waitForSelector('[data-page-count]:has-text("6 page")');
for (const [text, expected] of [['9', /out of range/], ['3-1', /backwards/], ['one', /not a page number/]]) {
  await page.fill('[data-ranges]', text);
  check(expected.test(await page.textContent('[data-range-preview]')) && (await page.isDisabled('[data-convert]')), `split: "${text}" is explained`);
}
await page.fill('[data-ranges]', '5, 1-3');
const part = await grab(() => page.click('[data-convert]'));
const partRead = await read(part.data);
check(part.name === 'book-pages-5_1-3.pdf' && partRead.pages.map((p) => p.text.match(/PAGE-(\d)/)[1]).join() === '5,1,2,3', 'split: extracts the chosen pages in the typed order', part.name);
await page.fill('[data-ranges]', '1');
const single = await grab(() => page.click('[data-convert]'));
const singleAll = await everything(single.data);
check(contains(singleAll, 'CONTENT-OF-PAGE-1') && !contains(singleAll, 'CONTENT-OF-PAGE-6'), 'split: a link does not carry another page into the file');
await page.selectOption('[data-mode]', 'every');
const zipped = await grab(() => page.click('[data-convert]'));
const zip = await JSZip.loadAsync(zipped.data);
const names = Object.keys(zip.files).sort();
const each = await Promise.all(names.map(async (n) => (await read(await zip.file(n).async('nodebuffer'))).pages));
check(zipped.name === 'book-split.zip' && names.length === 6 && names[0] === 'book-page-001.pdf' && each.every((pages, i) => pages.length === 1 && pages[0].text.includes(`PAGE-${i + 1}`)), 'split: every page becomes its own PDF in a ZIP', names.join(' '));
const first = await everything(await zip.file(names[0]).async('nodebuffer'));
check(!contains(first, 'CONTENT-OF-PAGE-6'), 'split: single-page files hold only their own page');
const formDoc = await secretDocument();
await pick([file('form.pdf', formDoc)]);
await page.waitForSelector('[data-page-count]:has-text("2 page")');
await page.selectOption('[data-mode]', 'ranges');
await page.fill('[data-ranges]', '1');
const flat = await grab(() => page.click('[data-convert]'));
check((await read(flat.data)).pages[0].text.includes('FORMSECRET111') && !contains(await everything(flat.data), 'PAGETWOTEXT'), 'split: filled form values are kept as page content');

// ---------- Rotate ----------
const turned = await labelled(3);
turned.getPage(2).setRotation(degrees(90));
await open('rotate-pdf');
await pick([file('scan.pdf', await turned.save())]);
await page.waitForSelector('[data-grid] canvas >> nth=2', { timeout: 60000 });
check((await page.isDisabled('[data-convert]')) && (await page.locator('[data-grid] li').count()) === 3, 'rotate: shows page previews; nothing to save yet');
await page.click('button[aria-label="Rotate right 90°: page 1"]');
await page.click('button[aria-label="Rotate 180°: page 2"]');
check(/2 of 3/.test(await page.textContent('[data-summary]')) && (await page.getAttribute('[data-grid] li >> nth=0', 'data-turn')) === '90', 'rotate: single pages');
const angles = async () => (await PDFDocument.load((await grab(() => page.click('[data-convert]'))).data)).getPages().map((p) => p.getRotation().angle).join();
check((await angles()) === '90,180,90', 'rotate: only the chosen pages turn; existing rotation is kept');
await page.click('[data-reset]');
check(await page.isDisabled('[data-convert]'), 'rotate: reset');
await page.click('[data-turn-all="-90"]');
check((await angles()) === '270,270,0', 'rotate: all pages left 90°');
await page.click('[data-reset]');
await page.click('[data-turn-all="180"]');
const flipped = await grab(() => page.click('[data-convert]'));
check((await PDFDocument.load(flipped.data)).getPages().map((p) => p.getRotation().angle).join() === '180,180,270' && flipped.name === 'scan-rotated.pdf' && (await read(flipped.data)).pages[0].text.includes('PAGE-1'), 'rotate: all pages 180°, text still selectable');
await page.screenshot({ path: 'pdf-rotate.png', fullPage: true });

// ---------- Protect ----------
const password = '-Naija pass é 2026!';
await open('protect-pdf');
await pick([file('payslip.pdf', secret)]);
const hint = () => page.textContent('[data-password-hint]');
await page.fill('[data-password]', 'abc');
check(/at least 6/.test(await hint()) && (await page.isDisabled('[data-convert]')), 'protect: short password refused');
await page.fill('[data-password]', password);
await page.fill('[data-confirm]', `${password}x`);
check(/do not match/.test(await hint()) && (await page.isDisabled('[data-convert]')), 'protect: mismatch refused');
await page.fill('[data-confirm]', password);
await page.check('[data-reveal]');
check((await page.getAttribute('[data-password]', 'type')) === 'text', 'protect: show password');
const sentBefore = sent.length;
await page.click('[data-convert]');
check(/AES-256/.test(await (async () => { await page.waitForSelector('[data-status][data-kind="success"]', { timeout: 90000 }); return message(); })()), 'protect: finishes and passes its own check', await message());
const locked = await grab(() => page.click('[data-result] a'));
const lockedText = locked.data.toString('latin1');
check(locked.name === 'payslip-protected.pdf' && /\/CFM\s*\/AESV3/.test(lockedText) && /\/R 6\b/.test(lockedText) && /\/V 5\b/.test(lockedText), 'protect: AES-256 (V5, R6)');
check(!contains(lockedText, 'TOPSECRET123') && !contains(lockedText, 'TITLESECRET789') && !lockedText.includes(password), 'protect: content and password are not readable in the file');
const refused = async (guess) => read(locked.data, guess).then(() => false, (e) => e.name === 'PasswordException');
check((await refused(undefined)) && (await refused('')) && (await refused('wrong-password')) && (await refused(password.slice(1))), 'protect: will not open without the exact password');
const unlocked = await read(locked.data, password);
check(unlocked.pages.length === 2 && unlocked.pages[0].text.includes('TOPSECRET123'), 'protect: opens with the password, content intact');
const state = await page.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, url: location.href, a: document.querySelector('[data-password]').value, b: document.querySelector('[data-confirm]').value, type: document.querySelector('[data-password]').type }));
check(!state.includes('Naija') && state.includes('"a":""') && state.includes('"b":""') && state.includes('"type":"password"'), 'protect: password is cleared and never stored');
// Only the site's own files and the in-memory download address are allowed.
// (edge:// addresses are the browser's own download pop-up, not network traffic.)
const allowed = [`GET ${BASE}/`, `GET blob:${BASE}/`, 'GET edge://'];
const others = sent.slice(sentBefore).filter((r) => !allowed.some((start) => r.startsWith(start)));
check(others.length === 0 && !sent.some((r) => /naija/i.test(decodeURIComponent(r))), 'protect: password never appears in a request', others.join(' '));
await pick([file('again.pdf', locked.data)]);
await page.fill('[data-password]', 'another-password');
await page.fill('[data-confirm]', 'another-password');
await page.click('[data-convert]');
await page.waitForSelector('[data-status][data-kind="error"]');
check(/already password protected/.test(await message()) && (await page.locator('[data-result] a').count()) === 0, 'protect: an already protected file is explained', await message());
await pick([file('bad.pdf', 'not a pdf')]);
await page.fill('[data-password]', 'another-password');
await page.fill('[data-confirm]', 'another-password');
await page.click('[data-convert]');
await page.waitForSelector('[data-status][data-kind="error"]:has-text("could not be encrypted")');
check(true, 'protect: damaged file explained');
await open('split-pdf');
await pick([file('locked.pdf', locked.data)]);
await page.waitForSelector('[data-status][data-kind="error"]');
check(/password protected/.test(await message()), 'split: protected input explained');

// ---------- Phone ----------
await page.setViewportSize({ width: 360, height: 780 });
const wide = [];
for (const slug of ['edit-pdf', 'split-pdf', 'rotate-pdf', 'protect-pdf']) {
  await open(slug);
  await pick([file('p.pdf', bookBytes)]);
  await page.waitForTimeout(900);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 0) wide.push(`${slug}: ${over}px`);
  await page.screenshot({ path: `pdf-phone-${slug}.png`, fullPage: true });
  if (slug === 'edit-pdf') {
    await tool('draw');
    await drag([20, 60], [120, 90]);
    check((await count()) === '1 change in this document', 'phone: drawing works at phone width');
    check((await page.evaluate(() => getComputedStyle(document.querySelector('[data-overlay]')).touchAction)) === 'none', 'phone: drawing does not scroll the page');
  }
}
check(wide.length === 0, 'new tools fit a phone screen', wide.join(' '));

check(errors.length === 0, 'no script errors', errors.join(' | '));
check(outside.length === 0, 'privacy: no requests to other websites', outside.join(' '));
check(sent.every((r) => r.startsWith('GET ') || r.startsWith('GET blob:')), 'privacy: no uploads (only GET requests)');
console.log(`${failures} failure(s)`);
await browser.close();
process.exitCode = failures ? 1 : 0;
