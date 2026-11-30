// Shared setup for the browser tests.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:4329';

/** Screenshots and downloaded results are written here. Git ignores the folder. */
export function useOutputFolder() {
  const folder = fileURLToPath(new URL('./output/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  process.chdir(folder);
}

/** Uses a browser already on the computer: Edge on Windows, otherwise Chrome. */
export function launchBrowser() {
  const channel = process.env.E2E_BROWSER ?? (process.platform === 'win32' ? 'msedge' : 'chrome');
  return chromium.launch({ channel, headless: true });
}
