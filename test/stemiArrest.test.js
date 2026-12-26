import test from 'node:test';
import assert from 'node:assert/strict';
import { getCase } from '../src/cases/index.js';
import { MODES, createSim, advance, finish } from '../src/engine/sim.js';
import { debrief } from '../src/engine/score.js';
import { resus, inArrest } from '../src/cases/stemiArrest.js';
import { teamScores } from '../src/cases/stemiDebrief.js';
import { soundPlan } from '../src/ui/photo/soundscape.js';
import { pickScene } from '../src/cases/stemiPhotos.js';

const def = getCase('stemi-anterior');
function arrest() {
  const s = createSim(def, MODES.LEARNING);
  s.flags.canArrest = true;
  s.severity = 0.999;
  advance(def, s, 1);
  return s;
}

test('severity 1 starts a shockable arrest instead of ending the case, when the case is told it may', () => {
  const s = arrest();
  assert.ok(inArrest(s));
  assert.equal(s.status, 'active');
  assert.equal(s.rhythm, 'vf');
  assert.equal(s.vitals.hr, 0);
  assert.equal(pickScene(s, { attached: true }), 'B3');
  resus(def, s, 'cpr', advance);
  assert.equal(pickScene(s, { attached: true }), 'C1');
  assert.ok(soundPlan(s, { attached: true }).cpr);
  assert.equal(soundPlan(s, { attached: true }).groan, false);
});

test('a long wait stops at the minute the arrest starts', () => {
  const s = createSim(def, MODES.LEARNING);
  s.flags.canArrest = true;
  advance(def, s, 300);
  assert.ok(inArrest(s));
  assert.equal(s.t, s.flags.arrest.at);
});

test('early CPR and defibrillation bring back a pulse on the second shock', () => {
  const s = arrest();
  resus(def, s, 'cpr', advance);
  resus(def, s, 'shock');
  assert.ok(inArrest(s));
  assert.match(resus(def, s, 'shock'), /RJP/); // no second shock without a cycle of CPR
  resus(def, s, 'cpr', advance);
  resus(def, s, 'shock');
  assert.ok(!inArrest(s));
  assert.equal(s.rhythm, 'sinus');
  assert.ok(s.vitals.hr > 40);
  assert.equal(pickScene(s, { attached: true }), 'C2');
});

test('with a running clock a second shock waits for the two minutes of CPR to pass', () => {
  const s = arrest();
  resus(def, s, 'cpr');
  resus(def, s, 'shock'); // the first shock needs no full cycle
  resus(def, s, 'cpr');
  assert.match(resus(def, s, 'shock'), /RJP/);
  assert.match(resus(def, s, 'cpr'), /masih berjalan/);
  assert.ok(inArrest(s));
  advance(def, s, 2);
  resus(def, s, 'shock');
  assert.ok(!inArrest(s));
});

test('a late resuscitation also needs epinephrine, and none at all ends in death', () => {
  const s = arrest();
  advance(def, s, 2); // with the CPR cycle, the first shock comes too late to count as early
  resus(def, s, 'cpr', advance);
  for (let i = 0; i < 2; i++) { resus(def, s, 'shock'); resus(def, s, 'cpr', advance); }
  assert.ok(inArrest(s));
  resus(def, s, 'epinephrine');
  resus(def, s, 'shock');
  assert.ok(!inArrest(s));

  const lost = arrest();
  advance(def, lost, 12);
  assert.equal(lost.status, 'dead');
});

test('team and communication are scored from what was done, apart from the clinical score', () => {
  const s = createSim(def, MODES.LEARNING);
  s.flags.comms = [];
  finish(def, s);
  const none = teamScores(s, debrief(def, s));
  assert.equal(none.team, 0);
  assert.equal(none.communication, 0);

  s.flags.comms = [
    ...['order', 'order', 'order', 'order', 'call'].map((kind) => ({ kind, good: true })),
    ...['family', 'family', 'family', 'consent', 'consent'].map((kind) => ({ kind, good: true })),
  ];
  s.log.push({ t: 1, id: 'history', kind: 'history', label: def.history.asks.allergies }, { t: 2, id: 'history', kind: 'history', label: def.history.asks.complaint });
  const all = teamScores(s, debrief(def, s));
  assert.equal(all.team, 100);
  assert.equal(all.communication, 100);
});
