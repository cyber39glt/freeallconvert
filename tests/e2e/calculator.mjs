// Checks the salary calculator and the affiliate cards below it.
import { BASE, launchBrowser, useOutputFolder } from './helpers.mjs';

useOutputFolder();
const SLUG = 'usd-to-ngn-remote-salary-calculator';
const NAME = 'USD to NGN Remote Worker Salary & Tax Calculator';
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
const requests = [];
page.on('pageerror', (e) => errors.push(e.message));
let failures = 0;
const check = (ok, label, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} ${extra}`); };
const out = (key) => page.textContent(`[data-out="${key}"]`);
const shows = async (expected, label) => {
  const got = {};
  for (const key of Object.keys(expected)) got[key] = await out(key);
  check(Object.keys(expected).every((key) => got[key] === expected[key]), label, JSON.stringify(got));
};

await page.goto(`${BASE}/${SLUG}`);
await page.waitForSelector('[data-tool][data-ready="true"]');
context.on('request', (r) => requests.push(`${r.method()} ${r.url()}`));

const seo = await page.evaluate(() => ({
  h1: [...document.querySelectorAll('h1')].map((n) => n.textContent.trim()),
  graph: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'],
  faqs: document.querySelectorAll('details').length,
}));
check(seo.h1.length === 1 && seo.h1[0] === NAME, 'heading matches exactly', seo.h1.join());
check(seo.graph[0]['@type'] === 'SoftwareApplication' && seo.graph[0].applicationCategory === 'FinanceApplication' && seo.graph[1]['@type'] === 'FAQPage' && seo.graph[1].mainEntity.length === 4 && seo.faqs === 4, 'SoftwareApplication and 4-question FAQPage');
check(await page.isVisible('[data-prompt]') && !(await page.isVisible('[data-results]')), 'no result before income and rate are entered');
check((await page.inputValue('[data-rate]')) === '' && (await page.inputValue('[data-fee]')) === '0', 'no made-up exchange rate or fee');

// $1,000 a month at 1,500 = ₦18,000,000 a year.
await page.fill('[data-amount]', '1,000');
check(!(await page.isVisible('[data-results]')), 'still waits for a rate');
await page.fill('[data-rate]', '1500');
await shows({ headline: '₦1,500,000', 'monthly-gross': '₦1,500,000', 'annual-gross': '₦18,000,000', 'monthly-tax': 'Not included' }, 'gross pay without fees or tax');
await page.fill('[data-fee]', '2');
await shows({ 'monthly-fee': '−₦30,000', 'annual-fee': '−₦360,000', 'monthly-net': '₦1,470,000' }, 'fee is subtracted');
check(!(await page.isVisible('[data-breakdown]')) && !(await page.isVisible('[data-tax-fields]')), 'tax is off by default');

await page.check('[data-include-tax]');
await shows({ 'annual-tax': '−₦3,210,000', 'monthly-tax': '−₦267,500', 'annual-net': '₦14,430,000', 'monthly-net': '₦1,202,500', headline: '₦1,202,500', chargeable: '₦18,000,000', 'total-tax': '₦3,210,000', 'effective-rate': '17.8%' }, 'tax estimate matches the hand calculation');
const bands = await page.$$eval('[data-bands] tr', (rows) => rows.map((row) => [...row.children].map((c) => c.textContent).join(' | ')));
check(bands.length === 6 && bands[0] === 'First ₦800,000 | 0% | ₦800,000 | ₦0' && bands[3] === 'Next ₦13,000,000 | 21% | ₦6,000,000 | ₦1,260,000' && bands[5].startsWith('Above ₦50,000,000 | 25%'), 'band-by-band breakdown', bands.join(' ; '));

await page.fill('[data-rent]', '4,000,000');
await page.fill('[data-other]', '500,000');
// Rent relief is capped at 500,000, so 17,000,000 is chargeable: 1,950,000 + 5,000,000 x 21%.
await shows({ 'rent-relief': '₦500,000', chargeable: '₦17,000,000', 'total-tax': '₦3,000,000' }, 'rent relief is capped and deductions apply');
await page.screenshot({ path: 'calc-desktop.png', fullPage: true });
await page.uncheck('[data-include-tax]');
await shows({ 'monthly-net': '₦1,470,000', 'annual-tax': 'Not included' }, 'tax can be switched off again');
check(/before tax/.test(await out('headline-label')), 'headline says when tax is left out');

await page.selectOption('[data-period]', 'annual');
await page.fill('[data-amount]', '12000');
await shows({ headline: '₦17,640,000', 'annual-gross': '₦18,000,000', 'monthly-gross': '₦1,500,000' }, 'annual income');

await page.selectOption('[data-currency]', 'GBP');
check((await page.inputValue('[data-rate]')) === '' && !(await page.isVisible('[data-results]')), 'switching currency never reuses the dollar rate');
check((await page.textContent('[data-rate-label]')).includes('1 GBP') && (await page.textContent('[data-symbol]')) === '£', 'labels follow the currency');
await page.fill('[data-rate]', '2000');
await shows({ 'annual-gross': '₦24,000,000' }, 'pounds at their own rate');
await page.selectOption('[data-currency]', 'EUR');
await page.fill('[data-rate]', '1700');
await page.selectOption('[data-currency]', 'USD');
check((await page.inputValue('[data-rate]')) === '1500', 'each currency keeps its own rate');

for (const [selector, bad, good] of [['[data-amount]', '-5', '12000'], ['[data-rate]', 'abc', '1500'], ['[data-fee]', '150', '2']]) {
  await page.fill(selector, bad);
  check((await page.getAttribute(selector, 'aria-invalid')) === 'true' && !(await page.isVisible('[data-results]')), `invalid entry "${bad}" shows an error, not a result`);
  await page.fill(selector, good);
}
await page.fill('[data-rate]', '0');
check(!(await page.isVisible('[data-results]')), 'a zero rate gives no result');
await page.fill('[data-rate]', '1500');

await page.check('[data-include-tax]');
await page.fill('[data-rent]', '');
await page.fill('[data-other]', '');
await page.fill('[data-amount]', '500');
await shows({ 'total-tax': '₦0' }, 'income under the minimum wage shows no tax');
check(await page.isVisible('[data-exempt]'), 'minimum wage exemption is explained');
await page.press('[data-amount]', 'Enter');
check(page.url() === `${BASE}/${SLUG}`, 'pressing Enter does not submit or reload');

// ---------- Affiliate cards ----------
const cards = await page.$$eval('[data-offer]', (nodes) => nodes.map((n) => {
  const a = n.querySelector('a');
  return { id: n.dataset.offer, href: a.getAttribute('href'), target: a.target, rel: a.rel };
}));
const expected = {
  grey: 'https://greyapp.page.link/jixhVD5wH6mdykEY7',
  raenest: 'https://referral.raenest.com/WzbV/i?referral_code=ausn726346',
};
check(cards.length === 2 && cards.every((c) => c.href === expected[c.id] && c.target === '_blank' && c.rel === 'noopener noreferrer sponsored'), 'both referral links are exact and marked sponsored', JSON.stringify(cards));
const order = await page.evaluate(() => {
  const y = (selector) => document.querySelector(selector).getBoundingClientRect().top;
  return { results: y('[data-results]'), disclosure: y('[data-disclosure]'), card: y('[data-offer] a') };
});
check(order.results < order.disclosure && order.disclosure < order.card && (await page.isVisible('[data-disclosure]')), 'disclosure is shown below results and before the links');

// The browser may fetch another part of our own font the first time it draws "₦".
const unexpected = requests.filter((r) => !(r.startsWith(`GET ${BASE}/_astro/`) && r.endsWith('.woff2')));
check(unexpected.length === 0, 'typing sends nothing: no requests apart from our own font files', unexpected.join(' '));
const stored = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, url: location.href, cookies: document.cookie }));
check(!/12000|1500|salary|amount/i.test(stored.replace(SLUG, '')), 'salary figures are not stored', stored);

for (const width of [320, 360, 768, 1024, 1280]) {
  await page.setViewportSize({ width, height: 800 });
  await page.fill('[data-amount]', '999,999,999');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(over <= 0, `large figures fit at ${width}px`, over > 0 ? `${over}px too wide` : '');
}
// A figure split over two lines is easy to misread. Check every amount at each
// width, with an ordinary salary and a very large one (₦1.5 billion a year).
const splitAmounts = () => page.$$eval('[data-results] td, [data-results] dd, [data-out="headline"]', (nodes) =>
  nodes.filter((node) => {
    if (!node.textContent.includes('₦') || !node.offsetParent) return false;
    const text = [...node.childNodes].find((child) => child.nodeType === Node.TEXT_NODE);
    const range = document.createRange();
    range.selectNodeContents(text);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
  }).map((node) => node.textContent));
await page.selectOption('[data-period]', 'annual');
for (const width of [320, 360, 390, 640, 768, 1024, 1280]) {
  await page.setViewportSize({ width, height: 800 });
  for (const salary of ['12,000', '1,000,000']) {
    await page.fill('[data-amount]', salary);
    const split = await splitAmounts();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const clipped = await page.$$eval('[data-results] .card', (cards) => cards.filter((c) => c.scrollWidth > c.clientWidth + 1).length);
    check(split.length === 0 && over <= 0 && clipped === 0, `no amount is split or cut off at ${width}px for $${salary}`, split.slice(0, 4).join(' ') + (clipped ? ' clipped card' : ''));
  }
}
await page.setViewportSize({ width: 360, height: 800 });
await page.fill('[data-amount]', '12,000');
await page.screenshot({ path: 'calc-phone.png', fullPage: true });
await page.click('#theme-toggle');
await page.setViewportSize({ width: 1280, height: 900 });
await page.screenshot({ path: 'calc-dark.png' });
await page.setViewportSize({ width: 1024, height: 700 });
await page.goto(`${BASE}/`);
const nav = await page.evaluate(() => ({ height: document.querySelector('header > div').getBoundingClientRect().height, over: document.documentElement.scrollWidth - innerWidth }));
check(nav.height === 64 && nav.over <= 0 && (await page.isVisible('header button:has-text("Finance")')), 'header with four menus fits at 1024px', JSON.stringify(nav));
await page.screenshot({ path: 'calc-nav.png' });

check(errors.length === 0, 'no script errors', errors.join(' '));
console.log(`${failures} failure(s)`);
await browser.close();
process.exitCode = failures ? 1 : 0;
