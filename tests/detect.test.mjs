import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectKind, KIND_LABELS, suggestTools } from '../src/scripts/lib/detect.ts';
import { TOOLS } from '../src/data/tools.ts';

const bytes = (...parts) => Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : [p])));
const ftyp = (brand) => bytes(0, 0, 0, 24, 'ftyp', brand);
const JPG = bytes(0xff, 0xd8, 0xff, 0xe0);
const ZIP = bytes(0x50, 0x4b, 0x03, 0x04);
const EBML = bytes(0x1a, 0x45, 0xdf, 0xa3);

test('file contents are recognised', () => {
  const cases = [
    ['a.jpg', JPG, 'jpg'],
    ['a.png', bytes(0x89, 'PNG'), 'png'],
    ['a.webp', bytes('RIFF', 0, 0, 0, 0, 'WEBP'), 'webp'],
    ['a.avi', bytes('RIFF', 0, 0, 0, 0, 'AVI '), 'video'],
    ['a.pdf', bytes('%PDF-1.7'), 'pdf'],
    ['a.heic', ftyp('heic'), 'heic'],
    ['a.heif', ftyp('mif1'), 'heic'],
    ['a.mp4', ftyp('isom'), 'mp4'],
    ['a.mov', ftyp('qt  '), 'mov'],
    ['a.docx', ZIP, 'docx'],
    ['a.zip', ZIP, 'unknown'],
    ['a.doc', bytes(0xd0, 0xcf, 0x11, 0xe0), 'doc'],
    ['a.webm', EBML, 'webm'],
    ['a.mkv', EBML, 'video'],
    ['a.avif', ftyp('avif'), 'unknown'],
    ['a.m4a', ftyp('M4A '), 'unknown'],
    ['a.txt', bytes('hello'), 'unknown'],
    ['empty.pdf', bytes(), 'unknown'],
  ];
  for (const [name, head, kind] of cases) assert.equal(detectKind(name, '', head), kind, name);
});

test('contents win over a misleading name', () => {
  assert.equal(detectKind('holiday.png', 'image/png', JPG), 'jpg');
  assert.equal(detectKind('photo.jpg', 'image/jpeg', ftyp('heic')), 'heic');
});

const slugs = (...kinds) => suggestTools(kinds).map((s) => s.slug);

test('suggestions match the file', () => {
  assert.deepEqual(slugs('heic'), ['heic-to-jpg']);
  assert.deepEqual(slugs('pdf'), ['edit-pdf', 'split-pdf', 'rotate-pdf', 'protect-pdf', 'compress-pdf-to-100kb', 'compress-pdf-to-200kb', 'pdf-to-word', 'pdf-to-jpg']);
  assert.deepEqual(slugs('docx'), ['word-to-pdf']);
  assert.deepEqual(slugs('mp4'), ['mp4-to-mp3', 'video-converter']);
  assert.deepEqual(slugs('video'), ['video-converter']);
  assert.ok(slugs('jpg').includes('passport-photo-resizer'));
  assert.ok(!slugs('webp').includes('resize-image-to-50kb'));
  assert.deepEqual(slugs('unknown'), []);
  assert.deepEqual(slugs('doc'), []);
});

test('several files only get tools that can take them all', () => {
  assert.deepEqual(slugs('pdf', 'pdf'), ['merge-pdf']);
  assert.deepEqual(slugs('jpg', 'png'), ['image-compressor', 'resize-image-to-50kb', 'images-to-pdf', 'image-converter']);
  assert.deepEqual(slugs('jpg', 'pdf'), []);
  assert.deepEqual(slugs('mp4', 'mp4'), []);
  assert.deepEqual(slugs(), []);
});

test('every suggestion is a real tool and every kind has a label', () => {
  const known = new Set(TOOLS.map((t) => t.slug));
  for (const kind of Object.keys(KIND_LABELS)) {
    for (const count of [1, 2]) {
      for (const s of suggestTools(Array(count).fill(kind))) assert.ok(known.has(s.slug), s.slug);
    }
  }
});
