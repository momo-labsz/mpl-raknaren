import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatNumber, formatRanges, fill } from '../src/format.js';

test('formatNumber: decimal comma, one decimal, no trailing ,0', () => {
  assert.equal(formatNumber(4.6), '4,6');
  assert.equal(formatNumber(16), '16');
  assert.equal(formatNumber(0.6000000001), '0,6');
  assert.equal(formatNumber(16.6), '16,6');
  assert.equal(formatNumber(16.6000000000001), '16,6');
});

test('formatNumber: below zero shows as 0 (shelf empty)', () => {
  assert.equal(formatNumber(-0.4), '0');
  assert.equal(formatNumber(-0.04), '0');
});

test('formatRanges groups consecutive numbers with an en dash', () => {
  assert.equal(formatRanges([10, 11, 12, 13, 14, 15]), '10–15');
  assert.equal(formatRanges([2, 3, 4, 7]), '2–4, 7');
  assert.equal(formatRanges([5]), '5');
  assert.equal(formatRanges([]), '');
});

test('fill replaces {placeholders}', () => {
  assert.equal(fill('Efter leverans: {y} av {H}', { y: '12,6', H: 18 }), 'Efter leverans: 12,6 av 18');
});
