import test from 'node:test';
import assert from 'node:assert/strict';
import { PHOTO, pickScene, pickCloseup, patientLine } from '../src/cases/stemiPhotos.js';

const state = (o = {}) => ({ status: 'active', severity: 0.35, t: 0, flags: {}, given: {}, ...o });
const off = { attached: false };
const on = { attached: true };

test('the scene follows the patient and the equipment', () => {
  assert.equal(pickScene(state(), off), 'A2');
  assert.equal(pickScene(state({ flags: { nitroAt: 0 }, t: 5 }), off), 'A1');
  assert.equal(pickScene(state(), on), 'B1');
  assert.equal(pickScene(state({ flags: { nitroAt: 0 }, t: 5 }), on), 'B2');
  assert.equal(pickScene(state({ flags: { nitroAt: 0 }, t: 40 }), on), 'B1');
  assert.equal(pickScene(state({ severity: 0.7 }), on), 'B3');
  assert.equal(pickScene(state({ severity: 0.7, given: { oxygen: 1 } }), on), 'B4');
  assert.equal(pickScene(state({ flags: { reperfused: true }, severity: 0.4 }), on), 'B2');
  assert.equal(pickScene(state({ flags: { reperfused: true }, severity: 0.2, status: 'stabilized' }), on), 'D1');
  assert.equal(pickScene(state({ status: 'dead', severity: 1 }), on), 'C1');
});

test('the close-up matches the condition', () => {
  assert.equal(pickCloseup(state()), 'Z1');
  assert.equal(pickCloseup(state({ severity: 0.7 })), 'Z2');
  assert.equal(pickCloseup(state({ flags: { reperfused: true } })), 'Z3');
});

test('patient lines are at most 15 words', () => {
  const states = [state(), state({ severity: 0.55 }), state({ severity: 0.8 }), state({ flags: { reperfused: true } }), state({ flags: { nitroAt: 0 } })];
  for (const s of states) {
    const line = patientLine(s);
    assert.ok(line && line.split(/\s+/).length <= 15, line);
  }
  assert.equal(patientLine(state({ status: 'dead' })), '');
});

test('every hotspot is at least 44 px on a 360 px wide picture and lies inside it', () => {
  const height = 360 / PHOTO.ratio;
  for (const scene of ['A1', 'A2', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'D1']) {
    const spots = PHOTO.hotspots(scene);
    assert.ok(spots.some((z) => z.id === 'patient'), `${scene} has no patient`);
    for (const z of spots) {
      assert.ok((z.w / 100) * 360 >= 44, `${scene} ${z.id} too narrow`);
      assert.ok((z.h / 100) * height >= 44, `${scene} ${z.id} too low`);
      assert.ok(z.x - z.w / 2 >= 0 && z.x + z.w / 2 <= 100.01, `${scene} ${z.id} outside`);
    }
  }
});
