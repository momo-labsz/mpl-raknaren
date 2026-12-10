import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNumber, validateInputs, evaluateMpl, recommend, compareCurrent,
} from '../src/calc.js';

// The system orders in time, so the delivery arrives when the Mpl is still on the shelf.
// It orders Hyllstorlek − Mpl, rounded up to whole packs.
const nuggets = { forpSt: 8, hyllstorlek: 18, faces: 3 };
const inp = (forpSt, hyllstorlek, faces) => ({ forpSt, hyllstorlek, faces });

test('parseNumber accepts comma and point, rejects junk and negatives', () => {
  assert.equal(parseNumber('1,8'), 1.8);
  assert.equal(parseNumber(' 1.8 '), 1.8);
  assert.equal(parseNumber('16'), 16);
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('abc'), null);
  assert.equal(parseNumber('-2'), null);
});

test('validateInputs parses a full nuggets form', () => {
  const r = validateInputs({ forpSt: '8', hyllstorlek: '18', faces: '3' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.inputs, nuggets);
});

test('validateInputs reports missing and bad fields; all must be whole numbers ≥ 1', () => {
  const r = validateInputs({ forpSt: '8,5', hyllstorlek: '', faces: '0' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, ['hyllstorlek']);
  assert.deepEqual(r.errors, ['forpSt', 'faces']);
});

test('a number still being typed ("8,") counts as missing, not an error', () => {
  const r = validateInputs({ forpSt: '8,', hyllstorlek: '18', faces: '3' });
  assert.deepEqual(r.missing, ['forpSt']);
  assert.deepEqual(r.errors, []);
});

test('evaluateMpl: Mpl 10 on nuggets → 1 pack, exactly full', () => {
  const e = evaluateMpl(nuggets, 10);
  assert.equal(e.packs, 1);
  assert.equal(e.after, 18);
  assert.equal(e.fits, true);
  assert.equal(e.onePerFace, true);
});

test('evaluateMpl: Mpl 6 on nuggets → 2 packs, 4 above the shelf', () => {
  const e = evaluateMpl(nuggets, 6);
  assert.equal(e.packs, 2);
  assert.equal(e.after, 22);
  assert.equal(e.fits, false);
});

test('recommend nuggets → Mpl 10 (2 would fit but leaves a face empty)', () => {
  const r = recommend(nuggets);
  assert.equal(r.status, 'ok');
  assert.equal(r.recommended.mpl, 10);
  assert.deepEqual(r.working, [10]);
});

test('recommend shelf 30, pack 10, 3 faces → Mpl 10, also 20 works', () => {
  const r = recommend(inp(10, 30, 3));
  assert.equal(r.recommended.mpl, 10);
  assert.equal(r.recommended.packs, 2);
  assert.deepEqual(r.working, [10, 20]);
});

test('faces decide the floor: shelf 30, pack 10, 12 faces → Mpl 20', () => {
  assert.equal(recommend(inp(10, 30, 12)).recommended.mpl, 20);
});

test('shelf too small for a pack plus one per face is impossible, with fixes', () => {
  const r = recommend(inp(8, 6, 1));
  assert.equal(r.status, 'impossible');
  assert.deepEqual(r.fix, { hyllstorlek: 9, forpSt: 5 });
});

test('no pack fix when the faces alone fill the shelf', () => {
  const r = recommend(inp(4, 6, 6));
  assert.equal(r.status, 'impossible');
  assert.deepEqual(r.fix, { hyllstorlek: 10, forpSt: null });
});

test('large shelves stay fast', () => {
  const t = Date.now();
  recommend(inp(20000, 5_000_000, 3));
  recommend(inp(20000, 100, 3));
  assert.ok(Date.now() - t < 200);
});

test('compareCurrent verdicts', () => {
  const over = compareCurrent(nuggets, 6);
  assert.equal(over.verdict, 'over');
  assert.equal(over.overBy, 4);
  assert.equal(compareCurrent(nuggets, 2).verdict, 'low');    // fits, but a face goes empty
  assert.equal(compareCurrent(nuggets, 10).verdict, 'ok');
  assert.equal(compareCurrent(nuggets, 18).verdict, 'invalid');
  assert.equal(compareCurrent(nuggets, 6.5).verdict, 'invalid');
  assert.equal(compareCurrent(nuggets, 18).evaluation, null);
});
