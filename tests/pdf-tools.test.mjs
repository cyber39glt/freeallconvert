import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addRotation, describePages, parsePageRanges } from '../src/scripts/lib/page-ranges.ts';
import { boxBetween, hasRedaction, hexToRgb, isBigEnough } from '../src/scripts/lib/annotations.ts';

test('page ranges are read in the order typed, without repeats', () => {
  const cases = [
    ['1-3, 5', [1, 2, 3, 5]],
    [' 5 ,1 - 2, 2 ', [5, 1, 2]],
    ['4–6', [4, 5, 6]], // A typed en dash.
    ['10', [10]],
    ['2,', [2]],
  ];
  for (const [text, pages] of cases) assert.deepEqual(parsePageRanges(text, 10), { pages }, text);
});

test('bad page ranges are explained, never guessed at', () => {
  for (const text of ['', ' , ', '0', '11', '1-11', '5-3', '-2', '1-', 'a', '1.5', '1 2', '1-2-3', '99999999999999999999']) {
    const result = parsePageRanges(text, 10);
    assert.ok('error' in result && result.error.length > 0, JSON.stringify(text));
  }
});

test('page selections get short file names', () => {
  assert.equal(describePages([1, 2, 3, 5]), '1-3_5');
  assert.equal(describePages([5, 1, 2]), '5_1-2');
  assert.equal(describePages([7]), '7');
  assert.equal(describePages(Array.from({ length: 40 }, (_, i) => i * 2 + 1)), 'selection');
});

test('rotation stays between 0 and 270', () => {
  assert.equal(addRotation(0, -90), 270);
  assert.equal(addRotation(270, 180), 90);
  assert.equal(addRotation(-90, -270), 0);
});

test('boxes work in any drag direction and stay on the page', () => {
  assert.deepEqual(boxBetween({ x: 50, y: 60 }, { x: 10, y: 20 }, 100, 100), { x: 10, y: 20, width: 40, height: 40 });
  assert.deepEqual(boxBetween({ x: -20, y: 90 }, { x: 130, y: 130 }, 100, 100), { x: 0, y: 90, width: 100, height: 10 });
  assert.ok(!isBigEnough({ x: 0, y: 0, width: 2, height: 50 }));
});

test('colors and redaction detection', () => {
  assert.deepEqual(hexToRgb('#ff0000'), [1, 0, 0]);
  assert.deepEqual(hexToRgb('nonsense'), [0, 0, 0]);
  assert.ok(!hasRedaction([[{ type: 'highlight' }], []]));
  assert.ok(hasRedaction([[], [{ type: 'redact' }]]));
});
