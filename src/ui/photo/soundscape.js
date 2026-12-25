// The sound of the resuscitation bay, synthesized with the Web Audio API. These are approximations, not recordings.
import { activeAlarms, topLevel } from '../alarms.js';

/** What should be heard at this moment of a case. Pure, so it can be tested. */
export function soundPlan(s, { attached }) {
  const v = s.vitals;
  const dead = s.status === 'dead';
  const alive = !dead && v.hr > 0;
  const arrest = !dead && !!s.flags.arrest && !s.flags.arrest.rosc;
  return {
    beep: attached && alive ? { every: 60 / Math.max(30, v.hr), freq: 440 + Math.max(0, Math.min(20, v.spo2 - 80)) * 18 } : null,
    alarm: attached ? (dead || arrest ? 'high' : topLevel(activeAlarms(v)) ?? null) : null,
    breath: !dead && v.rr >= 2 ? { every: Math.min(8, Math.max(1.2, 60 / v.rr)), loud: s.severity > 0.6 } : null,
    groan: !dead && !arrest && !s.flags.reperfused && s.severity > 0.25 && !(s.flags.nitroAt != null && s.t - s.flags.nitroAt < 30),
    cpr: dead || (arrest && s.flags.arrest.cprAt != null),
  };
}

/** Voice of each speaker, for devices that have an Indonesian voice. */
const VOICES = { Pasien: { pitch: 0.7, rate: 0.85 }, Istri: { pitch: 1.3, rate: 1.05 }, Perawat: { pitch: 1.15, rate: 1.05 } };

