// Runs every converter in a real browser with generated files and checks the output.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { BASE, launchBrowser, useOutputFolder } from './helpers.mjs';

const require = createRequire(import.meta.url);
const JSZip = require('jszip');
const { PDFDocument, StandardFonts } = require('pdf-lib');
useOutputFolder();

const browser = await launchBrowser();
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const problems = [];
const external = [];
const nonGet = [];
page.on('pageerror', (e) => problems.push(`pageerror ${page.url()}: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') problems.push(`console ${page.url()}: ${m.text()}`); });
context.on('request', (r) => {
  const url = r.url();
  if (/^(https?|wss?):/.test(url) && !url.startsWith(BASE + '/')) external.push(url);
  if (r.method() !== 'GET') nonGet.push(`${r.method()} ${url}`);
});

let failures = 0;
const check = (ok, label, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} ${extra}`); };
const open = async (slug) => {
  await page.goto(`${BASE}/${slug}`);
  await page.waitForSelector('[data-tool][data-ready="true"]');
};
const file = (name, mimeType, buffer) => ({ name, mimeType, buffer: Buffer.from(buffer) });
const pick = (files) => page.setInputFiles('[data-dropzone] input', files);
const statusText = async (timeout = 180000) => {
  await page.waitForSelector('[data-status]:not([hidden])', { timeout });
  return page.textContent('[data-status]');
};
const download = async (click) => {
  const [d] = await Promise.all([page.waitForEvent('download'), click()]);
  return { name: d.suggestedFilename(), data: readFileSync(await d.path()) };
};
const imageInfo = (buffer) => page.evaluate(async (b64) => {
  const blob = await (await fetch(`data:application/octet-stream;base64,${b64}`)).blob();
  const bmp = await createImageBitmap(blob);
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  const x = c.getContext('2d');
  x.drawImage(bmp, 0, 0);
  return { w: bmp.width, h: bmp.height, corner: [...x.getImageData(0, 0, 1, 1).data] };
}, Buffer.from(buffer).toString('base64'));
const makeImage = async (type, w, h, transparent) => Buffer.from(await page.evaluate(async ([type, w, h, transparent]) => {
  const c = new OffscreenCanvas(w, h);
  const x = c.getContext('2d');
  if (!transparent) { x.fillStyle = '#246'; x.fillRect(0, 0, w, h); }
  x.fillStyle = '#e33'; x.fillRect(w / 4, h / 4, w / 2, h / 2);
  const blob = await c.convertToBlob({ type, quality: 0.9 });
  return [...new Uint8Array(await blob.arrayBuffer())];
}, [type, w, h, transparent]));

/** Adds an EXIF block with Orientation=6 (rotate 90 degrees) and a marker string. */
function addExif(jpeg) {
  const tiff = Buffer.from([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]);
  const body = Buffer.concat([Buffer.from('Exif\0\0'), tiff, Buffer.from('SECRET-GPS-MARKER')]);
  const head = Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255]);
  return Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]);
}
const leaks = (buf) => buf.includes('SECRET-GPS-MARKER') || buf.includes('Exif\0\0');

// ---- Homepage ----
await page.goto(BASE);
check((await page.locator('[data-search]:visible').count()) === 22, 'home: 22 tool cards');
await page.fill('#tool-search', 'mp3');
check((await page.locator('[data-search]:visible').count()) === 1, 'home: search "mp3" shows 1');
check((await page.locator('[data-category]:visible').count()) === 1, 'home: empty categories hidden');
await page.fill('#tool-search', 'zzzz');
check(await page.isVisible('#no-results'), 'home: no-results message');
await page.fill('#tool-search', '');
const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
await page.click('#theme-toggle');
await page.reload();
check((await page.evaluate(() => document.documentElement.classList.contains('dark'))) !== wasDark, 'theme persists after reload');
check((await page.locator('#ad-top-banner').count()) === 1 && (await page.locator('#ad-sidebar').count()) === 1, 'ad placeholders present');
await page.screenshot({ path: 'home-dark.png' });
await page.click('#theme-toggle');

