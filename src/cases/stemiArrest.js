// Ventricular fibrillation in the STEMI photo scene, and how it is resuscitated. Simulation rules, not clinically reviewed.

const LIMIT_MIN = 10; // no return of circulation by then: the case is lost
const EARLY_MIN = 3; // a first shock this soon after collapse needs no drug to work
const CYCLE_MIN = 2;

export const inArrest = (s) => !!s.flags.arrest && !s.flags.arrest.rosc;

/** Called each minute by the case. Starts the one arrest the patient can survive. Returns log lines. */
export function arrestEvents(s) {
  const f = s.flags;
  if (!f.canArrest || f.arrest || s.severity < 1) return [];
  f.arrest = { at: s.t, cprAt: null, shockAt: null, shocks: 0, cycled: true, epi: false, amio: false, rosc: false };
  Object.assign(s.vitals, { hr: 0, sbp: 0, dbp: 0, rr: 0, spo2: 70 });
  s.halt = true;
  return ['Fibrilasi ventrikel: pasien tidak sadar dan tidak ada nadi.'];
}

export const arrestOver = (s) => inArrest(s) && s.t - s.flags.arrest.at >= LIMIT_MIN;

/**
 * One resuscitation step: 'cpr' (a two-minute cycle), 'shock', 'epinephrine' or 'amiodarone'.
 * Time passes through `advance` in learning mode (the caller's clock does it otherwise). Returns what the nurse says.
 */
export function resus(def, s, step, advance = null) {
  if (!inArrest(s) || s.status !== 'active') return '';
  const a = s.flags.arrest;
  const record = (label) => s.log.push({ t: s.t, id: `resus-${step}`, kind: 'treat', label, rating: 'helpful', why: '', source: '', text: label });
  const pass = (min) => advance?.(def, s, min);
  if (step === 'cpr') {
    a.cprAt ??= s.t;
    a.cycled = true;
    record('RJP 2 menit');
    pass(CYCLE_MIN);
    return 'Dua menit, Dok. Cek irama: masih VF.';
  }
  if (step === 'epinephrine') { a.epi = true; record('Epinefrin 1 mg IV'); return 'Epinefrin 1 mg masuk, Dok.'; }
  if (step === 'amiodarone') { a.amio = true; record('Amiodaron 300 mg IV'); return 'Amiodaron 300 mg masuk, Dok.'; }
  if (a.cprAt == null) return 'Mulai RJP dulu, Dok!';
  if (!a.cycled) return 'Lanjutkan RJP dulu, Dok.';
  a.shockAt ??= s.t;
  a.shocks += 1;
  a.cycled = false;
  record('Defibrilasi 200 J');
  const early = a.shockAt - a.at <= EARLY_MIN;
  if ((early && a.shocks >= 2) || (a.shocks >= 3 && (a.epi || a.amio))) {
    a.rosc = true;
    a.roscAt = s.t;
    s.severity = 0.75;
    const tg = def.targets(s);
    s.vitals = { ...tg.vitals };
    s.rhythm = tg.rhythm;
    s.ecg = { ...tg.ecg };
    return 'Ada nadi, Dok! Irama sinus kembali.';
  }
  pass(0.5);
  return 'Sudah dikejut. Lanjutkan RJP, Dok.';
}
