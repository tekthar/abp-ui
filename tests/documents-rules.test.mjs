// The documents area's rules: refusals before sending, how long until documents are read again, page numbers, and the
// type a fetched file is shown as.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageOf, pollDelay, refusalOf, shownType } from '../src/areas/documents/rules.ts';

test('a file is refused before it is sent when empty, too big, or of a kind not read', () => {
  const exts = ['.pdf', '.docx', '.txt', '.md', '.png', '.jpg', '.jpeg', '.webp'];
  assert.equal(refusalOf({ name: 'a.pdf', size: 0 }, 100, exts), 'empty');
  assert.equal(refusalOf({ name: 'a.pdf', size: 101 }, '100', exts), 'tooBig');
  assert.equal(refusalOf({ name: 'setup.EXE', size: 10 }, 100, exts), 'kind');
  assert.equal(refusalOf({ name: 'noext', size: 10 }, 100, exts), 'kind');
  assert.equal(refusalOf({ name: 'Lease.PDF', size: 10 }, 100, exts), null);
  assert.equal(refusalOf({ name: 'anything.bin', size: 10 }, null, null), null);
});

test('documents being read are read again every few seconds; waiting ones at their retry, within bounds', () => {
  const now = Date.parse('2026-11-27T12:00:00Z');
  assert.equal(pollDelay([{ status: 'ready' }, { status: 'indexing' }], now), 3000);
  assert.equal(pollDelay([{ status: 'ready' }, { status: 'failed' }], now), null);
  assert.equal(pollDelay([{ status: 'waiting', retryAt: '2026-11-27T12:01:00Z' }], now), 61_000);
  assert.equal(pollDelay([{ status: 'waiting', retryAt: '2026-11-27T11:00:00Z' }], now), 15_000);
  assert.equal(pollDelay([{ status: 'waiting', retryAt: '2026-11-27T15:00:00Z' }], now), 300_000);
  assert.equal(pollDelay([{ status: 'waiting', retryAt: null }], now), 15_000);
});

test('a page number is a whole number from 1, within the pages', () => {
  assert.equal(pageOf('abc'), 1);
  assert.equal(pageOf(NaN, 3), 1);
  assert.equal(pageOf('2.7', 3), 2);
  assert.equal(pageOf(9, 3), 3);
  assert.equal(pageOf(-4, 3), 1);
  assert.equal(pageOf(5), 5);
});

test('a fetched file is shown as its kind, never as what the response said', () => {
  assert.equal(shownType('pdf'), 'application/pdf');
  assert.equal(shownType('webp'), 'image/webp');
  assert.equal(shownType('docx'), null);
});

test('a selection becomes boxes on the page: clipped, empty ones dropped, at most 64', async () => {
  const { boxesOf } = await import('../src/areas/documents/rules.ts');
  const frame = { left: 100, top: 50, width: 200, height: 400 };
  assert.deepEqual(boxesOf([{ left: 120, top: 90, width: 100, height: 20 }], frame), [{ x: 0.1, y: 0.1, width: 0.5, height: 0.05 }]);
  assert.deepEqual(boxesOf([{ left: 50, top: 40, width: 100, height: 20 }], frame), [{ x: 0, y: 0, width: 0.25, height: 0.025 }]);
  assert.deepEqual(boxesOf([{ left: 120, top: 90, width: 0, height: 20 }], frame), []);
  assert.equal(boxesOf(Array.from({ length: 70 }, () => ({ left: 120, top: 90, width: 10, height: 10 })), frame).length, 64);
  assert.deepEqual(boxesOf([{ left: 1, top: 1, width: 1, height: 1 }], { left: 0, top: 0, width: 0, height: 0 }), []);
});

test('a quote is found in the page text with white space taken as one space', async () => {
  const { findQuote } = await import('../src/areas/documents/rules.ts');
  const text = 'The fee is\n  due within 30\tdays of the invoice.';
  const r = findQuote(text, 'due within 30 days');
  assert.deepEqual(r, { start: 13, length: 18 });
  assert.equal(text.slice(r.start, r.start + r.length), 'due within 30\tdays');
  assert.deepEqual(findQuote(text, '  The fee  is due '), { start: 0, length: 16 });
  assert.equal(findQuote(text, 'not there'), null);
  assert.equal(findQuote(text, '   '), null);
  assert.deepEqual(findQuote('يستحق الرسم خلال ٣٠ يومًا', 'الرسم خلال'), { start: 6, length: 10 });
});

test('a text is cut at its marks, the passage before a note', async () => {
  const { piecesOf } = await import('../src/areas/documents/rules.ts');
  const pieces = piecesOf('abcdefghij', [{ start: 2, length: 4, kind: 'note', id: 'n' }, { start: 4, length: 4, kind: 'passage', id: 'p' }]);
  assert.deepEqual(pieces.map((p) => [p.start, p.text, p.marks.map((m) => m.id).join('+')]), [[0, 'ab', ''], [2, 'cd', 'n'], [4, 'ef', 'p+n'], [6, 'gh', 'p'], [8, 'ij', '']]);
  assert.deepEqual(piecesOf('abc', [{ start: 9, length: 2, kind: 'note', id: 'x' }]).map((p) => p.text), ['abc']);
  assert.deepEqual(piecesOf('', []), []);
});

test('boxes from the API become numbers, and broken ones are left out', async () => {
  const { asBoxes } = await import('../src/areas/documents/rules.ts');
  assert.deepEqual(asBoxes([{ x: '0.1', y: 0.2, width: '0.3', height: 0.04 }]), [{ x: 0.1, y: 0.2, width: 0.3, height: 0.04 }]);
  assert.deepEqual(asBoxes([{ x: 'a', y: 0, width: 1, height: 1 }, { x: 0, y: 0, width: 0, height: 1 }]), []);
  assert.deepEqual(asBoxes(null), []);
});
