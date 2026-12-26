import test from 'node:test';
import assert from 'node:assert/strict';
import { getCase } from '../src/cases/index.js';
import { MODES, createSim, advance, perform } from '../src/engine/sim.js';
import { ORDERS, FAMILY, CONSENT, CALL, pendingFamily, nurseAlert, caution } from '../src/cases/stemiTeam.js';

const def = getCase('stemi-anterior');
const fresh = () => createSim(def, MODES.LEARNING);
const words = (t) => t.split(/\s+/).length;
const lists = [...Object.values(ORDERS).flatMap((o) => [o.doses, o.routes]), ...FAMILY.map((f) => f.options), ...CONSENT.map((c) => c.options), CALL.options];

test('every choice list has at most three short answers and one right one', () => {
  for (const list of lists) {
    assert.ok(list.length >= 2 && list.length <= 3);
    assert.equal(list.filter((o) => o.good).length, 1, list.map((o) => o.text).join(' / '));
    for (const o of list) assert.ok(words(o.text) <= 10, o.text);
  }
  for (const q of [...FAMILY, ...CONSENT]) assert.ok(words(q.ask) <= 15, q.ask);
});

test('the family asks at least three times over a case, each question once', () => {
  const s = fresh();
  const asked = [];
  const next = () => { const m = pendingFamily(s); if (m) { asked.push(m.id); s.flags.answered = [...(s.flags.answered ?? []), m.id]; } };
  next();
  assert.deepEqual(asked, []);
  perform(def, s, 'ecg12'); next(); next(); next();
  s.flags.reperfused = true; next(); next();
  assert.deepEqual(asked, ['arrival', 'ecg', 'after']);
});

test('the family does not ask anything while the team is resuscitating', () => {
  const s = fresh();
  perform(def, s, 'ecg12');
  s.flags.arrest = { rosc: false };
  assert.equal(pendingFamily(s), null);
});

test('the artery is not opened until consent is given, when consent is asked for', () => {
  const s = fresh();
  s.flags.needConsent = true;
  perform(def, s, 'cathLab');
  advance(def, s, 35);
  assert.ok(!s.flags.reperfused);
  s.flags.consent = true;
  advance(def, s, 1);
  assert.ok(s.flags.reperfused);
});

test('the nurse reports each change once', () => {
  const s = fresh();
  const seen = new Set();
  assert.equal(nurseAlert(s, seen), null);
  s.severity = 0.55;
  assert.match(nurseAlert(s, seen), /makin/);
  assert.equal(nurseAlert(s, seen), null);
});

test('the nurse questions unsafe orders only', () => {
  const s = fresh();
  assert.equal(caution(def, s, 'aspirin'), null);
  assert.match(caution(def, s, 'oxygen'), /Saturasi/);
  assert.ok(caution(def, s, 'fluids'));
  s.vitals.sbp = 90;
  assert.match(caution(def, s, 'nitro'), /Tensi/);
});
