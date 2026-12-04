// Checks navigation, search, layout, themes and the file queue, and takes screenshots.
import { createRequire } from 'node:module';
import { BASE, launchBrowser, useOutputFolder } from './helpers.mjs';

const require = createRequire(import.meta.url);
const { PDFDocument } = require('pdf-lib');
useOutputFolder();
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
const page = await context.newPage();
const errors = [];
const outside = [];
page.on('pageerror', (e) => errors.push(e.message));
context.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(BASE + '/')) outside.push(r.url()); });
let failures = 0;
const check = (ok, label, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} ${extra}`); };
const visibleCards = () => page.locator('[data-search]:visible').count();
const shot = (name, options = {}) => page.screenshot({ path: `ui-${name}.png`, ...options });
const isOpen = (id) => page.isVisible(`#${id}`);

await page.goto(BASE);
await page.evaluate(() => document.fonts.ready);
check(!(await page.evaluate(() => document.documentElement.classList.contains('dark'))), 'light is the default, even on a dark-mode system');
const fonts = await page.evaluate(async () => {
  await Promise.all([document.fonts.load('500 14px "Inter Variable"'), document.fonts.load('500 11px "JetBrains Mono Variable"')]);
  return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
});
check(fonts.some((f) => f.includes('Inter')) && fonts.some((f) => f.includes('JetBrains')), 'Inter and JetBrains Mono load', [...new Set(fonts)].join(', '));
const header = await page.evaluate(() => { const h = document.querySelector('header'); return { height: h.firstElementChild.getBoundingClientRect().height, position: getComputedStyle(h).position, blur: getComputedStyle(h).backdropFilter }; });
check(header.height === 64 && header.position === 'sticky' && header.blur.includes('blur'), 'header: 64px, sticky, blurred', JSON.stringify(header));
await shot('home-light');
await shot('home-light-full', { fullPage: true });

await page.keyboard.press('Control+k');
check(await page.evaluate(() => document.activeElement.id === 'tool-search'), 'Ctrl+K focuses search');
for (const [key, count] of [['images', 8], ['pdf', 9], ['docs', 2], ['media', 2], ['finance', 1], ['all', 22]]) {
  await page.click(`[data-filter="${key}"]`);
  const n = await visibleCards();
  check(n === count && (await page.getAttribute(`[data-filter="${key}"]`, 'aria-pressed')) === 'true', `filter pill "${key}" shows ${count}`, `got ${n}`);
}
await page.click('[data-filter="images"]');
await page.fill('#tool-search', 'docx');
check((await visibleCards()) === 2 && (await page.getAttribute('[data-filter="all"]', 'aria-pressed')) === 'true', 'typing searches all categories');
await page.fill('#tool-search', 'merge');
await page.press('#tool-search', 'Enter');
await page.waitForURL(`${BASE}/merge-pdf`);
check(true, 'Enter opens the first result');

await page.click('header button:has-text("PDF & Docs")');
check((await isOpen('menu-pdf')) && (await page.locator('#menu-pdf a').count()) === 12, 'header dropdown lists PDF and Word tools');
await shot('dropdown');
await page.keyboard.press('Escape');
check(!(await isOpen('menu-pdf')), 'Escape closes the dropdown');
await page.click('header button:has-text("Images")');
await page.mouse.click(1220, 600);
check(!(await isOpen('menu-images')), 'clicking outside closes the dropdown');
await page.click('header button:has-text("Video & Audio")');
await page.click('#menu-media >> text=View category');
await page.waitForURL(`${BASE}/#media`);
check((await visibleCards()) === 2, 'category link filters the homepage');

// Two-column workspace.
await page.goto(`${BASE}/merge-pdf`);
await page.waitForSelector('[data-tool][data-ready="true"]');
const layout = await page.evaluate(() => {
  const tool = document.querySelector('[data-tool]').parentElement.getBoundingClientRect();
  const aside = document.querySelector('aside').getBoundingClientRect();
  return { left: Math.round(tool.width), right: Math.round(aside.width), side: aside.left > tool.right, total: Math.round(aside.right - tool.left) };
});
const share = layout.left / (layout.left + layout.right);
check(layout.side && share > 0.63 && share < 0.67 && layout.total <= 1120, 'tool page: 65/35 columns within 1120px', JSON.stringify(layout));
const make = async (n) => { const d = await PDFDocument.create(); for (let i = 0; i < n; i++) d.addPage(); return Buffer.from(await d.save()); };
await page.setInputFiles('[data-dropzone] input', [
  { name: 'annual-report-with-a-very-long-file-name-2026-final.pdf', mimeType: 'application/pdf', buffer: await make(2) },
  { name: 'appendix.pdf', mimeType: 'application/pdf', buffer: await make(1) },
]);
const pills = () => page.$$eval('[data-follow] [data-pill]', (nodes) => nodes.map((n) => n.dataset.state).join(','));
check((await pills()) === 'ready,ready', 'queue pills start as Ready');
await Promise.all([page.waitForEvent('download'), page.click('[data-convert]')]);
await page.waitForSelector('[data-status][data-kind="success"]');
check((await pills()) === 'done,done', 'queue pills show Done after merging', await pills());
await shot('merge', { fullPage: true });