// ---- Image converter ----
await open('image-converter');
const jpg = addExif(await makeImage('image/jpeg', 120, 80, false));
const png = await makeImage('image/png', 64, 64, true);
check(leaks(jpg), 'fixture JPG really contains EXIF');
await pick([file('photo.jpg', 'image/jpeg', jpg), file('photo.png', 'image/png', png), file('broken.png', 'image/png', 'nope'), file('notes.txt', 'text/plain', 'x')]);
check(/Skipped 1/.test(await statusText()), 'image: non-image skipped');
await page.click('[data-convert]');
await page.waitForSelector('[data-zip]:visible');
check(/2 image.*1 failed/.test(await statusText()), 'image: broken file reported, others converted', await statusText());
const zipped = await download(() => page.click('[data-zip]'));
const zip = await JSZip.loadAsync(zipped.data);
const names = Object.keys(zip.files).sort();
check(JSON.stringify(names) === JSON.stringify(['photo (2).jpg', 'photo.jpg']), 'image: ZIP has unique names', JSON.stringify(names));
const outJpg = await zip.file('photo.jpg').async('nodebuffer');
check(!leaks(outJpg), 'image: EXIF stripped');
const rotated = await imageInfo(outJpg);
check(rotated.w === 80 && rotated.h === 120, 'image: EXIF rotation applied', `${rotated.w}x${rotated.h}`);
const white = await imageInfo(await zip.file('photo (2).jpg').async('nodebuffer'));
check(white.corner.slice(0, 3).every((v) => v > 250), 'image: transparency becomes white in JPG');

for (const [slug, ext, magic, input] of [
  ['webp-to-png', 'png', (b) => b.subarray(1, 4).toString() === 'PNG', ['a.webp', 'image/webp', await makeImage('image/webp', 40, 30, true)]],
  ['jpg-to-webp', 'webp', (b) => b.subarray(8, 12).toString() === 'WEBP', ['a.jpg', 'image/jpeg', jpg]],
  ['png-to-jpg', 'jpg', (b) => b[0] === 0xff && b[1] === 0xd8, ['a.png', 'image/png', png]],
]) {
  await open(slug);
  await pick([file(...input)]);
  await page.click('[data-convert]');
  await page.waitForSelector('[data-list] a[download]');
  const out = await download(() => page.click('[data-list] a[download]'));
  check(out.name === `a.${ext}` && magic(out.data) && !leaks(out.data), `${slug}: preset output works`, out.name);
  if (slug === 'webp-to-png') {
    check((await imageInfo(out.data)).corner[3] === 0, 'webp-to-png: keeps transparency');
    check(await page.isDisabled('[data-quality]'), 'webp-to-png: quality disabled for PNG');
  }
}
await open('image-converter');
await page.selectOption('[data-format]', 'image/jpeg');
const noisy = Buffer.from(await page.evaluate(async () => {
  const c = new OffscreenCanvas(300, 300); const x = c.getContext('2d');
  const d = x.createImageData(300, 300);
  for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : (i * 7919) % 256;
  x.putImageData(d, 0, 0);
  return [...new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())];
}));
await pick([file('n.png', 'image/png', noisy)]);
const sizes = [];
for (const q of ['10', '100']) {
  await page.fill('[data-quality]', q);
  await page.click('[data-convert]');
  await page.waitForSelector('[data-list] a[download]');
  sizes.push((await download(() => page.click('[data-list] a[download]'))).data.length);
}
check(sizes[0] < sizes[1], 'image: quality slider changes size', sizes.join(' < '));

// ---- Merge PDF ----
async function makePdf(count, width) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < count; i++) doc.addPage([width, 400]).drawText(`Page ${i + 1}`, { x: 30, y: 300, size: 40, font });
  return Buffer.from(await doc.save());
}
const pdfA = await makePdf(2, 300);
const pdfB = await makePdf(3, 500);
await open('merge-pdf');
await pick([file('a.pdf', 'application/pdf', pdfA)]);
check(await page.isDisabled('[data-convert]'), 'merge: needs two files');
await pick([file('b.pdf', 'application/pdf', pdfB)]);
await page.click('button[aria-label="Move b.pdf up"]');
const merged = await download(() => page.click('[data-convert]'));
const widths = (await PDFDocument.load(merged.data)).getPages().map((p) => p.getWidth());
check(JSON.stringify(widths) === '[500,500,500,300,300]', 'merge: pages merged in chosen order', JSON.stringify(widths));
await pick([file('bad.pdf', 'application/pdf', 'not a pdf')]);
await page.click('[data-convert]');
await page.waitForSelector('[data-status][data-kind="error"]');
check(/bad\.pdf/.test(await statusText()), 'merge: damaged file named in error', await statusText());
check(await page.isEnabled('[data-convert]'), 'merge: controls recover after error');

// ---- Images to PDF ----
await open('images-to-pdf');
await pick([file('photo.jpg', 'image/jpeg', jpg), file('g.png', 'image/png', png)]);
let out = await download(() => page.click('[data-convert]'));
let doc = await PDFDocument.load(out.data);
const first = doc.getPage(0).getSize();
check(doc.getPageCount() === 2 && first.width === 60 && first.height === 90, 'images-to-pdf: fit pages, rotation applied', JSON.stringify(first));
check(!leaks(out.data), 'images-to-pdf: no EXIF inside PDF');
await page.selectOption('[data-page-size]', 'a4');
out = await download(() => page.click('[data-convert]'));
doc = await PDFDocument.load(out.data);
check(Math.round(doc.getPage(0).getWidth()) === 595, 'images-to-pdf: A4 pages');

