// Draws public/og.png (the preview picture shown when a link is shared).
// Run it with: node scripts/make-og-image.mjs. It uses the browser tests' Edge setup.
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../tests/e2e/helpers.mjs';

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(new URL('./og-source.html', import.meta.url).href);
await page.screenshot({ path: fileURLToPath(new URL('../public/og.png', import.meta.url)) });
await browser.close();
