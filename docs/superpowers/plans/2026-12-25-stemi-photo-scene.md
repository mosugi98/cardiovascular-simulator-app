# STEMI Photo Scene (Stage 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Play the anterior STEMI case on a full-screen photo scene where the learner touches people and equipment (PRD F1, F2, F4).

**Architecture:** A case with a `photo` property is played by `src/ui/photo/play.js`; the other eight cases keep the current view. Which photo to show is a pure function in `src/cases/stemiPhotos.js`; the engine (`src/engine/`) does not change.

**Tech Stack:** Plain ES modules, no build step, no dependencies. `node --test` for tests. Python with Pillow once, to make the WebP files.

## Global Constraints
- Static site; no requests to other domains.
- Phone portrait from 360 px wide, and laptop; Chrome, Edge, Firefox. No sideways scrolling.
- Every touchable object is at least 44 × 44 px, has an accessible name, and works with the keyboard.
- At most one speech bubble at a time, at most 15 words.
- UI text in Indonesian; standard medical terms stay in English. (Case findings, history answers and the debrief stay English until stage 3.)
- Monitor traces and the 12-lead ECG are drawn by code.
- Animation is off when the user asks for reduced motion.
- Initial download for the case at most 8 MB.
- Pictures are labelled "simulasi"; the case stays labelled not clinically reviewed.
- Commits are local only. Do not push.

**Out of this plan:** nurse closed loop, family dialogue, consent, phone report (stage 3); VF resuscitation (stage 4); three scores (stage 5); audio files, offline (stage 6); sweat animation (with stage 6).

## File Structure
| File | Responsibility |
|---|---|
| `tools/photos.py` | Turn the source JPEGs into `img/stemi/*.webp` |
| `src/cases/stemiPhotos.js` | Pure data and choice of photo, hotspots, patient lines |
| `src/ui/dom.js` | The `h()` helper, shared |
| `src/ui/photo/stage.js` | The photo with its hotspot buttons |
| `src/ui/photo/sheet.js` | One bottom panel at a time |
| `src/ui/photo/play.js` | Run the case: engine, sheets, bubble |
| `photo.css` | Styles of the photo view only |

---

### Task 1: Branch and web images

**Files:**
- Create: `tools/photos.py`, `img/stemi/` (12 files), `test/photos.test.js`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `img/stemi/{A1,A2,B1,B2,B3,B4,C1,C2,D1,Z1,Z2,Z3}.webp`

- [ ] **Step 1: Branch, ignore the source pictures, commit the documents**

```bash
git checkout -b stemi-photo
printf '\nuji-gambar/\n' >> .gitignore
git add .gitignore PRD.md docs
git commit -m "docs: PRD, image list and plan for the STEMI photo scene"
```

- [ ] **Step 2: Write the failing test** — `test/photos.test.js`

```js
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
```

- [ ] **Step 3: Run** `node --test test/photos.test.js` — expected FAIL `missing A1.webp`.

- [ ] **Step 4: Write `tools/photos.py`**

```python
"""Make the web pictures of the STEMI case from the originals in uji-gambar/."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCES = {
    "A1": "04-dasar-bersih", "A2": "A2", "B1": "B1", "B2": "B2", "B3": "B3", "B4": "B4",
    "C1": "C1", "C2": "C2", "D1": "D1", "Z1": "Z1", "Z2": "05-dekat-memburuk", "Z3": "Z3",
}

out = ROOT / "img" / "stemi"
out.mkdir(parents=True, exist_ok=True)
for code, name in SOURCES.items():
    with Image.open(ROOT / "uji-gambar" / f"{name}.jpeg") as im:
        im.convert("RGB").save(out / f"{code}.webp", "WEBP", quality=80, method=6)
    print(code, (out / f"{code}.webp").stat().st_size)
```

- [ ] **Step 5: Run** `python tools/photos.py` (if Pillow is missing, ask the owner before `pip install pillow`), then `node --test test/photos.test.js` — expected PASS.