// ---- PDF to JPG ----
await open('pdf-to-jpg');
await pick([file('doc.pdf', 'application/pdf', pdfB)]);
await page.click('[data-convert]');
await page.waitForSelector('[data-zip]:visible', { timeout: 60000 });
const pageZip = await JSZip.loadAsync((await download(() => page.click('[data-zip]'))).data);
check(Object.keys(pageZip.files).length === 3, 'pdf-to-jpg: 3 pages in ZIP', Object.keys(pageZip.files).join(', '));
const rendered = await imageInfo(await pageZip.file('doc-page-001.jpg').async('nodebuffer'));
check(rendered.w === 1000 && rendered.h === 800 && rendered.corner[0] > 250, 'pdf-to-jpg: 144 DPI size, white background', `${rendered.w}x${rendered.h}`);
await page.screenshot({ path: 'pdf-to-jpg.png', fullPage: true });
await page.click('[data-clear]');
await pick([file('bad.pdf', 'application/pdf', 'not a pdf')]);
await page.click('[data-convert]');
await page.waitForSelector('[data-status][data-kind="error"]');
check(/could not be read/.test(await statusText()), 'pdf-to-jpg: damaged file message');

await (await import('./documents.mjs')).default({ page, open, pick, file, download, statusText, check, makeImage, JSZip, require, jpg, noisy });

// ---- Video and audio ----
/** Records a short WebM clip in the browser. Odd sizes exercise the H.264 scaling. */
async function record(withAudio, seconds) {
  return Buffer.from(await page.evaluate(async ([withAudio, seconds]) => {
    const canvas = document.createElement('canvas'); canvas.width = 321; canvas.height = 241;
    const x = canvas.getContext('2d');
    let n = 0;
    const timer = setInterval(() => { x.fillStyle = `hsl(${n++ * 9},80%,50%)`; x.fillRect(0, 0, 321, 241); }, 40);
    const stream = canvas.captureStream(25);
    let audio;
    if (withAudio) {
      audio = new AudioContext(); await audio.resume();
      const osc = audio.createOscillator(); const dest = audio.createMediaStreamDestination();
      osc.connect(dest); osc.start(); stream.addTrack(dest.stream.getAudioTracks()[0]);
    }
    const rec = new MediaRecorder(stream, { mimeType: withAudio ? 'video/webm;codecs=vp8,opus' : 'video/webm;codecs=vp8' });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.start();
    await new Promise((r) => setTimeout(r, seconds * 1000));
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    clearInterval(timer); await audio?.close();
    return [...new Uint8Array(await new Blob(chunks).arrayBuffer())];
  }, [withAudio, seconds]));
}
const mediaDone = async () => {
  await page.waitForSelector('[data-status][data-kind="success"], [data-status][data-kind="error"]', { timeout: 180000 });
  return statusText();
};

await open('video-converter');
const sab = await page.evaluate(() => typeof SharedArrayBuffer);
check((await page.isVisible('[data-compat]')) === (sab === 'undefined'), 'media: SharedArrayBuffer notice matches browser', `SharedArrayBuffer is ${sab}`);
const webm = await record(true, 2);
await pick([file('clip.webm', 'video/webm', webm)]);
await page.click('[data-convert]');
let message = await mediaDone();
check(/Done/.test(message), 'video: WebM converts to MP4', message);
const mp4 = await download(() => page.click('[data-result] a[download]'));
check(mp4.name === 'clip.mp4' && mp4.data.subarray(4, 8).toString() === 'ftyp', 'video: output is a real MP4', `${mp4.data.length} bytes`);
await page.waitForFunction(() => document.querySelector('[data-result] video')?.readyState >= 1);
const dims = await page.evaluate(() => { const v = document.querySelector('[data-result] video'); return `${v.videoWidth}x${v.videoHeight}`; });
check(dims === '320x240', 'video: plays, with even dimensions', dims);
await page.selectOption('[data-max-height]', '480');
await page.click('[data-convert]');
check(/Done/.test(await mediaDone()), 'video: second run reuses engine, 480p limit');

