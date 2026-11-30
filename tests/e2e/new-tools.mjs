// Checks the PDF size targets, the KB and passport resizers, HEIC conversion and
// the homepage dropzone that detects file types.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BASE, launchBrowser, useOutputFolder } from './helpers.mjs';

const require = createRequire(import.meta.url);
const JSZip = require('jszip');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const { Document, Packer, Paragraph } = require('docx');
const fixture = (name) => readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)));
useOutputFolder();

const browser = await launchBrowser();
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
const outside = [];
const uploads = [];
page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
context.on('request', (r) => {
  if (/^(https?|wss?):/.test(r.url()) && !r.url().startsWith(`${BASE}/`)) outside.push(r.url());
  if (r.method() !== 'GET') uploads.push(`${r.method()} ${r.url()}`);
});
let failures = 0;
const check = (ok, label, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} ${extra}`); };
const ready = () => page.waitForSelector('[data-tool][data-ready="true"]');
const open = async (slug) => { await page.goto(`${BASE}/${slug}`); await ready(); };
const file = (name, buffer, mimeType = '') => ({ name, mimeType, buffer: Buffer.from(buffer) });
const pick = (files) => page.setInputFiles('[data-dropzone] input', files);
const finished = async () => {
  await page.waitForSelector('[data-status][data-kind="success"], [data-status][data-kind="error"]', { timeout: 180000 });
  return page.textContent('[data-status]');
};
const download = async (selector) => {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  return { name: d.suggestedFilename(), data: readFileSync(await d.path()) };
};
/** Size of an image and the color near its corners. */
const inspect = (buffer) => page.evaluate(async (b64) => {
  const bitmap = await createImageBitmap(await (await fetch(`data:application/octet-stream;base64,${b64}`)).blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const x = canvas.getContext('2d');
  x.drawImage(bitmap, 0, 0);
  const at = (px, py) => [...x.getImageData(px, py, 1, 1).data].slice(0, 3);
  return { w: bitmap.width, h: bitmap.height, topLeft: at(3, 3), topRight: at(bitmap.width - 4, 3), bottomLeft: at(3, bitmap.height - 4), bottomRight: at(bitmap.width - 4, bitmap.height - 4) };
}, buffer.toString('base64'));
const isRed = (c) => c[0] > 170 && c[1] < 100 && c[2] < 100;
const isBlue = (c) => c[2] > 140 && c[0] < 100;
const isWhite = (c) => c.every((v) => v > 245);
/** Draws a test picture in the browser. "noise" makes it hard to compress. */
const picture = async ({ w, h, type = 'image/jpeg', noise = 0, halves = false, transparent = false }) => Buffer.from(await page.evaluate(async (o) => {
  const canvas = new OffscreenCanvas(o.w, o.h);
  const x = canvas.getContext('2d');
  if (o.halves) {
    x.fillStyle = '#e01010'; x.fillRect(0, 0, o.w / 2, o.h);
    x.fillStyle = '#1020d0'; x.fillRect(o.w / 2, 0, o.w / 2, o.h);
  } else if (!o.transparent) {
    const gradient = x.createLinearGradient(0, 0, o.w, o.h);
    gradient.addColorStop(0, '#204080'); gradient.addColorStop(1, '#e0a030');
    x.fillStyle = gradient; x.fillRect(0, 0, o.w, o.h);
  }
  if (o.noise) {
    const data = x.getImageData(0, 0, o.w, o.h);
    let seed = 7;
    for (let i = 0; i < data.data.length; i += 4) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      const n = ((seed >> 16) % (o.noise * 2)) - o.noise;
      data.data[i] += n; data.data[i + 1] += n; data.data[i + 2] += n;
    }
    x.putImageData(data, 0, 0);
  }
  return [...new Uint8Array(await (await canvas.convertToBlob({ type: o.type, quality: 0.95 })).arrayBuffer())];
}, { w, h, type, noise, halves, transparent }));

await page.goto(BASE);

// ---------- Compress PDF ----------
const photo = await picture({ w: 1240, h: 1754, noise: 28 });
async function photoPdf(pages) {
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(photo);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= pages; n++) {
    const p = doc.addPage([595, 842]);
    p.drawImage(image, { x: 0, y: 0, width: 595, height: 842 });
    p.drawText(`Page ${n}`, { x: 40, y: 780, size: 28, font });
  }
  return Buffer.from(await doc.save());
}
const scan = await photoPdf(2);
const results = {};
for (const kb of [100, 200]) {
  await open(`compress-pdf-to-${kb}kb`);
  await pick([file('scan.pdf', scan, 'application/pdf')]);
  await page.click('[data-convert]');
  const message = await finished();
  const out = await download('[data-result] a');
  const doc = await PDFDocument.load(out.data);
  results[kb] = { size: out.data.length, dpi: Number(message.match(/at (\d+) DPI/)?.[1]) };
  check(scan.length > kb * 1000 && out.data.length <= kb * 1000, `compress ${kb}KB: real result is under the target`, `${scan.length} -> ${out.data.length} bytes`);
  check(out.name === `scan-under-${kb}kb.pdf` && doc.getPageCount() === 2 && Math.round(doc.getPage(0).getWidth()) === 595 && Math.round(doc.getPage(0).getHeight()) === 842, `compress ${kb}KB: keeps page count and page size`);
  check(/text cannot be selected/.test(message), `compress ${kb}KB: warns that pages became images`, message);
}
check(results[200].size > results[100].size && results[200].dpi >= results[100].dpi, 'compress: the 200KB result keeps more detail', JSON.stringify(results));

// The compressed pages must not be blank.
await open('pdf-to-jpg');
await open('compress-pdf-to-100kb');
await pick([file('scan.pdf', scan, 'application/pdf')]);
await page.click('[data-convert]');
await finished();
const compressed = await download('[data-result] a');
await open('pdf-to-jpg');
await pick([file('c.pdf', compressed.data, 'application/pdf')]);
await page.click('[data-convert]');
await finished();
const firstPage = await inspect((await download('[data-grid] a >> nth=0')).data);
check(!isWhite(firstPage.bottomLeft) && !isWhite(firstPage.bottomRight), 'compress: output pages still show the picture', JSON.stringify(firstPage));

await open('compress-pdf-to-100kb');
await pick([file('small.pdf', await (async () => { const d = await PDFDocument.create(); d.addPage(); return d.save(); })())]);
await page.click('[data-convert]');
check(/already under 100KB/.test(await finished()) && (await page.locator('[data-result] a').count()) === 0, 'compress: a small PDF is left alone');

// Many tiny objects: a compact re-save is enough, so the text must stay as text.
const wordy = await PDFDocument.create();
const wordyFont = await wordy.embedFont(StandardFonts.Helvetica);
for (let n = 0; n < 300; n++) wordy.addPage([200, 200]).drawText('Hello', { x: 20, y: 100, font: wordyFont });
const loose = Buffer.from(await wordy.save({ useObjectStreams: false }));
await open('compress-pdf-to-100kb');
await pick([file('wordy.pdf', loose)]);
await page.click('[data-convert]');
const lossless = await finished();
const losslessOut = await download('[data-result] a');
check(loose.length > 100000 && losslessOut.data.length <= 100000 && /without lowering quality/.test(lossless), 'compress: lossless re-save is used first, even for 300 pages', `${loose.length} -> ${losslessOut.data.length}`);

await open('compress-pdf-to-100kb');
await pick([file('long.pdf', await photoPdf(45))]);
await page.click('[data-convert]');
const unreachable = await finished();
const stillOver = await page.locator('[data-result] a').textContent();
const best = await download('[data-result] a');
check(/Could not get this PDF under 100KB/.test(unreachable) && /still over 100KB/.test(stillOver) && best.data.length > 100000 && !/under-100kb/.test(best.name), 'compress: an unreachable target is reported, never claimed', `${best.data.length} bytes, ${best.name}`);
check((await page.getAttribute('[data-selected] [data-pill]', 'data-state')) === 'failed', 'compress: missed target shows Failed');

await pick([file('many.pdf', await photoPdf(61))]);
await page.click('[data-convert]');
await page.waitForSelector('[data-status]:has-text("The limit for this tool is 60")', { timeout: 60000 });
check(true, 'compress: page limit explained');
await pick([file('bad.pdf', 'not a pdf'.repeat(20000))]);
await page.click('[data-convert]');
await page.waitForSelector('[data-status]:has-text("could not be read")');
check(true, 'compress: damaged file explained');

// ---------- Resize to KB ----------
const big = await picture({ w: 2400, h: 1600, noise: 40 });
const exif = Buffer.concat([Buffer.from([0xff, 0xe1, 0, 26]), Buffer.from('Exif\0\0SECRET-GPS-MARKER\0')]);
const tagged = Buffer.concat([big.subarray(0, 2), exif, big.subarray(2)]);
const seeThrough = await picture({ w: 300, h: 200, type: 'image/png', transparent: true });
await open('resize-image-to-50kb');
check((await page.inputValue('[data-target]')) === '50', 'resize: 50KB is the default');
await pick([file('big.jpg', tagged, 'image/jpeg'), file('clear.png', seeThrough, 'image/png'), file('bad.png', 'x', 'image/png')]);
for (const kb of [50, 20, 100]) {
  await page.selectOption('[data-target]', String(kb));
  await page.click('[data-convert]');
  await page.waitForSelector('[data-zip]:visible', { timeout: 60000 });
  const zip = await JSZip.loadAsync((await download('[data-zip]')).data);
  const out = await zip.file(`big-${kb}kb.jpg`).async('nodebuffer');
  const info = await inspect(out);
  check(big.length > 100000 && out.length <= kb * 1000 && out.length > kb * 1000 * 0.6, `resize ${kb}KB: at or under the limit, without wasting it`, `${big.length} -> ${out.length} bytes, ${info.w}x${info.h}`);
  check(Math.abs(info.w / info.h - 1.5) < 0.02 && !out.includes('SECRET-GPS-MARKER'), `resize ${kb}KB: keeps shape and removes EXIF`);
  if (kb === 50) {
    const white = await inspect(await zip.file('clear-50kb.jpg').async('nodebuffer'));
    check(white.w === 300 && isWhite(white.topLeft), 'resize: small PNG keeps its size, transparency turns white');
  }
}
check(/2 file\(s\) ready\. 1 failed/.test(await finished()), 'resize: a damaged image is reported');

// ---------- Passport photo ----------
const jpegDpi = (b) => [b[13], b.readUInt16BE(14), b.readUInt16BE(16)].join();
const halves = await picture({ w: 1600, h: 900, halves: true });
await open('passport-photo-resizer');
await pick([file('face.jpg', halves, 'image/jpeg')]);
await page.waitForSelector('[data-editor]:visible');
const make = async () => {
  await page.click('[data-convert]');
  const message = await finished();
  return { message, ...(await download('[data-result] a')) };
};
for (const [preset, w, h] of [['2x2in', 600, 600], ['35x45mm', 413, 531]]) {
  await page.selectOption('[data-preset]', preset);
  const out = await make();
  const info = await inspect(out.data);
  check(info.w === w && info.h === h && out.name === `face-${preset}.jpg`, `passport ${preset}: exact pixel size`, `${info.w}x${info.h}`);
  check(jpegDpi(out.data) === '1,300,300', `passport ${preset}: saved at 300 DPI`, jpegDpi(out.data));
}
await page.selectOption('[data-preset]', '2x2in');
// Zoom in so that the square crop fits inside one colored half.
await page.fill('[data-zoom]', '200');
await page.fill('[data-pan-x]', '0');
const left = await inspect((await make()).data);
await page.fill('[data-pan-x]', '100');
const right = await inspect((await make()).data);
check(isRed(left.topLeft) && isRed(left.topRight) && isBlue(right.topLeft) && isBlue(right.topRight), 'passport: position sliders move the crop');
const box = await page.locator('[data-crop-preview]').boundingBox();
// The picture should follow the pointer by the same distance, fast or slow.
const crop = (900 / 2); // Zoom 200% keeps a 450 px square of the 1600 x 900 photo.
const expected = 50 - ((60 * crop) / box.width / (1600 - crop)) * 100;
for (const [label, steps] of [['quick', 3], ['slow, one pixel at a time', 60]]) {
  await page.fill('[data-pan-x]', '50');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps });
  await page.mouse.up();
  const moved = Number(await page.inputValue('[data-pan-x]'));
  check(Math.abs(moved - expected) < 0.6, `passport: ${label} drag moves the crop with the pointer`, `${moved.toFixed(2)}, expected ${expected.toFixed(2)}`);
}
await page.fill('[data-zoom]', '300');
check(/may look soft/.test(await page.textContent('[data-size-note]')), 'passport: warns when the photo is enlarged');
await page.fill('[data-zoom]', '100');
await pick([file('detail.jpg', await picture({ w: 1500, h: 1500, noise: 45 }), 'image/jpeg')]);
await page.waitForSelector('[data-selected]:has-text("detail.jpg")');
for (const kb of [100, 50]) {
  await page.selectOption('[data-target]', String(kb));
  const out = await make();
  const info = await inspect(out.data);
  check(out.data.length <= kb * 1000 && info.w === 600 && info.h === 600, `passport: fits ${kb}KB without changing pixel size`, `${out.data.length} bytes`);
}
await page.selectOption('[data-target]', '20');
await page.click('[data-convert]');
const tight = await finished();
if (/Done/.test(tight)) {
  const out = await download('[data-result] a');
  check(out.data.length <= 20000, 'passport: 20KB result is within the limit', `${out.data.length} bytes`);
} else {
  check(/cannot fit in 20KB/.test(tight) && (await page.locator('[data-result] a').count()) === 0, 'passport: says when 20KB is impossible');
}
await page.screenshot({ path: 'new-passport.png', fullPage: true });

// ---------- HEIC ----------
await open('heic-to-jpg');
const heics = ['sample', 'rotated', 'tiled', 'tenbit'].map((name) => file(`${name}.heic`, fixture(`${name}.heic`)));
await pick([...heics, file('broken.heic', 'not really a photo'), file('a.jpg', halves, 'image/jpeg')]);
check(/Skipped 1/.test(await page.textContent('[data-status]')), 'heic: other formats skipped');
await page.click('[data-convert]');
await page.waitForSelector('[data-status]:has-text("ready"), [data-status]:has-text("Converted")', { timeout: 180000 });
const states = await page.$$eval('[data-list] li', (rows) => rows.map((row) => `${row.querySelector('.file-name').textContent}=${row.querySelector('[data-pill]').dataset.state}`));
console.log(`      HEIC results: ${states.join(', ')}`);
const heicZip = await JSZip.loadAsync((await download('[data-zip]')).data);
const jpgOf = async (name) => (heicZip.file(`${name}.jpg`) ? heicZip.file(`${name}.jpg`).async('nodebuffer') : null);
for (const [name, w, h] of [['sample', 160, 120], ['tiled', 1280, 960]]) {
  const data = await jpgOf(name);
  const info = data && (await inspect(data));
  check(info && data[0] === 0xff && info.w === w && info.h === h && isRed(info.topLeft) && isBlue(info.bottomRight), `heic: ${name} photo converts correctly`, JSON.stringify(info));
}
const turned = await jpgOf('rotated');
const turnedInfo = turned && (await inspect(turned));
check(turnedInfo && turnedInfo.w === 120 && turnedInfo.h === 160 && isRed(turnedInfo.topRight), 'heic: rotated photo comes out upright', JSON.stringify(turnedInfo));
check(fixture('rotated.heic').includes('SECRET-CAMERA-MARKER') && turned && !turned.includes('SECRET-CAMERA-MARKER'), 'heic: metadata is not copied');
check(states.includes('broken.heic=failed'), 'heic: damaged file reported');
await page.selectOption('[data-format]', 'image/png');
await page.click('[data-convert]');
await page.waitForSelector('[data-list] a[download$=".png"] >> nth=0', { timeout: 180000 });
const asPng = await download('[data-list] a[download="sample.png"]');
check(asPng.data.subarray(1, 4).toString() === 'PNG' && (await page.isDisabled('[data-quality]')), 'heic: PNG output');

// Regression: heic2any's shared worker used to freeze after a 10-bit photo, so
// every later conversion on the page hung. Convert the whole batch repeatedly.
const rowStates = () => page.$$eval('[data-list] li [data-pill]', (nodes) => nodes.map((n) => n.dataset.state).join());
for (const format of ['image/png', 'image/jpeg', 'image/png']) {
  await page.selectOption('[data-format]', format);
  await page.click('[data-convert]');
  const done = await page.waitForSelector('[data-status]:has-text("ready")', { timeout: 60000 }).then(() => true, () => false);
  const now = await rowStates();
  check(done && now === 'done,done,done,done,failed', `heic: repeat run to ${format.slice(6)} still converts every good photo`, now);
  if (!done) break;
}

// ---------- Homepage dropzone ----------
const home = async () => { await page.goto(BASE); await page.waitForSelector('#smart-drop[data-ready="true"]'); };
const smartPick = (files) => page.setInputFiles('#smart-drop input', files);
const pills = async () => {
  await page.waitForSelector('[data-smart-panel]:visible');
  return page.$$eval('[data-smart-actions] a', (links) => links.map((a) => a.getAttribute('href')));
};
const waiting = () => page.evaluate(() => new Promise((resolve) => {
  const request = indexedDB.open('file-handoff', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('pending');
  request.onsuccess = () => {
    const count = request.result.transaction('pending').objectStore('pending').count();
    count.onsuccess = () => { request.result.close(); resolve(count.result); };
  };
}));
const choose = async (slug) => { await page.click(`[data-smart-actions] a[href="/${slug}"]`); await page.waitForURL(`${BASE}/${slug}`); await ready(); };

// A real drag-and-drop event, not just the file picker.
await home();
const dropped = await picture({ w: 80, h: 60, type: 'image/png' });
const transfer = await page.evaluateHandle((bytes) => {
  const data = new DataTransfer();
  data.items.add(new File([new Uint8Array(bytes)], 'dragged.png', { type: 'image/png' }));
  return data;
}, [...dropped]);
await page.dispatchEvent('#smart-drop [data-dropzone]', 'dragover', { dataTransfer: transfer });
await page.dispatchEvent('#smart-drop [data-dropzone]', 'drop', { dataTransfer: transfer });
check((await pills()).includes('/png-to-jpg') && /Detected: PNG image/.test(await page.textContent('[data-smart-summary]')), 'smart drop: dragged PNG is detected');
check(page.url() === `${BASE}/`, 'smart drop: dropping does not leave the page');
await page.screenshot({ path: 'new-smart-drop.png' });
await choose('png-to-jpg');
await page.waitForSelector('[data-list] li');
check(/dragged\.png/.test(await page.textContent('[data-list]')), 'smart drop: one click opens the tool with the file loaded');
check((await waiting()) === 0, 'smart drop: the stored copy is deleted');
await open('png-to-jpg');
await page.waitForTimeout(500);
check((await page.locator('[data-list] li').count()) === 0, 'smart drop: a later visit does not get the file again');

const onePdf = await photoPdf(1);
await home();
await smartPick([file('a.pdf', onePdf, 'application/pdf'), file('b.pdf', onePdf, 'application/pdf')]);
check(JSON.stringify(await pills()) === '["/merge-pdf"]', 'smart drop: two PDFs offer Merge only');
await choose('merge-pdf');
await page.waitForSelector('[data-list] li >> nth=1');
check((await page.locator('[data-list] li').count()) === 2, 'smart drop: both PDFs arrive');

const docx = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Hello from the homepage')] }] }));
for (const [label, upload, slug, arrived] of [
  ['PDF', file('one.pdf', onePdf), 'compress-pdf-to-100kb', '[data-selected]:has-text("one.pdf")'],
  ['HEIC', file('IMG_1.HEIC', fixture('sample.heic')), 'heic-to-jpg', '[data-list]:has-text("IMG_1.HEIC")'],
  ['Word', file('letter.docx', docx), 'word-to-pdf', '[data-convert]:enabled'],
  ['photo', file('me.jpg', halves, 'image/jpeg'), 'passport-photo-resizer', '[data-editor]:visible'],
  ['video', file('clip.mov', Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from('ftypqt  '), Buffer.alloc(64)])), 'mp4-to-mp3', '[data-selected]:has-text("clip.mov")'],
]) {
  await home();
  await smartPick([upload]);
  await pills();
  await choose(slug);
  const ok = await page.waitForSelector(arrived, { timeout: 30000 }).then(() => true, () => false);
  check(ok, `smart drop: ${label} is handed to ${slug}`);
}

await home();
await smartPick([file('notes.txt', 'hello')]);
await page.waitForSelector('[data-status]:visible');
check((await pills()).length === 0 && /not supported/.test(await page.textContent('[data-status]')), 'smart drop: unsupported file explained');
await smartPick([file('a.pdf', onePdf), file('b.jpg', halves, 'image/jpeg')]);
await page.waitForSelector('[data-status]:has-text("Drop one type")');
check(true, 'smart drop: mixed types explained');
await smartPick([file('wrong-name.png', halves)]);
await page.waitForSelector('[data-smart-summary]:has-text("JPG image")');
check((await pills()).includes('/jpg-to-webp'), 'smart drop: contents win over the file name');
await page.click('[data-smart-clear]');
check(!(await page.isVisible('[data-smart-panel]')), 'smart drop: clear');
await page.setViewportSize({ width: 360, height: 760 });
await smartPick([file('a-very-long-file-name-from-a-phone-camera-2026.jpg', halves, 'image/jpeg')]);
await pills();
check((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'smart drop: fits a phone screen');
await page.screenshot({ path: 'new-smart-drop-phone.png', fullPage: true });
const wide = [];
for (const slug of ['compress-pdf-to-100kb', 'resize-image-to-50kb', 'passport-photo-resizer', 'heic-to-jpg']) {
  await open(slug);
  if (slug === 'passport-photo-resizer') { await pick([file('f.jpg', halves, 'image/jpeg')]); await page.waitForSelector('[data-editor]:visible'); }
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 0) wide.push(`${slug}: ${over}px`);
}
check(wide.length === 0, 'new tool pages fit a phone screen', wide.join(' '));

check(errors.length === 0, 'no script errors', errors.join(' | '));
check(outside.length === 0, 'privacy: no requests to other websites', outside.join(' '));
check(uploads.length === 0, 'privacy: no uploads (only GET requests)', uploads.join(' '));
console.log(`${failures} failure(s)`);
await browser.close();
process.exitCode = failures ? 1 : 0;