- [ ] **Step 6: Commit**

```bash
git add tools/photos.py img test/photos.test.js
git commit -m "feat: add the STEMI case pictures"
```

---

### Task 2: Which photo, which hotspots, what the patient says

**Files:**
- Create: `src/cases/stemiPhotos.js`, `test/stemiPhotos.test.js`
- Modify: `src/cases/stemi.js` (import and one property)

**Interfaces:**
- Produces:
  - `pickScene(s, ui) -> string` where `s` is the sim state and `ui = { attached: boolean }`
  - `pickCloseup(s) -> 'Z1'|'Z2'|'Z3'`
  - `patientLine(s) -> string` (empty when dead)
  - `PHOTO = { dir, ratio, pickScene, pickCloseup, patientLine, hotspots(scene), sites, monitorScreen(scene) }`
  - hotspot: `{ id, name, x, y, w, h }` in percent of the picture, `x,y` is the centre; ids: `patient, monitor, nurse, doctor, wife, ecg, cart`
  - site: `{ id, name, action, area?, x, y }`

- [ ] **Step 1: Write the failing test** — `test/stemiPhotos.test.js`

```js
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
```

- [ ] **Step 2: Run** `node --test test/stemiPhotos.test.js` — expected FAIL, module not found.

- [ ] **Step 3: Write `src/cases/stemiPhotos.js`**

```js
// Photos of the anterior STEMI case. Pure data and choices, so they can be tested without a browser.

const NITRO_MIN = 30;
const BAD = 0.6;

const relieved = (s) => !!s.flags.reperfused || (s.flags.nitroAt != null && s.t - s.flags.nitroAt < NITRO_MIN);

export function pickScene(s, { attached }) {
  if (s.status === 'dead') return 'C1';
  if (s.flags.reperfused) return s.status === 'stabilized' ? 'D1' : 'B2';
  if (!attached) return relieved(s) ? 'A1' : 'A2';
  if (s.severity > BAD) return s.given.oxygen || s.given.niv ? 'B4' : 'B3';
  return relieved(s) ? 'B2' : 'B1';
}

export function pickCloseup(s) {
  if (s.status === 'dead' || (!s.flags.reperfused && s.severity > BAD)) return 'Z2';
  return relieved(s) ? 'Z3' : 'Z1';
}

export function patientLine(s) {
  if (s.status === 'dead') return '';
  if (s.flags.reperfused) return 'Nyerinya jauh berkurang, Dok. Terima kasih.';
  if (s.severity > 0.7) return 'Dok, saya seperti mau pingsan...';
  if (s.severity > 0.5) return 'Makin berat, Dok. Saya mual.';
  if (relieved(s)) return 'Agak enakan, Dok, tapi masih terasa.';
  return 'Aduh Dok... dada saya seperti ditindih.';
}

const spot = (id, name, x, y, w, h) => ({ id, name, x, y, w, h });
const person = { nurse: 'Perawat', doctor: 'Dokter jaga', wife: 'Istri pasien' };

// Centre and size in percent. A, B and C2 share one camera angle; C1 and D1 have their own.
const ROOM = [
  spot('patient', 'Pasien', 47.5, 55, 30, 15),
  spot('monitor', 'Monitor', 27, 34.5, 14, 7),
  spot('nurse', person.nurse, 17.5, 55, 20, 22),
  spot('wife', person.wife, 63, 46, 14, 10),
  spot('doctor', person.doctor, 78, 48, 18, 20),
  spot('ecg', 'Mesin EKG', 90, 62, 15, 7),
  spot('cart', 'Troli obat', 93, 54, 13, 7),
];
const CPR = [
  spot('patient', 'Pasien', 45, 65, 34, 18),
  spot('monitor', 'Monitor', 42, 28, 15, 8),
  spot('nurse', person.nurse, 23, 44, 24, 17),
  spot('doctor', person.doctor, 68, 45, 26, 24),
  spot('wife', person.wife, 87, 45, 14, 20),
  spot('ecg', 'Mesin EKG', 45, 47, 14, 7),
  spot('cart', 'Troli obat', 93, 55, 13, 14),
];
const CORRIDOR = [
  spot('patient', 'Pasien', 45, 56, 30, 15),
  spot('monitor', 'Monitor portabel', 73, 62, 14, 7),
  spot('nurse', person.nurse, 21, 55, 18, 26),
  spot('wife', person.wife, 60, 50, 16, 18),
  spot('doctor', person.doctor, 80, 49, 20, 22),
];

export const PHOTO = Object.freeze({
  dir: 'img/stemi/',
  ratio: 756 / 1344,
  pickScene,
  pickCloseup,
  patientLine,
  hotspots: (scene) => (scene === 'C1' ? CPR : scene === 'D1' ? CORRIDOR : ROOM),
  monitorScreen: (scene) => (scene === 'C1' ? { x: 36.5, y: 25.5, w: 11, h: 5 } : scene === 'D1' ? null : { x: 22.5, y: 32.2, w: 10.3, h: 4.1 }),
  // Listening and feeling sites on the close-up. The patient's right is on the viewer's left.
  sites: Object.freeze([
    { id: 'face', name: 'Wajah dan keadaan umum', action: 'inspect', x: 51, y: 31 },
    { id: 'neck', name: 'JVP', action: 'jvp', x: 40, y: 51 },
    { id: 'aortic', name: 'Area aorta', action: 'heartSounds', area: 'aortic', x: 43, y: 68 },
    { id: 'pulmonic', name: 'Area pulmonal', action: 'heartSounds', area: 'pulmonic', x: 58, y: 68 },
    { id: 'tricuspid', name: 'Area trikuspid', action: 'heartSounds', area: 'tricuspid', x: 54, y: 83 },
    { id: 'mitral', name: 'Apeks (mitral)', action: 'heartSounds', area: 'mitral', x: 68, y: 92 },
    { id: 'lung-ur', name: 'Paru kanan atas', action: 'lungs', area: 'upper', x: 28, y: 63 },
    { id: 'lung-ul', name: 'Paru kiri atas', action: 'lungs', area: 'upper', x: 73, y: 63 },
    { id: 'lung-lr', name: 'Paru kanan bawah', action: 'lungs', area: 'lower', x: 21, y: 88 },
    { id: 'lung-ll', name: 'Paru kiri bawah', action: 'lungs', area: 'lower', x: 85, y: 85 },
  ]),
});
```

