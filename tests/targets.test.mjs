import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cropRect, firstFitting, fitImage, PASSPORT_PRESETS, PDF_LADDER, setJpegDpi, targetBytes } from '../src/scripts/lib/targets.ts';

test('a KB is 1,000 bytes, which is safe under either definition', () => {
  for (const kb of [20, 50, 100, 200]) {
    assert.equal(targetBytes(kb), kb * 1000);
    assert.ok(targetBytes(kb) <= kb * 1024);
  }
});

test('firstFitting finds the best setting that fits, in few tries', async () => {
  for (let first = 0; first <= 11; first += 1) {
    let tries = 0;
    const found = await firstFitting(11, async (i) => { tries += 1; return i >= first; });
    assert.equal(found, first === 11 ? -1 : first);
    assert.ok(tries <= 4);
  }
});

test('PDF settings never get larger further down the list', () => {
  for (let i = 1; i < PDF_LADDER.length; i += 1) {
    assert.ok(PDF_LADDER[i].dpi <= PDF_LADDER[i - 1].dpi);
    const weight = (s) => s.dpi * s.dpi * s.quality;
    assert.ok(weight(PDF_LADDER[i]) < weight(PDF_LADDER[i - 1]));
  }
});

// A pretend encoder: size grows with pixel count and quality.
const encoder = (bytesPerPixel) => async (w, h, q) => ({ size: Math.round(w * h * bytesPerPixel * (0.1 + q)) });

test('fitImage keeps the dimensions when lowering quality is enough', async () => {
  const best = await fitImage(encoder(0.2), { width: 800, height: 600, maxBytes: 80_000 });
  assert.ok(best.fits && best.size <= 80_000 && best.size > 75_000, String(best.size));
  assert.deepEqual([best.width, best.height], [800, 600]);
});

test('fitImage shrinks a large picture and keeps its shape', async () => {
  const best = await fitImage(encoder(0.3), { width: 4000, height: 3000, maxBytes: 20_000 });
  assert.ok(best.fits && best.width < 4000);
  assert.ok(Math.abs(best.width / best.height - 4 / 3) < 0.02);
  assert.ok(best.quality >= 0.5);
});

test('fitImage with a fixed size never changes the dimensions', async () => {
  const options = { width: 600, height: 600, fixedSize: true };
  const fits = await fitImage(encoder(0.2), { ...options, maxBytes: 20_000 });
  assert.ok(fits.fits && fits.width === 600 && fits.height === 600);
  const cannot = await fitImage(encoder(2), { ...options, maxBytes: 20_000 });
  assert.ok(!cannot.fits && cannot.width === 600);
});

test('fitImage gives up instead of looping when nothing can fit', async () => {
  const result = await fitImage(async () => ({ size: 1_000_000 }), { width: 3000, height: 2000, maxBytes: 1000 });
  assert.equal(result.fits, false);
});

test('passport sizes at 300 DPI', () => {
  assert.deepEqual([PASSPORT_PRESETS['2x2in'].width, PASSPORT_PRESETS['2x2in'].height], [600, 600]);
  assert.deepEqual([PASSPORT_PRESETS['35x45mm'].width, PASSPORT_PRESETS['35x45mm'].height], [413, 531]);
});

test('the crop has the output shape and never leaves the photo', () => {
  for (const [sw, sh] of [[4000, 3000], [900, 2000], [500, 500]]) {
    for (const zoom of [0.5, 1, 2.5]) {
      for (const pan of [-1, 0, 0.5, 1, 2]) {
        const c = cropRect(sw, sh, 413, 531, zoom, pan, pan);
        assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.width <= sw + 1e-6 && c.y + c.height <= sh + 1e-6);
        assert.ok(Math.abs(c.width / c.height - 413 / 531) < 1e-9);
      }
    }
  }
  assert.deepEqual(cropRect(400, 200, 100, 100), { x: 100, y: 0, width: 200, height: 200 });
});

test('setJpegDpi writes the resolution into a JFIF header only', () => {
  const jfif = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  const out = setJpegDpi(jfif, 300);
  assert.deepEqual([...out.slice(13, 18)], [1, 1, 44, 1, 44]);
  assert.equal(jfif[13], 0, 'the input is not changed');
  const other = Uint8Array.from([0x89, 0x50, 0x4e, 0x47]);
  assert.equal(setJpegDpi(other, 300), other);
});