export function createSoundscape() {
  let ctx = null;
  let master = null;
  let hiss = null;
  let timer = null;
  let plan = null;
  let muted = false;
  let said = '';
  const next = {};

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function envelope(at, dur, peak, attack = 0.02) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + Math.min(attack, dur / 2));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(master);
    return g;
  }
  function tone(at, freq, dur, peak, type = 'sine', endFreq = freq) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), at + dur);
    o.connect(envelope(at, dur, peak));
    o.start(at);
    o.stop(at + dur + 0.05);
  }
  function noise(at, dur, peak, type, freq, attack = dur * 0.4) {
    const src = ctx.createBufferSource();
    src.buffer = hiss;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    src.connect(f);
    f.connect(envelope(at, dur, peak, attack));
    src.start(at, Math.random());
    src.stop(at + dur + 0.05);
  }

  /** The steady hum of the room: air conditioning and distant voices. */
  function room() {
    const src = ctx.createBufferSource();
    src.buffer = hiss;
    src.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 380;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    src.connect(low); low.connect(g); g.connect(master);
    src.start();
  }

  /** Something that happens elsewhere in the department. */
  function distant(at) {
    const pick = Math.floor(Math.random() * 3);
    if (pick === 0) for (let i = 0; i < 9; i++) noise(at + i * 0.11 + Math.random() * 0.03, 0.06, 0.025, 'bandpass', 1400, 0.005); // trolley wheels
    else if (pick === 1) { tone(at, 990, 0.12, 0.012); tone(at + 0.2, 990, 0.12, 0.012); } // another monitor
    else { tone(at, 660, 0.5, 0.018); tone(at + 0.45, 520, 0.7, 0.018); } // paging chime
  }

  function due(key, every, now) {
    if (next[key] == null || next[key] < now - 1) next[key] = now + 0.05;
    if (next[key] > now + 0.2) return null;
    const at = Math.max(now, next[key]);
    next[key] = at + every;
    return at;
  }

  function tick() {
    if (!ctx || !plan || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    let at;
    if (next.distant == null) next.distant = now + 4;
    if ((at = due('distant', 7 + Math.random() * 8, now)) != null) distant(at);
    if (plan.beep && (at = due('beep', plan.beep.every, now)) != null) tone(at, plan.beep.freq, 0.09, 0.07);
    if (plan.alarm && (at = due('alarm', plan.alarm === 'high' ? 2 : 4, now)) != null) {
      const f = plan.alarm === 'high' ? 1175 : 784;
      for (let i = 0; i < 3; i++) tone(at + i * 0.2, f, 0.13, 0.06, 'square');
    }
    if (plan.breath && (at = due('breath', plan.breath.every, now)) != null) {
      const peak = plan.breath.loud ? 0.09 : 0.035;
      noise(at, plan.breath.every * 0.4, peak, 'bandpass', 900);
      noise(at + plan.breath.every * 0.5, plan.breath.every * 0.35, peak * 0.7, 'bandpass', 550);
    }
    if (next.groan == null) next.groan = now + 2;
    if (plan.groan && (at = due('groan', 9 + Math.random() * 5, now)) != null) {
      tone(at, 150, 0.9, 0.05, 'sawtooth', 105);
      noise(at, 0.9, 0.03, 'bandpass', 600);
    }
    if (plan.cpr) {
      if ((at = due('cpr', 60 / 110, now)) != null) { tone(at, 90, 0.12, 0.35, 'sine', 45); noise(at, 0.08, 0.08, 'lowpass', 700, 0.005); }
      if ((at = due('bag', 6, now)) != null) noise(at, 1, 0.12, 'bandpass', 1200);
      if ((at = due('sob', 3.5, now)) != null) for (let i = 0; i < 3; i++) tone(at + i * 0.28, 430, 0.2, 0.025, 'triangle', 340);
    }
  }

  const CUES = {
    attach: (t) => { noise(t, 0.08, 0.15, 'highpass', 2500, 0.005); tone(t + 0.15, 880, 0.12, 0.08); tone(t + 0.32, 1175, 0.18, 0.08); },
    ecg: (t) => { for (let i = 0; i < 40; i++) noise(t + i * 0.05, 0.035, 0.1, 'bandpass', 2600, 0.004); tone(t + 2.05, 1320, 0.15, 0.08); },
    drug: (t) => { noise(t, 0.03, 0.2, 'highpass', 3000, 0.003); noise(t + 0.18, 0.5, 0.06, 'bandpass', 1800); },
    phone: (t) => { for (const s of [0, 0.9]) for (let i = 0; i < 10; i++) tone(t + s + i * 0.05, i % 2 ? 480 : 620, 0.05, 0.07); },
    shock: (t) => { tone(t, 500, 1.2, 0.05, 'sawtooth', 1800); tone(t + 1.3, 70, 0.25, 0.4, 'sine', 35); noise(t + 1.3, 0.12, 0.2, 'lowpass', 900, 0.003); },
    paper: (t) => noise(t, 0.25, 0.08, 'highpass', 1800),
  };

  return {
    get muted() { return muted; },
    start() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (timer) return;
      room();
      timer = setInterval(tick, 100);
    },
    update(value) { plan = value; },
    cue(name) { if (ctx && !muted && ctx.state === 'running') CUES[name]?.(ctx.currentTime + 0.02); },
    /** Read a speech bubble aloud, once, when the device has an Indonesian voice. */
    say(who, text) {
      const key = `${who}:${text}`;
      const speech = window.speechSynthesis;
      if (!speech || muted || key === said || !VOICES[who] || !text) return;
      const voice = speech.getVoices().find((v) => v.lang.toLowerCase().startsWith('id'));
      if (!voice) return;
      said = key;
      speech.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      Object.assign(u, VOICES[who]);
      speech.speak(u);
    },
    setMuted(value) {
      muted = !!value;
      if (master) master.gain.value = muted ? 0 : 1;
      if (muted) window.speechSynthesis?.cancel();
    },
    pause(hidden) { if (ctx) (hidden ? ctx.suspend() : ctx.resume()); },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      window.speechSynthesis?.cancel();
      ctx?.close();
      ctx = null;
    },
  };
}
