import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNumber, validateInputs, evaluateMpl, recommend, compareCurrent,
} from '../src/calc.js';

// The system orders in time, so the delivery arrives when the Mpl is still on the shelf.
// It orders Hyllstorlek − Mpl, rounded up to whole packs.
// The Mpl must keep one item per face and cover at least one day's sales.
const nuggets = { snittPerDag: 1.8, forpSt: 8, hyllstorlek: 18, faces: 3 };
const inp = (snittPerDag, forpSt, hyllstorlek, faces) => ({ snittPerDag, forpSt, hyllstorlek, faces });

test('parseNumber accepts comma and point, rejects junk and negatives', () => {
  assert.equal(parseNumber('1,8'), 1.8);
  assert.equal(parseNumber(' 1.8 '), 1.8);
  assert.equal(parseNumber('16'), 16);
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('abc'), null);
  assert.equal(parseNumber('-2'), null);
});

test('validateInputs parses a full nuggets form', () => {
  const r = validateInputs({ snittPerDag: '1,8', forpSt: '8', hyllstorlek: '18', faces: '3' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.inputs, nuggets);
});

test('validateInputs: Snitt/dag may be a decimal or 0; the others are whole numbers ≥ 1', () => {
  assert.equal(validateInputs({ snittPerDag: '0', forpSt: '8', hyllstorlek: '18', faces: '3' }).ok, true);
  const r = validateInputs({ snittPerDag: 'abc', forpSt: '8,5', hyllstorlek: '', faces: '0' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, ['hyllstorlek']);
  assert.deepEqual(r.errors, ['snittPerDag', 'forpSt', 'faces']);
});

test('a number still being typed ("1," / "8,") counts as missing, not an error', () => {
  const r = validateInputs({ snittPerDag: '1,', forpSt: '8,', hyllstorlek: '18', faces: '3' });
  assert.deepEqual(r.missing, ['snittPerDag', 'forpSt']);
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
  const r = recommend(inp(1, 10, 30, 3));
  assert.equal(r.recommended.mpl, 10);
  assert.equal(r.recommended.packs, 2);
  assert.deepEqual(r.working, [10, 20]);
});

test('faces decide the floor: shelf 30, pack 10, 12 faces → Mpl 20', () => {
  assert.equal(recommend(inp(1, 10, 30, 12)).recommended.mpl, 20);
});

test('sales decide the floor: selling 12 a day on shelf 30, pack 10 → Mpl 20', () => {
  const r = recommend(inp(12, 10, 30, 3));
  assert.equal(r.recommended.mpl, 20);
  assert.deepEqual(r.working, [20]);
  assert.equal(r.minMpl, 12);
});

test("boss's example: pack 15, shelf 18, 2 faces → Mpl 3 is fine up to 3 sold a day", () => {
  assert.equal(recommend(inp(2, 15, 18, 2)).recommended.mpl, 3);
  assert.equal(recommend(inp(3, 15, 18, 2)).recommended.mpl, 3);
});

test("boss's example: selling 3,5 a day needs Mpl 4, which this shelf and pack can't fit", () => {
  const r = recommend(inp(3.5, 15, 18, 2));
  assert.equal(r.status, 'impossible');
  assert.equal(r.minMpl, 4);
  assert.equal(r.minReason, 'sales');
  assert.deepEqual(r.fix, { hyllstorlek: 19, forpSt: 14 });
});

test('shelf too small for a pack plus one per face is impossible, with fixes', () => {
  const r = recommend(inp(0, 8, 6, 1));
  assert.equal(r.status, 'impossible');
  assert.equal(r.minReason, 'faces');
  assert.deepEqual(r.fix, { hyllstorlek: 9, forpSt: 5 });
});

test('no pack fix when the faces alone fill the shelf', () => {
  const r = recommend(inp(0, 4, 6, 6));
  assert.equal(r.status, 'impossible');
  assert.deepEqual(r.fix, { hyllstorlek: 10, forpSt: null });
});

test('large shelves stay fast', () => {
  const t = Date.now();
  recommend(inp(5, 20000, 5_000_000, 3));
  recommend(inp(5, 20000, 100, 3));
  assert.ok(Date.now() - t < 200);
});

test('compareCurrent verdicts', () => {
  const over = compareCurrent(nuggets, 6);
  assert.equal(over.verdict, 'over');
  assert.equal(over.overBy, 4);
  assert.equal(compareCurrent(nuggets, 2).verdict, 'low');    // fits, but a face goes empty
  assert.equal(compareCurrent(nuggets, 10).verdict, 'ok');
  assert.equal(compareCurrent(inp(12, 10, 30, 3), 10).verdict, 'sales');  // fits, faces ok, but < 12 a day
  assert.equal(compareCurrent(nuggets, 18).verdict, 'invalid');
  assert.equal(compareCurrent(nuggets, 6.5).verdict, 'invalid');
  assert.equal(compareCurrent(nuggets, 18).evaluation, null);
});
