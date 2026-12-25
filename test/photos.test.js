import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const CODES = ['A1', 'A2', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'D1', 'Z1', 'Z2', 'Z3'];
const file = (c) => new URL(`../img/stemi/${c}.webp`, import.meta.url);

test('every STEMI picture exists and together they stay under 8 MB', () => {
  let total = 0;
  for (const c of CODES) {
    assert.ok(fs.existsSync(file(c)), `missing ${c}.webp`);
    total += fs.statSync(file(c)).size;
  }
  assert.ok(total < 8 * 1024 * 1024, `total is ${total} bytes`);
});
