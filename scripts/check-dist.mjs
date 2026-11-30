// Fails the build if any output file is too big for Cloudflare Pages.
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

const LIMIT = 25 * 1024 * 1024;
let count = 0;
const tooBig = [];

for (const entry of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  count += 1;
  const path = join(entry.parentPath, entry.name);
  if ((await stat(path)).size > LIMIT) tooBig.push(path);
}

if (tooBig.length) {
  console.error(`Over the 25 MiB Cloudflare Pages limit:\n${tooBig.join('\n')}`);
  process.exit(1);
}
console.log(`Checked ${count} files: all are within the 25 MiB limit.`);
