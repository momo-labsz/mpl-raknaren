import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNumber, validateInputs, evaluateMpl, recommend, compareCurrent,
} from '../src/calc.js';

const nuggets = { snittPerDag: 1.8, leveransdagar: 3, forpSt: 8, hyllstorlek: 18, faces: 3 };
const inp = (snittPerDag, leveransdagar, forpSt, hyllstorlek, faces) =>
  ({ snittPerDag, leveransdagar, forpSt, hyllstorlek, faces });
const near = (a, b) => Math.abs(a - b) < 1e-9;

test('parseNumber accepts comma and point, rejects junk and negatives', () => {
  assert.equal(parseNumber('1,8'), 1.8);
  assert.equal(parseNumber(' 1.8 '), 1.8);
  assert.equal(parseNumber('16'), 16);
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('abc'), null);
  assert.equal(parseNumber('-2'), null);
});

test('validateInputs reports missing and bad fields', () => {
  const r = validateInputs({ snittPerDag: '1,8', leveransdagar: '', forpSt: '8,5', hyllstorlek: '18', faces: '3' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, ['leveransdagar']);
  assert.deepEqual(r.errors, ['forpSt']);
});

test('validateInputs parses a full nuggets form', () => {
  const r = validateInputs({ snittPerDag: '1,8', leveransdagar: '3', forpSt: '8', hyllstorlek: '18', faces: '3' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.inputs, nuggets);
});

test('evaluateMpl nuggets Mpl 6: overfills if nothing sells (6 + 16 > 18)', () => {
  const e = evaluateMpl(nuggets, 6);
  assert.equal(e.packs, 2);
  assert.ok(near(e.before, 0.6));
  assert.ok(near(e.after, 16.6));
  assert.equal(e.worstAfter, 22);
  assert.equal(e.fits, false);
  assert.equal(e.onePerFace, false);
});

test('evaluateMpl nuggets Mpl 9 overstocks', () => {
  const e = evaluateMpl(nuggets, 9);
  assert.equal(e.fits, false);
  assert.ok(near(e.after, 19.6));
});

test('recommend nuggets → 10, the only Mpl where a full pack fits even with no sales', () => {
  const r = recommend(nuggets);
  assert.equal(r.status, 'ok');
  assert.equal(r.recommended.mpl, 10);
  assert.deepEqual(r.working, [10]);
});

test('exact fit is not overstock; Mpl near the shelf size is', () => {
  assert.equal(evaluateMpl(inp(0, 3, 8, 18, 1), 10).fits, true);   // 10 + 8 = 18
  assert.equal(evaluateMpl(inp(6, 3, 8, 18, 1), 17).fits, false);  // 17 + 8 = 25, sales don't make room
});

test('zero sales still gives a recommendation', () => {
  const r = recommend(inp(0, 3, 8, 18, 3));
  assert.equal(r.status, 'ok');
  assert.equal(r.recommended.mpl, 10);
  assert.deepEqual(r.working, [10]);
});

test('shelf smaller than a pack is impossible, with fixes', () => {
  const r = recommend(inp(0, 2, 8, 6, 1));
  assert.equal(r.status, 'impossible');
  assert.deepEqual(r.fix, { hyllstorlek: 9, forpSt: 5 });
});

test('low: nothing leaves one per face, picks highest Mpl that fits', () => {
  const r = recommend(inp(3, 3, 8, 18, 10));
  assert.equal(r.status, 'low');
  assert.equal(r.recommended.mpl, 10);
  assert.deepEqual(r.working, []);
});

test('compareCurrent verdicts', () => {
  const over = compareCurrent(nuggets, 6);
  assert.equal(over.verdict, 'over');
  assert.equal(over.overBy, 4);                       // 6 + 16 − 18
  assert.equal(compareCurrent(nuggets, 12).verdict, 'over');
  assert.equal(compareCurrent(nuggets, 2).verdict, 'empty');  // 2 + 16 = 18 fits, but shelf empty while waiting
  assert.equal(compareCurrent(inp(1.8, 3, 8, 18, 6), 10).verdict, 'low');
  assert.equal(compareCurrent(nuggets, 10).verdict, 'ok');
  assert.equal(compareCurrent(nuggets, 18).verdict, 'invalid');
  assert.equal(compareCurrent(nuggets, 18).evaluation, null);
});

test('empty shelf cannot go below zero: high sales + small shelf is impossible', () => {
  // shelf runs empty while waiting, then 8 arrive on a 6-item shelf → 2 above it
  const r = recommend(inp(1.8, 3, 8, 6, 3));
  assert.equal(r.status, 'impossible');
});

test('after delivery counts from an empty shelf, never from negative stock', () => {
  const e = evaluateMpl(inp(10, 3, 8, 18, 3), 10);
  assert.ok(near(e.after, 8));
  assert.ok(near(evaluateMpl(nuggets, 0).after, 24));
  assert.equal(compareCurrent(nuggets, 0).verdict, 'over');
});

test('a number still being typed ("1," / "2.") counts as missing, not an error', () => {
  const r = validateInputs({ snittPerDag: '1,', leveransdagar: '3', forpSt: '8', hyllstorlek: '18', faces: '2.' });
  assert.deepEqual(r.missing, ['snittPerDag', 'faces']);
  assert.deepEqual(r.errors, []);
});

test('nuggets with 2 delivery days: Mpl 10, 6,4 left before delivery', () => {
  const r = recommend({ ...nuggets, leveransdagar: 2 });
  assert.equal(r.recommended.mpl, 10);
  assert.ok(near(r.recommended.before, 6.4));
});