- [ ] **Step 4: Attach it to the case** — in `src/cases/stemi.js` add below the other imports:

```js
import { PHOTO } from './stemiPhotos.js';
```

and after `monitorLead: 'V2',` add:

```js
  photo: PHOTO,
```

- [ ] **Step 5: Run** `npm test` — expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/cases test/stemiPhotos.test.js
git commit -m "feat: choose STEMI photo, hotspots and patient lines from the case state"
```

---

### Task 3: Photo stage with hotspots

**Files:**
- Create: `src/ui/dom.js`, `src/ui/photo/stage.js`, `src/ui/photo/play.js`, `photo.css`
- Modify: `src/ui/app.js` (the `h` helper, `route`), `index.html`

**Interfaces:**
- Consumes: `def.photo` from Task 2.
- Produces:
  - `h(tag, attrs, ...kids)` from `src/ui/dom.js`
  - `createStage(photo, onPick) -> { el, show(code, spots), setMonitor(rect, text), say(who, text) }`
  - `renderPhotoPlay(def, mode, { show, onDone, onLeave }) -> stop()`

- [ ] **Step 1: Move the DOM helper.** Create `src/ui/dom.js`:

```js
/** Tiny DOM helper. */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
```

In `src/ui/app.js` delete the `/* ---------- tiny DOM helper ---------- */` block with its `function h`, and add:

```js
import { h } from './dom.js';
import { renderPhotoPlay } from './photo/play.js';
```

- [ ] **Step 2: Route photo cases.** In `app.js` replace the `play` line of `route()` with:

```js
  if (name === 'play' && def && Object.values(MODES).includes(b)) return def.photo ? renderPhoto(def, b) : renderPlay(def, b);
