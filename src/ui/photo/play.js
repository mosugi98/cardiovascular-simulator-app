import { h } from '../dom.js';
import { MODES, CHALLENGE_SIM_MIN_PER_SEC, createSim, advance, perform, finish, menuFor } from '../../engine/sim.js';
import { startTraces } from '../ecg.js';
import { renderEcg12 } from '../ecg12.js';
import { startEchoRenderer } from '../echo.js';
import { createAudio } from '../audio.js';
import { ask, suggestedQuestion } from '../history.js';
import { createStage } from './stage.js';
import { createSheet } from './sheet.js';
import { createSoundscape, soundPlan } from './soundscape.js';

const audio = createAudio();

export function renderPhotoPlay(def, mode, { show, onDone, onLeave }) {
  const s = createSim(def, mode);
  const ui = { attached: false };
  const sheet = createSheet();
  const scape = createSoundscape();
  let ended = false;
  let spoken = null; // { who, text } from the last action; cleared by the next patient change
  let lastLine = '';
  let doneTimer = null;
  let hushTimer = null;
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

  /** Carry out an action, then let the learner read the result only if they open it. */
  function act(id, opts = {}) {
    if (s.status !== 'active') return;
    const r = perform(def, s, id, opts);
    if (!r.ok) { spoken = { who: 'Info', text: 'Tindakan itu tidak tersedia sekarang.' }; update(); return; }
    const failed = /^The patient deteriorated/.test(r.entry.text ?? '');
    spoken = { who: 'Perawat', text: 'Sudah dikerjakan, Dok.' };
    const cue = id === 'ecg12' ? 'ecg' : id === 'cathLab' ? 'phone' : r.entry.kind === 'treat' ? 'drug' : null;
    if (cue) scape.cue(cue);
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

  const endNow = () => { sheet.close(); finish(def, s); update(); };

  /** The 30 outcome points need a stable patient, so say so before the case is closed. */
  function askFinish() {
    if (s.status !== 'active') return;
    const coming = s.flags.pciAt != null; // the cath lab is on its way, so time alone can finish the job
    const wait = () => {
      sheet.close();
      for (let i = 0; i < 24 && s.status === 'active'; i++) advance(def, s, 5);
      update();
    };
    sheet.open('Pasien belum stabil',
      h('p', {}, 'Jika selesai sekarang, nilai hasil (30 poin) tidak diberikan.'),
      h('div', { class: 'ph-grid' },
        coming ? button('Tunggu hasil tindakan', wait, 'primary') : button('Lanjutkan kasus', () => sheet.close(), 'primary'),
        button('Selesai sekarang', endNow, 'danger')));
  }

  function pick(z) {
    if (s.status !== 'active') return;
    scape.cue('paper');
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
      button('📞 Cath lab', () => act('cathLab')),
      mode === MODES.LEARNING ? button('Tunggu 5 mnt', () => act('wait')) : null,
      button('Selesai', askFinish, 'danger')),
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
