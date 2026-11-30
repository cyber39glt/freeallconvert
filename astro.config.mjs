// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// The public address of the site. Canonical links, the sitemap and robots.txt
// are built from it, so set SITE_URL before deploying.
const PLACEHOLDER = 'https://example.com';
const site = process.env.SITE_URL || PLACEHOLDER;

if (site === PLACEHOLDER && process.argv.includes('build')) {
  console.warn(`\n[warning] SITE_URL is not set. The sitemap and canonical links will use ${PLACEHOLDER}.\n`);
}

export default defineConfig({
  site,
  output: 'static',
  // Emits /name.html, which Cloudflare Pages serves at /name.
  build: { format: 'file' },
  trailingSlash: 'never',
  vite: {
    plugins: [tailwindcss()],
    // ffmpeg.wasm starts its own web worker. Pre-bundling would break its path.
    optimizeDeps: { exclude: ['@ffmpeg/ffmpeg'] },
    worker: { format: 'es' },
  },
});
