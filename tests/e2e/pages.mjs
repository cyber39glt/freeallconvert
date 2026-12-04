// Checks the footer, privacy page and sitemap.
import { BASE, launchBrowser, useOutputFolder } from './helpers.mjs';

useOutputFolder();
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const external = [];
const errors = [];
page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(BASE + '/')) external.push(r.url()); });
page.on('pageerror', (e) => errors.push(e.message));
let failures = 0;
const check = (ok, label, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} ${extra}`); };

const slugs = ['', 'image-compressor', 'image-converter', 'webp-to-png', 'jpg-to-webp', 'png-to-jpg', 'resize-image-to-50kb', 'passport-photo-resizer', 'heic-to-jpg', 'compress-pdf-to-100kb', 'compress-pdf-to-200kb', 'edit-pdf', 'split-pdf', 'rotate-pdf', 'protect-pdf', 'merge-pdf', 'images-to-pdf', 'pdf-to-jpg', 'word-to-pdf', 'pdf-to-word', 'mp4-to-mp3', 'video-converter', 'usd-to-ngn-remote-salary-calculator', 'privacy', 'about', 'contact', 'terms', 'disclaimer'];
const badge = '100% Local File Processing — Your files never leave your browser';
const bad = [];
for (const width of [1280, 360]) {
  await page.setViewportSize({ width, height: 800 });
  for (const slug of slugs) {
    await page.goto(`${BASE}/${slug}`);
    const info = await page.evaluate(() => ({
      badge: document.body.innerText.includes('100% Local File Processing — Your files never leave your browser'),
      old: document.documentElement.innerHTML.includes('100% Private & Local') || document.documentElement.innerHTML.includes('100% Private &amp; Local'),
      links: Object.fromEntries([...document.querySelectorAll('footer a')].map((a) => [a.textContent.trim(), [a.getAttribute('href'), a.target, a.rel]])),
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    const L = info.links;
    const external_ = (label, url) => L[label]?.[0] === url && L[label][1] === '_blank' && L[label][2].includes('noopener');
    const ok = info.badge && !info.old && info.overflow <= 0 &&
      external_('Selar', 'https://selar.com/showlove/cyber39glt') &&
      external_('Paystack', 'https://paystack.shop/pay/cyber39glt') &&
      external_('Built by @Cyber39glt', 'https://github.com/cyber39glt/freeallconvert') &&
      L['Privacy Policy']?.[0] === '/privacy' && L['Third-party licenses']?.[0] === '/privacy#licenses' &&
      ['FFmpeg.wasm', 'pdf-lib', 'PDF.js', 'Mammoth'].every((n) => L[n]);
    if (!ok) bad.push(`${width}px /${slug} ${JSON.stringify(info)}`);
  }
}
check(bad.length === 0, `badge, footer links and layout on ${slugs.length} pages at 1280px and 360px`, bad.join('\n'));

await page.setViewportSize({ width: 1280, height: 900 });
await page.goto(`${BASE}/`);
await page.click('footer >> text=Privacy Policy');
await page.waitForURL(`${BASE}/privacy`);
const policy = await page.evaluate(() => ({
  h1: document.querySelector('h1').textContent,
  title: document.title,
  canonical: document.querySelector('link[rel=canonical]').href,
  text: document.querySelector('main').innerText,
}));
check(policy.h1 === 'Privacy Policy' && policy.canonical === 'https://example.com/privacy', 'privacy: heading and canonical', policy.title);
const required = ['100% locally', 'zero server uploads', 'Google AdSense', 'cookies', 'based on your previous visits', 'Analytics', 'Google Ads Settings', 'MIT License', 'FFmpeg.wasm', 'pdf-lib', 'PDF.js', 'Mammoth', 'GPL-2.0-or-later'];
const missing = required.filter((t) => !policy.text.includes(t));
check(missing.length === 0, 'privacy: required disclosures present', missing.join(', '));
await page.screenshot({ path: 'privacy.png' });
await page.goto(`${BASE}/`);
await page.locator('footer').screenshot({ path: 'footer.png' });
const sitemap = await (await page.request.get(`${BASE}/sitemap.xml`)).text();
check(sitemap.includes('<loc>https://example.com/privacy</loc>') && sitemap.match(/<loc>/g).length === 28 && slugs.every((slug) => sitemap.includes(`<loc>https://example.com/${slug}</loc>`)), 'sitemap lists every page (28 addresses)');
check(external.length === 0 && errors.length === 0, 'no outside requests or script errors while browsing', [...external, ...errors].join(' '));
console.log(`${failures} failure(s)`);
await browser.close();
process.exitCode = failures ? 1 : 0;