```

and add above `route()`:

```js
function renderPhoto(def, mode) {
  const stop = renderPhotoPlay(def, mode, {
    show,
    onDone: (s) => { cleanup(); cleanup = () => {}; renderDebrief(def, mode, s); },
    onLeave: () => { location.hash = '#/'; },
  });
  cleanup = stop;
}
```

In `renderDebrief`, make "Play again" work for both views:

```js
      h('button', { type: 'button', class: 'primary', onClick: () => (def.photo ? renderPhoto(def, mode) : renderPlay(def, mode)) }, 'Play again'),
```

- [ ] **Step 3: Write `src/ui/photo/stage.js`**

```js
import { h } from '../dom.js';

/** The photo, its touchable objects, the monitor readout and one speech bubble. */
export function createStage(photo, onPick) {
  const img = h('img', { class: 'ph-img', alt: '', draggable: 'false' });
  const spots = h('div', { class: 'ph-spots' });
  const monitor = h('div', { class: 'ph-monitor', 'aria-hidden': 'true', hidden: true });
  const bubble = h('p', { class: 'ph-bubble', 'aria-live': 'polite', hidden: true });
  const el = h('div', { class: 'ph-stage' }, img, monitor, spots, bubble, h('span', { class: 'ph-tag' }, 'simulasi'));
  let current = '';

  // Every picture is fetched at the start, so a change of state never shows a blank frame.
  for (const code of ['A1', 'A2', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'D1', 'Z1', 'Z2', 'Z3']) new Image().src = `${photo.dir}${code}.webp`;

  function show(code, list) {
    if (code === current) return;
    current = code;
    img.src = `${photo.dir}${code}.webp`;
    spots.replaceChildren(...list.map((z) => h('button', {
      type: 'button', class: 'ph-spot', 'aria-label': z.name,
      style: `left:${z.x - z.w / 2}%;top:${z.y - z.h / 2}%;width:${z.w}%;height:${z.h}%`,
      onClick: () => onPick(z),
    }, h('span', { 'aria-hidden': 'true' }, z.name))));
  }
  function setMonitor(rect, text) {
    monitor.hidden = !rect || !text;
    if (monitor.hidden) return;
    monitor.style.cssText = `left:${rect.x}%;top:${rect.y}%;width:${rect.w}%;height:${rect.h}%`;
    monitor.textContent = text;
  }
  function say(who, text) {
    bubble.hidden = !text;
    bubble.textContent = text ? `${who}: ${text}` : '';
  }
  return { el, show, setMonitor, say };
}
```

- [ ] **Step 4: Write a first `src/ui/photo/play.js`** (actions come in Task 4)

```js
import { h } from '../dom.js';
import { createSim } from '../../engine/sim.js';
import { createStage } from './stage.js';

