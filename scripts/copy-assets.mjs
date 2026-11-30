// Copies the engine files that must be served as plain static files.
// Cloudflare Pages rejects files over 25 MiB, so the FFmpeg WebAssembly file
// (about 31 MiB) is split into parts that the browser joins back together.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modules = join(root, 'node_modules');
const PART_SIZE = 20 * 1024 * 1024;

const ffmpegOut = join(root, 'public', 'ffmpeg');
const core = join(modules, '@ffmpeg', 'core');
const { version } = JSON.parse(await readFile(join(core, 'package.json'), 'utf8'));
// The version in the path lets browsers cache these files for a long time.
const versioned = join(ffmpegOut, version);

await rm(ffmpegOut, { recursive: true, force: true });
await mkdir(versioned, { recursive: true });
await cp(join(core, 'dist', 'esm', 'ffmpeg-core.js'), join(versioned, 'ffmpeg-core.js'));

const wasm = await readFile(join(core, 'dist', 'esm', 'ffmpeg-core.wasm'));
const parts = [];
for (let start = 0; start < wasm.length; start += PART_SIZE) {
  const name = `ffmpeg-core.wasm.part${parts.length}`;
  await writeFile(join(versioned, name), wasm.subarray(start, start + PART_SIZE));
  parts.push(name);
}

await writeFile(
  join(ffmpegOut, 'manifest.json'),
  JSON.stringify({ version, size: wasm.length, parts }),
);
await writeFile(
  join(ffmpegOut, 'NOTICE.txt'),
  `This folder contains @ffmpeg/core ${version}, a WebAssembly build of FFmpeg.
License: GPL-2.0-or-later (https://www.gnu.org/licenses/old-licenses/gpl-2.0.html)
Source code and build scripts: https://github.com/ffmpegwasm/ffmpeg.wasm
The .wasm file is split into parts here. The content is otherwise unchanged.
`,
);

// Fonts, character maps and image decoders that pdf.js loads when a PDF needs them.
const pdfOut = join(root, 'public', 'pdfjs');
await rm(pdfOut, { recursive: true, force: true });
for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  await cp(join(modules, 'pdfjs-dist', folder), join(pdfOut, folder), { recursive: true });
}

// The font license requires its text to be shared along with the font files.
const licenseOut = join(root, 'public', 'font-licenses');
await rm(licenseOut, { recursive: true, force: true });
await mkdir(licenseOut, { recursive: true });
for (const font of ['inter', 'jetbrains-mono']) {
  await cp(join(modules, '@fontsource-variable', font, 'LICENSE'), join(licenseOut, `${font}.txt`));
}

console.log(`Assets ready: FFmpeg ${version} in ${parts.length} parts, plus pdf.js data.`);
