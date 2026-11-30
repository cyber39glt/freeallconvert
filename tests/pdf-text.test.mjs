import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodySize, buildLines, buildParagraphs, cleanText, headingLevel } from '../src/scripts/lib/pdf-text.ts';

const piece = (text, x, y, size = 12, extra = {}) => ({ text, x, y, size, width: text.length * size * 0.5, ...extra });

test('pieces on one baseline become one line, with spaces from the gaps', () => {
  // "Hel" and "lo" touch; "world" is a word space away; drawn out of order.
  const lines = buildLines([piece('lo', 68, 700), piece('Hel', 50, 700), piece('world', 84, 700.4)]);
  assert.deepEqual(lines.map((l) => l.text), ['Hello world']);
});

test('a wide gap becomes a tab', () => {
  assert.equal(buildLines([piece('Name', 50, 700), piece('Price', 300, 700)])[0].text, 'Name\tPrice');
});

test('right-to-left lines are read from the right', () => {
  const lines = buildLines([piece('שלום', 300, 700, 12, { rtl: true }), piece('עולם', 260, 700, 12, { rtl: true })]);
  assert.equal(lines[0].text, 'שלום עולם');
  assert.ok(lines[0].rtl);
});

test('wrapped lines join; gaps, size changes, short lines and bullets split', () => {
  const long = 'This line of body text is long enough to wrap';
  const paragraphs = buildParagraphs(buildLines([
    piece('Title', 50, 760, 24),
    piece(long, 50, 720),
    piece('onto a second line that is also quite long here', 50, 706),
    piece('and ends.', 50, 692),
    piece(long, 50, 678),
    piece(long, 50, 630),
    piece('• first bullet', 50, 616),
  ]));
  assert.deepEqual(paragraphs.map((p) => p.text), [
    'Title',
    `${long} onto a second line that is also quite long here and ends.`,
    long,
    long,
    '• first bullet',
  ]);
  const body = bodySize(paragraphs);
  assert.equal(body, 12);
  assert.equal(headingLevel(paragraphs[0], body), 1);
  assert.equal(headingLevel(paragraphs[1], body), null);
});

test('moving back up the page (a second column) starts a new paragraph', () => {
  const paragraphs = buildParagraphs(buildLines([
    piece('left column text', 50, 100), piece('right column text', 320, 700),
  ]));
  assert.equal(paragraphs.length, 2);
});

test('hyphenated and CJK lines join without a space', () => {
  const join = (a, b) => buildParagraphs(buildLines([piece(a, 50, 700), piece(b, 50, 686)]))[0].text;
  assert.equal(join('a well-', 'known fact'), 'a well-known fact');
  assert.equal(join('你好世界', '再见朋友'), '你好世界再见朋友');
});

test('cleanText removes characters that would corrupt a Word file', () => {
  assert.equal(cleanText('a\u0000b\u0007c\td\ud800e\udc00f￾'), 'abc\tdef');
  assert.equal(cleanText('smile 😀 ok'), 'smile 😀 ok');
});

test('an empty page gives no paragraphs', () => {
  assert.deepEqual(buildParagraphs(buildLines([piece('   ', 0, 0)])), []);
});