await open('mp4-to-mp3');
await pick([file('clip.mp4', 'video/mp4', mp4.data)]);
await page.click('[data-convert]');
message = await mediaDone();
check(/Done/.test(message), 'mp3: MP4 audio extracted', message);
const mp3 = await download(() => page.click('[data-result] a[download]'));
check(mp3.name === 'clip.mp3' && (mp3.data.subarray(0, 3).toString() === 'ID3' || mp3.data[0] === 0xff), 'mp3: output is a real MP3', `${mp3.data.length} bytes`);
await pick([file('silent.webm', 'video/webm', await record(false, 1))]);
await page.click('[data-convert]');
message = await mediaDone();
check(/no audio track/.test(message), 'mp3: video without sound explained', message);
await pick([file('junk.mp4', 'video/mp4', 'garbage')]);
await page.click('[data-convert]');
message = await mediaDone();
check(/could not be converted/.test(message), 'mp3: damaged file explained', message);
await pick([file('clip.mp4', 'video/mp4', mp4.data)]);
await page.click('[data-convert]');
check(/Done/.test(await mediaDone()), 'mp3: works again after failures');

await open('video-converter');
await pick([file('long.webm', 'video/webm', await record(true, 6))]);
await page.click('[data-convert]');
await page.waitForFunction(() => document.querySelector('[data-progress-label]')?.textContent === 'Converting', null, { timeout: 60000 });
await page.click('[data-cancel]');
await page.waitForSelector('[data-status]:not([hidden])');
check(/cancelled/.test(await statusText()) && (await page.isEnabled('[data-convert]')), 'video: cancel works', await statusText());
await page.click('[data-convert]');
check(/Done/.test(await mediaDone()), 'video: converts again after cancel');

const privacyRequests = { external: [...external], nonGet: [...nonGet] };
const expectedProblems = problems.splice(0);

// ---- Engine blocked: graceful message ----
await context.route('**/ffmpeg/manifest.json', (r) => r.abort());
await open('mp4-to-mp3');
await pick([file('clip.mp4', 'video/mp4', mp4.data)]);
await page.click('[data-convert]');
check(/could not start/.test(await mediaDone()), 'media: engine load failure explained');
await context.unroute('**/ffmpeg/manifest.json');
problems.splice(0);

// ---- Mobile layout and SEO on every page ----
await page.setViewportSize({ width: 360, height: 740 });
const slugs = ['', 'image-compressor', 'image-converter', 'webp-to-png', 'jpg-to-webp', 'png-to-jpg', 'resize-image-to-50kb', 'passport-photo-resizer', 'heic-to-jpg', 'compress-pdf-to-100kb', 'compress-pdf-to-200kb', 'edit-pdf', 'split-pdf', 'rotate-pdf', 'protect-pdf', 'merge-pdf', 'images-to-pdf', 'pdf-to-jpg', 'word-to-pdf', 'pdf-to-word', 'mp4-to-mp3', 'video-converter', 'usd-to-ngn-remote-salary-calculator'];
const titles = new Set(), descriptions = new Set();
for (const slug of slugs) {
  await page.goto(slug ? `${BASE}/${slug}` : BASE);
  if (slug) await page.waitForSelector('[data-tool][data-ready="true"]');
  const info = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    title: document.title,
    description: document.querySelector('meta[name=description]').content,
    canonical: document.querySelector('link[rel=canonical]').href,
    ld: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent),
    heading: document.querySelector('h1').textContent.trim(),
    questions: [...document.querySelectorAll('details summary')].map((n) => n.textContent.trim()),
    related: [...document.querySelectorAll('section[aria-labelledby=related] a')].map((n) => n.getAttribute('href')),
    h1: document.querySelectorAll('h1').length,
    faqs: document.querySelectorAll('details').length,
  }));
  titles.add(info.title); descriptions.add(info.description);
  const ok = info.overflow <= 0 && info.h1 === 1 && info.canonical === (slug ? `https://example.com/${slug}` : 'https://example.com/') &&
    (slug ? (() => { const [app, faq] = info.ld['@graph']; return app['@type'] === 'SoftwareApplication' && faq['@type'] === 'FAQPage' && info.faqs === 4 && app.name === info.heading && JSON.stringify(faq.mainEntity.map((q) => q.name)) === JSON.stringify(info.questions) && info.related.length >= 3 && info.related.every((h) => slugs.includes(h.slice(1))); })() : true);
  check(ok, `page /${slug}: mobile fit + SEO`, ok ? '' : JSON.stringify(info));
}
check(titles.size === 23 && descriptions.size === 23, 'titles and descriptions are unique');
await page.goto(`${BASE}/image-converter`);
await page.screenshot({ path: 'mobile.png', fullPage: true });

check(privacyRequests.external.length === 0, 'privacy: no requests to other hosts', privacyRequests.external.join(' '));
check(privacyRequests.nonGet.length === 0, 'privacy: no uploads (only GET requests)', privacyRequests.nonGet.join(' '));
writeFileSync('console.log', expectedProblems.join('\n'));
console.log(`\nConsole errors during conversions (${expectedProblems.length}):`);
for (const p of expectedProblems) console.log('  ' + p.slice(0, 300));
console.log(`\n${failures} failure(s)`);
await browser.close();
process.exitCode = failures ? 1 : 0;
