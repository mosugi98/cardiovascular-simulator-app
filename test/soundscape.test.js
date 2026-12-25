import test from 'node:test';
import assert from 'node:assert/strict';
import { soundPlan } from '../src/ui/photo/soundscape.js';

const state = (o = {}, v = {}) => ({ status: 'active', severity: 0.35, flags: {}, vitals: { hr: 90, sbp: 150, dbp: 90, spo2: 97, rr: 20, temp: 36.8, ...v }, ...o });

test('the monitor is silent until it is attached, then follows heart rate and saturation', () => {
  assert.equal(soundPlan(state(), { attached: false }).beep, null);
  const good = soundPlan(state(), { attached: true }).beep;
  const low = soundPlan(state({}, { spo2: 86 }), { attached: true }).beep;
  assert.equal(good.every, 60 / 90);
  assert.ok(low.freq < good.freq);
});

test('an alarm sounds only for an attached monitor with an abnormal value', () => {
  assert.equal(soundPlan(state(), { attached: true }).alarm, null);
  assert.equal(soundPlan(state({}, { spo2: 80 }), { attached: false }).alarm, null);
  assert.ok(soundPlan(state({}, { spo2: 80 }), { attached: true }).alarm);
});

test('the patient breathes, groans in pain and stops groaning after reperfusion', () => {
  const pain = soundPlan(state(), { attached: false });
  assert.equal(pain.breath.every, 3);
  assert.ok(pain.groan);
  assert.equal(soundPlan(state({ flags: { reperfused: true } }), { attached: true }).groan, false);
});

test('after death there is resuscitation instead of breathing', () => {
  const p = soundPlan(state({ status: 'dead' }, { hr: 0, rr: 0 }), { attached: true });
  assert.equal(p.cpr, true);
  assert.equal(p.breath, null);
  assert.equal(p.beep, null);
  assert.equal(p.groan, false);
});