export function renderPhotoPlay(def, mode, { show, onLeave }) {
  const s = createSim(def, mode);
  const ui = { attached: false };
  const stage = createStage(def.photo, (z) => stage.say('Info', z.name));
  function update() {
    const code = def.photo.pickScene(s, ui);
    stage.show(code, def.photo.hotspots(code));
    stage.say('Pasien', def.photo.patientLine(s));
  }
  show(def.name, h('div', { class: 'ph' },
    h('div', { class: 'ph-hud' }, h('button', { type: 'button', onClick: onLeave }, 'Keluar')),
    stage.el));
  update();
  return () => {};
}
```

- [ ] **Step 5: Write `photo.css`** and link it in `index.html` after `styles.css` with `<link rel="stylesheet" href="photo.css" />`.

```css
.ph { max-width: min(100%, calc((100dvh - 140px) * 0.5625)); min-width: min(100%, 320px); margin: 0 auto; }
.ph-hud { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; padding: 4px 0; }
.ph-hud button { min-height: 44px; min-width: 44px; }
.ph-stage { position: relative; aspect-ratio: 756 / 1344; overflow: hidden; border-radius: 12px; background: #111; }
.ph-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ph-spots { position: absolute; inset: 0; }
.ph-spot { position: absolute; min-width: 44px; min-height: 44px; padding: 0; background: transparent; border: 2px solid transparent; border-radius: 16px; color: transparent; font-size: .75rem; }
.ph-spot:hover, .ph-spot:focus-visible, .ph-help .ph-spot { border-color: #fff; color: #fff; text-shadow: 0 0 4px #000, 0 0 4px #000; background: rgb(0 0 0 / .18); }
.ph-monitor { position: absolute; display: flex; align-items: center; justify-content: center; text-align: center; white-space: pre; line-height: 1.1; color: #5dffa0; font: 700 clamp(7px, 2.4cqw, 12px)/1.1 monospace; pointer-events: none; }
.ph-bubble { position: absolute; left: 4%; right: 4%; top: 3%; margin: 0; padding: 8px 12px; border-radius: 14px; background: #fff; color: #111; font-weight: 600; box-shadow: 0 4px 14px rgb(0 0 0 / .35); pointer-events: none; }
.ph-tag { position: absolute; right: 6px; bottom: 6px; font-size: .7rem; color: #fff; text-shadow: 0 0 3px #000; }
.ph-stage { container-type: inline-size; }
```

- [ ] **Step 6: Check in the browser.** Run `python -m http.server 8123`, open `http://localhost:8123/#/play/stemi-anterior/learning`. Expected: the photo with the patient bubble; tapping an object names it; Tab reaches every object. At 360 px wide there is no sideways scroll. Adjust percentages in `stemiPhotos.js` where a hotspot misses its object, then `npm test`. Open `#/case/svt`-like other cases and confirm the old view still works.

- [ ] **Step 7: Commit**

```bash
git add src photo.css index.html
git commit -m "feat: show the STEMI case as a photo scene with touchable objects"
```

---

### Task 4: Sheets and actions

**Files:**
- Create: `src/ui/photo/sheet.js`
- Modify: `src/ui/photo/play.js` (replace whole file), `photo.css` (append)

**Interfaces:**
- Consumes: `createStage`, `PHOTO`, `perform`, `advance`, `finish`, `menuFor`, `ask`, `suggestedQuestion`, `startTraces`, `renderEcg12`, `startEchoRenderer`, `createAudio`.
- Produces: `createSheet() -> { el, open(title, ...nodes), close(), onClose(fn) }`

- [ ] **Step 1: Write `src/ui/photo/sheet.js`**

```js
import { h } from '../dom.js';

/** A panel at the bottom of the screen. Only one is open at a time. */
export function createSheet() {
  let stops = [];
  const heading = h('h2', {});
  const body = h('div', { class: 'ph-body' });
  const closeBtn = h('button', { type: 'button', 'aria-label': 'Tutup', onClick: () => close() }, '✕');
  const el = h('dialog', { class: 'ph-sheet' }, h('div', { class: 'ph-bar' }, heading, closeBtn), body);
  function release() { stops.forEach((fn) => fn()); stops = []; }
  function close() { release(); if (el.open) el.close(); }
  el.addEventListener('close', release);
  function open(title, ...nodes) {
    release();
    heading.textContent = title;
    body.replaceChildren(...nodes.flat().filter(Boolean));
    if (!el.open) el.showModal();
  }
  return { el, open, close, onClose: (fn) => stops.push(fn) };
}
```

- [ ] **Step 2: Replace `src/ui/photo/play.js`**

```js
import { h } from '../dom.js';
import { MODES, CHALLENGE_SIM_MIN_PER_SEC, createSim, advance, perform, finish, menuFor } from '../../engine/sim.js';
import { startTraces } from '../ecg.js';
import { renderEcg12 } from '../ecg12.js';
import { startEchoRenderer } from '../echo.js';
import { createAudio } from '../audio.js';
import { ask, suggestedQuestion } from '../history.js';
import { createStage } from './stage.js';
import { createSheet } from './sheet.js';

const audio = createAudio();

export function renderPhotoPlay(def, mode, { show, onDone, onLeave }) {
  const s = createSim(def, mode);
  const ui = { attached: false };
  const sheet = createSheet();
  let ended = false;
  let spoken = null; // { who, text } from the last action; cleared by the next patient change
  let lastLine = '';
  let doneTimer = null;
  const clock = h('span', { class: 'ph-clock' });
  const stage = createStage(def.photo, pick);

  const button = (label, onClick, cls) => h('button', { type: 'button', class: cls, onClick }, label);

  function update() {
    const code = def.photo.pickScene(s, ui);
    stage.show(code, def.photo.hotspots(code));
    stage.setMonitor(def.photo.monitorScreen(code), ui.attached
      ? `${Math.round(s.vitals.hr)}  ${Math.round(s.vitals.spo2)}%\n${Math.round(s.vitals.sbp)}/${Math.round(s.vitals.dbp)}` : '');
    clock.textContent = `Menit ${Math.floor(s.t)}`;
    const line = def.photo.patientLine(s);
    if (line !== lastLine) { lastLine = line; spoken = null; }
    if (spoken) stage.say(spoken.who, spoken.text);
    else stage.say('Pasien', line);
    if (s.status !== 'active' && !ended) {
      ended = true;
      sheet.close();
      doneTimer = setTimeout(() => onDone(s), 2500);
    }
  }

  /** Carry out an action, then let the learner read the result only if they open it. */
  function act(id, opts = {}) {
    if (s.status !== 'active') return;
    const r = perform(def, s, id, opts);
    if (!r.ok) { spoken = { who: 'Info', text: 'Tindakan itu tidak tersedia sekarang.' }; update(); return; }
    const failed = /^The patient deteriorated/.test(r.entry.text ?? '');
    spoken = { who: 'Perawat', text: 'Sudah dikerjakan, Dok.' };
    update();
    if (ended) return;
    if (id === 'ecg12' && !failed) return showEcg(r.entry);
    if (id === 'echo' && !failed) return showEcho();
    sheet.open(opts.label ?? r.entry.label, h('p', {}, r.entry.text), sound(id, opts.area));
  }

  function sound(id, area) {
    if (id !== 'heartSounds' && id !== 'lungs') return null;
    return button('▶ Dengarkan (simulasi)', () => {
      const snd = def.sounds(s, area);
      if (id === 'heartSounds') audio.playHeart(snd.heart, s.vitals.hr);
      else audio.playLungs(snd.lungs);
    });
  }

  function showEcg(entry) {
    const canvas = h('canvas', { class: 'paper', role: 'img', 'aria-label': `EKG 12 sadapan. ${entry.text}` });
    sheet.open('EKG 12 sadapan', h('div', { class: 'ph-scroll', tabindex: '0' }, canvas),
      h('details', {}, h('summary', {}, 'Bacaan'), h('p', {}, entry.text)));
    renderEcg12(canvas, { rhythm: s.rhythm, hr: s.vitals.hr, ecg: { ...s.ecg }, heading: `Menit ${Math.floor(entry.t)}` });
  }

  function showEcho() {
    const canvas = h('canvas', { class: 'echo', role: 'img', 'aria-label': def.echo(s).caption });
    sheet.open('Echo', canvas, h('details', {}, h('summary', {}, 'Bacaan'), h('p', {}, def.echo(s).caption)));
    const r = startEchoRenderer(canvas, () => ({ echo: def.echo(s), hr: s.vitals.hr, rhythm: s.rhythm, frozen: false }));
    sheet.onClose(() => r.stop());
  }

  function showMonitor() {
    if (!ui.attached) {
      sheet.open('Monitor', button('Pasang monitor', () => {
        ui.attached = true;
        spoken = { who: 'Perawat', text: 'Monitor terpasang, Dok.' };
        sheet.close();
        update();
      }, 'primary'));
      return;
    }
    const ecg = h('canvas', { class: 'ecg', role: 'img', 'aria-label': 'Gelombang EKG' });
    const pleth = h('canvas', { class: 'pleth', 'aria-hidden': 'true' });
    const v = s.vitals;
    sheet.open('Monitor',
      h('p', { class: 'ph-vitals' }, `HR ${Math.round(v.hr)} · TD ${Math.round(v.sbp)}/${Math.round(v.dbp)} · SpO2 ${Math.round(v.spo2)}% · RR ${Math.round(v.rr)}`),
      h('div', { class: 'ph-traces' }, ecg, pleth));
    const t = startTraces([{ canvas: ecg, color: '#4be38f', kind: 'ecg' }, { canvas: pleth, color: '#5ed4f0', kind: 'pleth' }],
      () => ({ rhythm: s.rhythm, hr: s.vitals.hr, ecg: s.ecg, pulsePressure: s.vitals.sbp - s.vitals.dbp }));
    sheet.onClose(() => t.stop());
  }

  function showPatient() {
    const img = h('img', { src: `${def.photo.dir}${def.photo.pickCloseup(s)}.webp`, alt: 'Pasien dari dekat (simulasi)' });
    img.style.setProperty('--breath', `${Math.max(1.2, 60 / Math.max(6, s.vitals.rr))}s`);
    const sites = def.photo.sites.map((z) => h('button', {
      type: 'button', class: 'ph-site', 'aria-label': z.name, style: `left:${z.x}%;top:${z.y}%`,
      onClick: () => act(z.action, z.area ? { area: z.area, label: z.name } : {}),
    }));
    sheet.open('Pasien',
      h('div', { class: 'ph-close' }, img, sites),
      h('div', { class: 'ph-row' }, button('Raba nadi', () => act('pulses')), button('Anamnesis', showHistory)));
  }

  function showHistory() {
    const answer = h('p', { class: 'ph-answer', 'aria-live': 'polite' });
    sheet.open('Anamnesis', h('div', { class: 'ph-grid' }, def.history.chips.map((id) => button(suggestedQuestion(id), () => {
      const r = ask(def, s, suggestedQuestion(id));
      if (!r) return;
      if (r.understood) perform(def, s, 'history', { label: r.question, text: `${r.speaker}: ${r.text}` });
      answer.textContent = r.text;
      update();
    }))), answer);
  }

  function showActions(title, kind) {
    sheet.open(title, h('div', { class: 'ph-grid' },
      menuFor(mode).filter((a) => a.kind === kind).map((a) => button(a.label, () => act(a.id)))));
  }

  function pick(z) {
    if (s.status !== 'active') return;
    if (z.id === 'patient') return showPatient();
    if (z.id === 'monitor') return showMonitor();
    if (z.id === 'ecg') return act('ecg12');
    if (z.id === 'cart') return showActions('Obat dan tindakan', 'treat');
    if (z.id === 'doctor') return showActions('Pemeriksaan penunjang', 'test');
    spoken = z.id === 'wife'
      ? { who: 'Istri', text: 'Dok, suami saya kenapa?' }
      : { who: 'Perawat', text: `TD ${Math.round(s.vitals.sbp)}/${Math.round(s.vitals.dbp)}, nadi ${Math.round(s.vitals.hr)}, saturasi ${Math.round(s.vitals.spo2)} persen.` };
    update();
  }

  const help = h('button', { type: 'button', 'aria-pressed': 'false', onClick: () => {
    const on = stage.el.classList.toggle('ph-help');
    help.setAttribute('aria-pressed', String(on));
  } }, '?');
  help.setAttribute('aria-label', 'Tandai objek yang bisa disentuh');

  show(def.name, h('div', { class: 'ph' },
    h('div', { class: 'ph-hud' },
      button('Keluar', onLeave), clock, help,
      button('📞 Cath lab', () => act('cathLab')),
      mode === MODES.LEARNING ? button('Tunggu 5 mnt', () => act('wait')) : null,
      button('Selesai', () => { finish(def, s); update(); }, 'danger')),
    stage.el,
    h('p', { class: 'small muted' }, 'Simulasi belajar. Isi klinis belum ditinjau dokter.'),
    sheet.el));

  let last = performance.now();
  const timer = mode === MODES.CHALLENGE ? setInterval(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    if (s.status === 'active' && !document.hidden) { advance(def, s, Math.min(dt, 1) * CHALLENGE_SIM_MIN_PER_SEC); update(); }
  }, 200) : null;

  update();
  return () => {
    if (timer) clearInterval(timer);
    if (doneTimer) clearTimeout(doneTimer);
    sheet.close();
    audio.stop();
  };
}
```

- [ ] **Step 3: Append to `photo.css`**

```css
.ph-sheet { width: min(100%, 560px); max-width: 100%; max-height: 82dvh; margin: auto auto 0; padding: 0 12px 16px; border: 0; border-radius: 18px 18px 0 0; background: var(--bg, #fff); color: inherit; overflow: auto; }
.ph-sheet::backdrop { background: rgb(0 0 0 / .45); }
.ph-bar { position: sticky; top: 0; display: flex; justify-content: space-between; align-items: center; background: inherit; z-index: 1; }
.ph-sheet button { min-height: 44px; min-width: 44px; }
.ph-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }
.ph-row { display: flex; gap: 8px; margin-top: 8px; }
.ph-row button { flex: 1; }
.ph-close { position: relative; max-width: 340px; margin: 0 auto; overflow: hidden; border-radius: 12px; }
.ph-close img { width: 100%; display: block; transform-origin: 50% 80%; animation: ph-breath var(--breath, 4s) ease-in-out infinite; }
.ph-close .ph-site { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; padding: 0; border-radius: 50%; border: 2px solid rgb(255 255 255 / .75); background: rgb(0 0 0 / .2); }
.ph-scroll { overflow-x: auto; }
.ph-traces canvas { width: 100%; height: 90px; background: #06110c; display: block; }
.ph-sheet canvas.echo { width: 100%; aspect-ratio: 4 / 3; background: #000; }
@keyframes ph-breath { 50% { transform: scale(1.012); } }
@media (prefers-reduced-motion: reduce) { .ph-close img { animation: none; } }
```

- [ ] **Step 4: Run** `npm test` — expected: all pass.

- [ ] **Step 5: Play the whole case in the browser** (`http://localhost:8123/#/play/stemi-anterior/learning`), at 360 px and at 1280 px:
  1. Monitor → Pasang monitor → photo changes to B1 and numbers appear on its screen.
  2. ECG machine → 12-lead opens.
  3. Trolley → aspirin, heparin, ticagrelor, nitroglycerin → photo B2.
  4. Phone "Cath lab" → wait until the artery opens → D1 → debrief.
  5. Replay without the cath lab → B3, then C1, then debrief.
  6. Patient → each body site answers; heart sounds play.
  7. No console errors; leaving mid-case stops sounds.

- [ ] **Step 6: Commit**

```bash
git add src/ui/photo photo.css
git commit -m "feat: examine, test and treat from the STEMI photo scene"
```

---

## Coverage
| PRD | Task |
|---|---|
| F1 room photo, touch objects, 44 px, keyboard, help, 360 px | 2, 3, 4 |
| F1 phone and echo on the picture | partly: the phone is a button above the picture; echo is under "Dokter jaga" |
| F2 five states, same people, devices visible, state follows actions | 1, 2 |
| F2 moving breath | 4 (close-up only) |
| F4 monitor, 12-lead, stethoscope, echo, tests | 4 |
