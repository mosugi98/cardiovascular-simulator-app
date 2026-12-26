import { h } from '../dom.js';
import { MODES, CHALLENGE_SIM_MIN_PER_SEC, createSim, advance, perform, finish, menuFor } from '../../engine/sim.js';
import { startTraces } from '../ecg.js';
import { renderEcg12 } from '../ecg12.js';
import { startEchoRenderer } from '../echo.js';
import { createAudio } from '../audio.js';
import { answerFor } from '../history.js';
import { createStage } from './stage.js';
import { createSheet } from './sheet.js';
import { createSoundscape, soundPlan } from './soundscape.js';
import { resus, inArrest, cprRunning } from '../../cases/stemiArrest.js';

const audio = createAudio();

export function renderPhotoPlay(def, mode, { show, onDone, onLeave }) {
  const s = createSim(def, mode);
  s.flags.needConsent = true; // here the family is asked before the artery is opened
  s.flags.canArrest = true; // ventricular fibrillation can be resuscitated here
  s.flags.comms = []; // how orders and conversations went, for the debrief
  const seen = new Set(); // what the nurse has already reported
  let asked = null; // the family question last put on screen
  let holdUntil = 0; // a reply stays on screen this long before the next question
  const ui = { attached: false };
  const sheet = createSheet();
  const scape = createSoundscape();
  let ended = false;
  let spoken = null; // { who, text } from the last action; cleared by the next patient change
  let lastLine = '';
  let doneTimer = null;
  let hushTimer = null;
  let paused = false;
  let wasRunning = false; // a CPR cycle was running at the last update
  let arrested = false;
  const arrestLine = h('p', { class: 'ph-answer', 'aria-live': 'polite' });
  const clock = h('span', { class: 'ph-clock' });
  const stage = createStage(def.photo, pick);

  const button = (label, onClick, cls) => h('button', { type: 'button', class: cls, onClick }, label);

  function update() {
    const code = def.photo.pickScene(s, ui);
    stage.show(code, def.photo.hotspots(code));
    stage.setMonitor(def.photo.monitorScreen(code), ui.attached
      ? `${Math.round(s.vitals.hr)}  ${Math.round(s.vitals.spo2)}%\n${Math.round(s.vitals.sbp)}/${Math.round(s.vitals.dbp)}` : '');
    clock.textContent = `Menit ${Math.floor(s.t)}`;
    // With a running clock: show the arrest at once, and say when the two minutes are up.
    if (mode === MODES.CHALLENGE) {
      if (inArrest(s) && !arrested && sheet.el.open) sheet.close();
      if (inArrest(s) && wasRunning && !cprRunning(s)) {
        spoken = { who: 'Perawat', text: 'Dua menit, Dok. Cek irama: masih VF.' };
        arrestLine.textContent = spoken.text;
      }
      arrested = inArrest(s);
      wasRunning = cprRunning(s);
    }
    const line = def.photo.patientLine(s);
    if (line !== lastLine) { lastLine = line; spoken = null; }
    // Unprompted: the nurse reports a change first, then the wife asks.
    const alert = def.team.nurseAlert(s, seen);
    const family = def.team.pendingFamily(s);
    // What the nurse reports stays up for a moment, also when the clock runs by itself.
    if (alert) { spoken = { who: 'Perawat', text: alert }; holdUntil = performance.now() + 5000; }
    else if (family && family.id !== asked && performance.now() >= holdUntil) { asked = family.id; spoken = { who: 'Istri', text: family.ask }; }
    ask.hidden = !family && !needsConsent();
    ask.textContent = consentDue() || !family ? '✍️ Minta persetujuan' : '💬 Jawab istri';
    codeButton.hidden = !inArrest(s);
    if (inArrest(s)) ask.hidden = true;
    const { who, text } = spoken ?? { who: 'Pasien', text: line };
    stage.say(who, text);
    scape.update(soundPlan(s, ui));
    scape.say(who, text);
    if (s.status !== 'active' && !ended) {
      ended = true;
      sheet.close();
      doneTimer = setTimeout(() => onDone(s), 4000);
    }
  }

  const say = (who, text) => { lastLine = def.photo.patientLine(s); spoken = { who, text }; holdUntil = performance.now() + 5000; update(); };
  const note = (kind, good) => s.flags.comms.push({ kind, good, t: s.t });
  const wait1 = () => { if (mode === MODES.LEARNING) advance(def, s, 1); };
  const needsConsent = () => s.flags.pciAt != null && !s.flags.consent;
  const consentDue = () => needsConsent() && s.t >= s.flags.pciAt; // the cath lab is now waiting for it
  /** A sheet with one short answer per button. */
  const choose = (title, options, onPick) => sheet.open(title,
    h('div', { class: 'ph-list' }, options.map((opt) => button(opt.text, () => onPick(opt)))));

  /** A drug order: dose, route, the nurse's read-back, then the doctor confirms. */
  function order(id) {
    if (s.status !== 'active') return;
    const spec = def.team.ORDERS[id];
    const name = def.labels[id];
    const readBack = (dose, route) => {
      const wrong = dose && !(dose.good && route.good);
      const doubt = wrong ? 'Dok, dosis atau rutenya tidak lazim. Tetap diberikan?' : def.team.caution(def, s, id);
      const what = dose ? `${name} ${dose.text}, ${route.text.toLowerCase()}` : name;
      sheet.open('Perawat',
        h('p', { class: 'ph-answer' }, doubt ?? `${what}, ya Dok?`),
        h('div', { class: 'ph-grid' },
          button(doubt ? 'Batal, ganti' : 'Koreksi', () => { if (wrong) note('order', false); spec ? order(id) : sheet.close(); }, doubt ? 'primary' : ''),
          button(doubt ? 'Tetap berikan' : 'Ya, berikan', () => {
            sheet.close();
            note('order', !doubt);
            act(id, { quiet: true, ...(wrong ? { wrong: `Dosis atau rute keliru: ${what}.` } : {}) });
            if (!ended) say('Perawat', `${what} sudah masuk, Dok.`);
          }, doubt ? 'danger' : 'primary')));
    };
    if (!spec) return readBack();
    choose(`${name}: dosis?`, spec.doses, (dose) => choose(`${name}: rute?`, spec.routes, (route) => readBack(dose, route)));
  }

  function callCathLab() {
    if (s.status !== 'active') return;
    if (s.flags.pciAt != null) return say('Cath lab', 'Tim sudah jalan, Dok.');
    scape.cue('phone');
    choose(def.team.CALL.ask, def.team.CALL.options, (opt) => {
      sheet.close();
      const noEcg = !s.log.some((e) => e.id === 'ecg12');
      note('call', opt.good && !noEcg);
      if (!opt.good || noEcg) { wait1(); return say('Cath lab', opt.good ? 'EKG-nya belum ada, Dok. Rekam dulu.' : opt.reply); }
      act('cathLab', { quiet: true });
      if (!ended) say('Cath lab', opt.reply);
    });
  }

  function answerFamily() {
    if (consentDue()) return consent();
    const m = def.team.pendingFamily(s);
    if (!m) return needsConsent() ? consent() : say('Istri', 'Tolong suami saya, Dok.');
    choose(m.ask, m.options, (opt) => {
      sheet.close();
      s.flags.answered = [...(s.flags.answered ?? []), m.id];
      note('family', opt.good);
      say('Istri', opt.reply);
    });
  }

  function consent(step = 0) {
    const q = def.team.CONSENT[step];
    choose(q.ask, q.options, (opt) => {
      note('consent', opt.good);
      if (!opt.good) { sheet.close(); wait1(); return say('Istri', 'Saya belum mengerti, Dok. Jelaskan lagi.'); }
      if (step + 1 < def.team.CONSENT.length) return consent(step + 1);
      sheet.close();
      s.flags.consent = true;
      say('Istri', 'Baik, Dok. Kami setuju. Lakukan saja.');
    });
  }

  /** Carry out an action, then let the learner read the result only if they open it. */
  function act(id, opts = {}) {
    if (s.status !== 'active') return;
    const r = perform(def, s, id, opts);
    if (!r.ok) { spoken = { who: 'Info', text: 'Tindakan itu tidak tersedia sekarang.' }; update(); return; }
    const failed = r.entry.text === def.text.deteriorated;
    spoken = id === 'wait' ? null : { who: 'Perawat', text: 'Sudah dikerjakan, Dok.' };
    const cue = id === 'ecg12' ? 'ecg' : id === 'cathLab' ? 'phone' : r.entry.kind === 'treat' ? 'drug' : null;
    if (cue) scape.cue(cue);
    update();
    if (ended || opts.quiet) return;
    if (id === 'ecg12' && !failed) return showEcg(r.entry);
    if (id === 'echo' && !failed) return showEcho();
    sheet.open(opts.label ?? r.entry.label, h('p', {}, r.entry.text), sound(id, opts.area));
  }

  function sound(id, area) {
    if (id !== 'heartSounds' && id !== 'lungs') return null;
    return button('▶ Dengarkan (simulasi)', () => {
      const snd = def.sounds(s, area);
      scape.setMuted(true);
      clearTimeout(hushTimer);
      hushTimer = setTimeout(() => scape.setMuted(audio.muted), 6500);
      if (id === 'heartSounds') audio.playHeart(snd.heart, s.vitals.hr);
      else audio.playLungs(snd.lungs);
    });
  }

  function showEcg(entry) {
    const canvas = h('canvas', { class: 'paper', role: 'img', 'aria-label': `EKG 12 sadapan. ${entry.text}` });
    const paper = h('div', { class: 'ph-scroll', tabindex: '0' }, canvas);
    const zoom = h('button', { type: 'button', 'aria-pressed': 'false', onClick: () => zoom.setAttribute('aria-pressed', String(paper.classList.toggle('zoom'))) }, '🔍 Perbesar');
    sheet.open('EKG 12 sadapan', paper, zoom,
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
        scape.cue('attach');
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
      h('div', { class: 'ph-close' }, h('div', { class: 'ph-full' }, img, sites)),
      h('div', { class: 'ph-row' }, button('Raba nadi', () => act('pulses')), button('Anamnesis', showHistory)));
  }

  function showHistory() {
    const answer = h('p', { class: 'ph-answer', 'aria-live': 'polite' });
    sheet.open('Anamnesis', h('div', { class: 'ph-grid' }, def.history.chips.map((id) => button(def.history.asks[id], () => {
      const r = answerFor(def, s, id);
      perform(def, s, 'history', { label: def.history.asks[id], text: `${r.speaker}: ${r.text}` });
      answer.textContent = r.text;
      update();
    }))), answer);
  }

  function showActions(title, kind) {
    sheet.open(title, h('div', { class: 'ph-grid' },
      menuFor(mode).filter((a) => a.kind === kind).map((a) => button(def.labels[a.id] ?? a.label,
        () => (a.id === 'cathLab' ? callCathLab() : kind === 'treat' && a.id !== 'wait' ? order(a.id) : act(a.id))))));
  }

  const endNow = () => { sheet.close(); finish(def, s); update(); };

  /** The 30 outcome points need a stable patient, so say so before the case is closed. */
  function askFinish() {
    if (s.status !== 'active') return;
    const coming = s.flags.pciAt != null && s.flags.consent; // then time alone can finish the job
    const wait = () => {
      sheet.close();
      for (let i = 0; i < 120 && s.status === 'active' && !inArrest(s); i++) advance(def, s, 1);
      update();
    };
    sheet.open('Pasien belum stabil',
      h('p', {}, 'Jika selesai sekarang, nilai hasil (30 poin) tidak diberikan.'),
      h('div', { class: 'ph-grid' },
        coming ? button('Tunggu hasil tindakan', wait, 'primary')
          : needsConsent() ? button('Minta persetujuan', () => consent(), 'primary') : button('Lanjutkan kasus', () => sheet.close(), 'primary'),
        button('Selesai sekarang', endNow, 'danger')));
  }

  /** The resuscitation panel stays open until the pulse is back. */
  function showArrest(said = '') {
    if (s.status !== 'active' || !inArrest(s)) return;
    const step = (id) => {
      if (id === 'shock' && s.flags.arrest.cprAt != null && s.flags.arrest.cycled) scape.cue('shock');
      const line = resus(def, s, id, mode === MODES.LEARNING ? advance : null);
      say('Perawat', line);
      if (inArrest(s)) showArrest(line);
      else sheet.close();
    };
    const a = s.flags.arrest;
    arrestLine.textContent = said || 'Tidak ada nadi, Dok!';
    sheet.open('Henti jantung: VF',
      arrestLine,
      h('div', { class: 'ph-grid' },
        button(a.cprAt == null ? 'Mulai RJP' : 'RJP 2 menit', () => step('cpr'), 'primary'),
        button('⚡ Kejut 200 J', () => step('shock'), 'danger'),
        button('Epinefrin 1 mg', () => step('epinephrine')),
        button('Amiodaron 300 mg', () => step('amiodarone'))));
  }

  function pick(z) {
    if (s.status !== 'active') return;
    scape.cue('paper');
    if (inArrest(s) && z.id !== 'monitor') return showArrest();
    if (z.id === 'patient') return showPatient();
    if (z.id === 'monitor') return showMonitor();
    if (z.id === 'ecg') return act('ecg12');
    if (z.id === 'cart') return showActions('Obat dan tindakan', 'treat');
    if (z.id === 'doctor') return showActions('Pemeriksaan penunjang', 'test');
    if (z.id === 'wife') return answerFamily();
    spoken = { who: 'Perawat', text: `TD ${Math.round(s.vitals.sbp)}/${Math.round(s.vitals.dbp)}, nadi ${Math.round(s.vitals.hr)}, saturasi ${Math.round(s.vitals.spo2)} persen.` };
    update();
  }

  const codeButton = h('button', { type: 'button', class: 'danger ph-ask', onClick: () => showArrest() }, '🚨 Resusitasi');

  const ask = h('button', { type: 'button', class: 'primary ph-ask', onClick: answerFamily });

  /** Challenge mode can be paused. The dialog covers everything, so nothing can be done while the clock stands. */
  function pause() {
    if (s.status !== 'active') return;
    paused = true;
    clearTimeout(hushTimer);
    scape.setMuted(true);
    audio.stop();
    sheet.open('Dijeda', h('p', {}, 'Waktu berhenti.'), button('▶ Lanjutkan', () => sheet.close(), 'primary'));
    sheet.onClose(() => { paused = false; scape.setMuted(audio.muted); });
  }

  const help = h('button', { type: 'button', 'aria-pressed': 'false', onClick: () => {
    const on = stage.el.classList.toggle('ph-help');
    help.setAttribute('aria-pressed', String(on));
  } }, '?');
  help.setAttribute('aria-label', 'Tandai objek yang bisa disentuh');

  const mute = h('button', { type: 'button', 'aria-label': 'Suara', 'aria-pressed': String(!audio.muted), onClick: () => {
    audio.setMuted(!audio.muted);
    scape.setMuted(audio.muted);
    scape.start();
    mute.setAttribute('aria-pressed', String(!audio.muted));
    mute.textContent = audio.muted ? '🔇' : '🔊';
  } }, audio.muted ? '🔇' : '🔊');

  show(def.name, h('div', { class: 'ph' },
    h('div', { class: 'ph-hud' },
      button('Keluar', onLeave), clock, help, mute,
      button('📞 Cath lab', callCathLab),
      mode === MODES.LEARNING ? button('Tunggu 5 mnt', () => act('wait')) : button('⏸ Jeda', pause),
      button('Selesai', askFinish, 'danger')),
    codeButton,
    ask,
    stage.el,
    h('p', { class: 'small muted' }, 'Simulasi belajar. Isi klinis belum ditinjau dokter.'),
    sheet.el));

  let last = performance.now();
  const timer = mode === MODES.CHALLENGE ? setInterval(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    // A cardiac arrest runs at half speed: the steps are counted in minutes, too fast to tap at the usual pace.
    const rate = CHALLENGE_SIM_MIN_PER_SEC * (inArrest(s) ? 0.5 : 1);
    if (s.status === 'active' && !paused && !document.hidden) { advance(def, s, Math.min(dt, 1) * rate); update(); }
  }, 200) : null;

  scape.setMuted(audio.muted);
  scape.start();
  // A browser that blocks sound until a touch starts it on the first one.
  const wake = () => scape.start();
  const onVisibility = () => scape.pause(document.hidden);
  document.addEventListener('pointerdown', wake);
  document.addEventListener('visibilitychange', onVisibility);

  update();
  return () => {
    document.removeEventListener('pointerdown', wake);
    document.removeEventListener('visibilitychange', onVisibility);
    clearTimeout(hushTimer);
    scape.stop();
    if (timer) clearInterval(timer);
    if (doneTimer) clearTimeout(doneTimer);
    sheet.close();
    audio.stop();
  };
}
