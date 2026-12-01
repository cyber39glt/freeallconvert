import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  baseName, extensionOf, ffmpegArgs, formatBytes, imageTypeOf, isPdf,
  layoutPage, moveItem, safeScale, uniqueName,
} from '../src/scripts/lib/files.ts';
import { readFileSync } from 'node:fs';
import { CATEGORIES, RELATED, TOOLS } from '../src/data/tools.ts';
import { compressedType, sizeChange } from '../src/scripts/lib/files.ts';

test('file names', () => {
  assert.equal(extensionOf('Photo.JPG'), 'jpg');
  assert.equal(extensionOf('.hidden'), '');
  assert.equal(baseName('a.b.png'), 'a.b');
  assert.equal(baseName('noext'), 'noext');
});

test('uniqueName never repeats a name, ignoring case', () => {
  const used = new Set();
  const names = ['a.jpg', 'A.jpg', 'a (2).jpg', 'a.jpg', 'x', 'x'].map((n) => uniqueName(n, used));
  assert.equal(new Set(names.map((n) => n.toLowerCase())).size, names.length);
  assert.deepEqual(names.slice(0, 2), ['a.jpg', 'A (2).jpg']);
  assert.equal(names.at(-1), 'x (2)');
});

test('formatBytes', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(20 * 1024 * 1024), '20 MB');
});

test('file type detection', () => {
  assert.equal(imageTypeOf({ name: 'a.bin', type: 'image/png' }), 'image/png');
  assert.equal(imageTypeOf({ name: 'a.JPEG', type: '' }), 'image/jpeg');
  assert.equal(imageTypeOf({ name: 'a.png', type: 'image/gif' }), null);
  assert.equal(imageTypeOf({ name: 'a', type: 'toString' }), null);
  assert.ok(isPdf({ name: 'a.PDF', type: '' }));
  assert.ok(!isPdf({ name: 'a.txt', type: 'text/plain' }));
});

test('moveItem keeps the list unchanged when out of range', () => {
  const list = [1, 2, 3];
  assert.deepEqual(moveItem(list, 2, 0), [3, 1, 2]);
  assert.equal(moveItem(list, 0, -1), list);
  assert.equal(moveItem(list, 2, 3), list);
});

test('page layout keeps the image inside the page and in proportion', () => {
  for (const size of ['fit', 'a4', 'letter']) {
    for (const [w, h] of [[400, 300], [300, 4000], [50000, 100]]) {
      const page = layoutPage(w, h, size, 18);
      assert.ok(page.x >= 17.99 && page.y >= 17.99);
      assert.ok(page.x + page.width <= page.pageWidth - 17.99);
      assert.ok(page.y + page.height <= page.pageHeight - 17.99);
      assert.ok(Math.abs(page.width / page.height - w / h) < 1e-6);
      assert.ok(Math.max(page.pageWidth, page.pageHeight) <= 14400.01);
    }
  }
  assert.ok(layoutPage(400, 300, 'a4', 0).pageWidth > layoutPage(400, 300, 'a4', 0).pageHeight);
});

test('safeScale limits canvas pixels', () => {
  assert.equal(safeScale(600, 800, 2), 2);
  const scale = safeScale(5000, 5000, 3);
  assert.ok(5000 * 5000 * scale * scale <= 16_000_001);
});

test('ffmpeg arguments', () => {
  const options = { bitrate: '192k', crf: '23', maxHeight: '' };
  const mp3 = ffmpegArgs('mp3', 'in.mp4', 'out.mp3', options);
  assert.deepEqual(mp3, ['-i', 'in.mp4', '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', 'out.mp3']);
  const mp4 = ffmpegArgs('mp4', 'in.mov', 'out.mp4', { ...options, maxHeight: '720' });
  assert.ok(mp4.includes("scale=-2:'trunc(min(720,ih)/2)*2'"));
  assert.equal(mp4.at(-1), 'out.mp4');
});