// Image queue: thumbnail, old and new size, pill and download.
const png = Buffer.from(await page.evaluate(async () => {
  const c = new OffscreenCanvas(200, 140); const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 200, 140); g.addColorStop(0, '#2563eb'); g.addColorStop(1, '#f59e0b');
  x.fillStyle = g; x.fillRect(0, 0, 200, 140);
  return [...new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())];
}));
await page.goto(`${BASE}/image-compressor`);
await page.waitForSelector('[data-tool][data-ready="true"]');
await page.setInputFiles('[data-dropzone] input', [
  { name: 'holiday-photo.png', mimeType: 'image/png', buffer: png },
  { name: 'damaged.png', mimeType: 'image/png', buffer: Buffer.from('no') },
]);
await page.click('[data-convert]');
await page.waitForSelector('[data-status]:not([hidden])');
const rows = await page.$$eval('[data-list] li', (items) => items.map((li) => ({
  pill: li.querySelector('[data-pill]').dataset.state,
  size: li.querySelector('[data-size]').textContent,
  thumb: !!li.querySelector('.file-thumb img, .file-thumb svg'),
  download: !!li.querySelector('a[download]'),
})));
check(rows[0].pill === 'done' && rows[0].size.includes('→') && rows[0].thumb && rows[0].download && rows[1].pill === 'failed' && !rows[1].download, 'image queue: thumbnail, size change, pills, download', JSON.stringify(rows));
await shot('compressor');

// Single-file tool: size badge and pill, then reset when a setting changes.
await page.goto(`${BASE}/pdf-to-word`);
await page.waitForSelector('[data-tool][data-ready="true"]');
const textPdf = await PDFDocument.create(); textPdf.addPage().drawText('Hello world');
await page.setInputFiles('[data-dropzone] input', { name: 'letter.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await textPdf.save()) });
await Promise.all([page.waitForEvent('download'), page.click('[data-convert]')]);
await page.waitForSelector('[data-status][data-kind="success"]');
check((await pills()) === 'done' && (await page.textContent('[data-selected] [data-size]')).includes('→'), 'single file: Done pill and new size');
await page.goto(`${BASE}/pdf-to-jpg`);
await page.waitForSelector('[data-tool][data-ready="true"]');
await page.setInputFiles('[data-dropzone] input', { name: 'letter.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await textPdf.save()) });
await page.click('[data-convert]');
await page.waitForSelector('[data-status][data-kind="success"]');
await page.selectOption('[data-resolution]', '1');
check((await pills()) === 'ready', 'changing a setting returns the pill to Ready', await pills());
await page.setInputFiles('[data-dropzone] input', { name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('nope') });
await page.click('[data-convert]');
await page.waitForSelector('[data-status][data-kind="error"]');
check((await pills()) === 'failed', 'a failed job shows Failed', await pills());

// FAQ accordion.
await page.click('details.faq >> nth=0 >> summary');
await page.waitForTimeout(350);
check(await page.evaluate(() => document.querySelector('details.faq').open && getComputedStyle(document.querySelector('details.faq summary svg')).rotate === '180deg'), 'FAQ opens and its chevron rotates');
await page.locator('#how-to').scrollIntoViewIfNeeded();
await shot('editorial');

// Dark mode.
await page.goto(BASE);
await page.click('#theme-toggle');
await page.waitForTimeout(250);
check((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(8, 11, 29)', 'dark canvas is #080B1D');
await shot('home-dark');
await page.goto(`${BASE}/video-converter`);
await shot('tool-dark');
await page.click('#theme-toggle');
check((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(246, 247, 252)', 'light canvas is #F6F7FC');

// Phone.
await page.setViewportSize({ width: 360, height: 760 });
await page.goto(BASE);
await page.click('button[aria-label="Browse tools"]');
check((await isOpen('menu-mobile')) && (await page.locator('#menu-mobile a[href$="-pdf"]').count()) >= 2, 'mobile menu opens');
await shot('mobile-menu');
await page.keyboard.press('Escape');
await shot('mobile-home');
await page.goto(`${BASE}/image-compressor`);
await page.waitForSelector('[data-tool][data-ready="true"]');
await page.setInputFiles('[data-dropzone] input', { name: 'a-rather-long-holiday-photo-name.png', mimeType: 'image/png', buffer: png });
await page.click('[data-convert]');
await page.waitForSelector('[data-list] a[download]');
check((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'phone: filled queue fits the screen');
await shot('mobile-queue', { fullPage: true });
const wide = [];
for (const width of [320, 768, 1024]) {
  await page.setViewportSize({ width, height: 760 });
  for (const path of ['', 'merge-pdf', 'word-to-pdf', 'video-converter', 'privacy']) {
    await page.goto(`${BASE}/${path}`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) wide.push(`${width}px /${path}: ${over}px`);
  }
}
check(wide.length === 0, 'no sideways scrolling at 320, 768 and 1024px', wide.join(' | '));
check(errors.length === 0, 'no script errors', errors.join(' '));
check(outside.length === 0, 'no requests to other websites, fonts included', outside.join(' '));
const licenses = await Promise.all(['inter', 'jetbrains-mono'].map(async (name) => (await (await page.request.get(`${BASE}/font-licenses/${name}.txt`)).text()).includes('SIL OPEN FONT LICENSE')));
check(licenses.every(Boolean), 'font license texts are published');
console.log(`${failures} failure(s)`);
await browser.close();
process.exitCode = failures ? 1 : 0;