test('every tool page has unique SEO text', () => {
  assert.deepEqual(
    TOOLS.map((t) => t.slug).sort(),
    ['compress-pdf-to-100kb', 'compress-pdf-to-200kb', 'edit-pdf', 'heic-to-jpg', 'image-compressor', 'image-converter', 'images-to-pdf', 'jpg-to-webp', 'merge-pdf', 'mp4-to-mp3', 'passport-photo-resizer', 'pdf-to-jpg', 'pdf-to-word', 'png-to-jpg', 'protect-pdf', 'resize-image-to-50kb', 'rotate-pdf', 'split-pdf', 'usd-to-ngn-remote-salary-calculator', 'video-converter', 'webp-to-png', 'word-to-pdf'],
  );
  for (const key of ['slug', 'title', 'description', 'name']) {
    assert.equal(new Set(TOOLS.map((t) => t[key])).size, TOOLS.length, `${key} must be unique`);
  }
  for (const tool of TOOLS) {
    assert.ok(CATEGORIES.includes(tool.category));
    assert.equal(tool.steps.length, 3, tool.slug);
    assert.equal(tool.faqs.length, 4, tool.slug);
    assert.ok(tool.description.length <= 160, `${tool.slug}: description is ${tool.description.length} characters`);
  }
});

test('headings match the page names exactly', () => {
  const names = Object.fromEntries(TOOLS.map((t) => [t.slug, t.name]));
  assert.deepEqual(names, {
    'image-compressor': 'Image Compressor', 'image-converter': 'Image Converter', 'webp-to-png': 'WebP to PNG',
    'jpg-to-webp': 'JPG to WebP', 'png-to-jpg': 'PNG to JPG', 'merge-pdf': 'Merge PDF', 'images-to-pdf': 'Images to PDF',
    'pdf-to-jpg': 'PDF to JPG', 'word-to-pdf': 'Word to PDF', 'pdf-to-word': 'PDF to Word', 'mp4-to-mp3': 'MP4 to MP3',
    'video-converter': 'Video Converter', 'compress-pdf-to-100kb': 'Compress PDF to 100KB',
    'compress-pdf-to-200kb': 'Compress PDF to 200KB', 'resize-image-to-50kb': 'Resize Image to 50KB',
    'passport-photo-resizer': 'Passport Photo Resizer', 'heic-to-jpg': 'HEIC to JPG',
    'edit-pdf': 'Edit PDF', 'split-pdf': 'Split PDF', 'rotate-pdf': 'Rotate PDF', 'protect-pdf': 'Protect PDF',
    'usd-to-ngn-remote-salary-calculator': 'USD to NGN Remote Worker Salary & Tax Calculator',
  });
});

test('related links point to other real tools', () => {
  const slugs = new Set(TOOLS.map((t) => t.slug));
  for (const slug of slugs) {
    assert.ok(RELATED[slug]?.length >= 3, slug);
    assert.equal(new Set(RELATED[slug]).size, RELATED[slug].length);
    for (const other of RELATED[slug]) assert.ok(slugs.has(other) && other !== slug, `${slug} -> ${other}`);
  }
});

test('every old /tools/ address redirects to a real page', () => {
  const rules = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8')
    .split('\n').filter((line) => line.startsWith('/')).map((line) => line.trim().split(' '));
  assert.equal(rules.length, 10);
  for (const [from, to, code] of rules) {
    assert.ok(from.startsWith('/tools'));
    assert.equal(code, '301');
    assert.ok(to === '/' || TOOLS.some((t) => `/${t.slug}` === to), to);
  }
});

test('compressor output and size wording', () => {
  assert.equal(compressedType('image/png'), 'image/webp');
  assert.equal(compressedType('image/jpeg'), 'image/jpeg');
  assert.equal(sizeChange(1000, 400), '60% smaller');
  assert.equal(sizeChange(1000, 1200), '20% larger, so keep your original');
  assert.equal(sizeChange(1000, 1000), 'same size');
});

test('the PDF tool pages have the exact long headings', () => {
  const headings = Object.fromEntries(TOOLS.filter((t) => t.heading).map((t) => [t.slug, t.heading]));
  assert.deepEqual(headings, {
    'edit-pdf': 'Edit PDF Online Free — Add Text, Signatures & Highlights',
    'split-pdf': 'Split PDF Online Free — Extract Pages Instantly',
    'rotate-pdf': 'Rotate PDF Pages Online Free',
    'protect-pdf': 'Password Protect PDF Online Free — Encrypt Locally',
  });
});
