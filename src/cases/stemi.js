import { lin, round } from '../engine/util.js';
import { SRC } from './sources.js';
import * as R from './results/stemi.js';
import { PHOTO } from './stemiPhotos.js';
import { unindicated, UNSAFE_UNLESS_INDICATED } from './shared.js';
import { LABELS, TEXT, SAY } from './stemiText.js';
import { TEAM } from './stemiTeam.js';
import { arrestEvents, arrestOver, inArrest } from './stemiArrest.js';
import { teamScores } from './stemiDebrief.js';

export const P = {
  startSeverity: 0.35,
  growthPerMin: 0.007,
  aspirinFactor: 0.75,
  heparinFactor: 0.85,
  p2y12Factor: 0.9,
  pciDelayMin: 30,
  reperfusionRatePerMin: -0.025,
  stableSeverity: 0.2,
  hypotensionSbp: 100,
  shockSeverity: 0.6,
  nitroSbpDrop: 12,
  nitroDurationMin: 30,
  stElevMv: 0.25,
  residualStElevMv: 0.05,
  harm: {
    nitroWhenHypotensive: 0.08,
    metoprolol: 0.06,
    fluids: 0.06,
    diltiazem: 0.06,
    pericardiocentesis: 0.1,
    cardioversion: 0.05,
    norepi: 0.05,
  },
  vitals: {
    hr: [62, 80], sbp: [190, -120], dbp: [114, -72], spo2: [100, -11], rr: [14, 16], temp: [36.8, 0],
  },
  hrCap: 140,
};

const harm = (s, amount) => { s.severity = Math.min(1, s.severity + amount); };

export default {
  id: 'stemi-anterior',
  name: 'Anterior STEMI',
  caseNumber: 101,
  prefix: 'ACS',
  categories: ['Acute Coronary Syndrome'],
  chiefComplaints: ['Chest pain'],
  unreleased: false,
  patient: 'Laki-laki 58 tahun, nyeri dada tengah seperti ditindih selama 45 menit, menjalar ke lengan kiri. Perokok dengan hipertensi. Datang dengan ambulans, berkeringat dan cemas.',
  lang: 'id',
  labels: LABELS,
  text: TEXT,
  monitorLead: 'V2',
  photo: PHOTO,
  team: TEAM,
  teamScores,
  deathRhythm: 'vf',
  params: P,

  triage: { level: 2, label: 'Gawat' },
  person: { age: 58, sex: 'man', pose: 'reclined', skin: '#B97D5A', hair: '#2b2623', bay: 9 },
  look: { sweaty: true, jvp: () => false, edema: false, dyspnea: (s) => s.severity > 0.7 },
  handover: 'Serah terima ambulans: laki-laki 58 tahun, nyeri dada tengah seperti ditindih selama 45 menit, mulai saat mengangkat belanjaan naik tangga. Perokok, hipertensi dengan amlodipin. Alergi tidak diketahui. Belum minum aspirin. Nyeri 8 dari 10, berkeringat dan mual.',
  speech(s) {
    if (s.flags.reperfused) return 'Nyerinya jauh berkurang, Dok. Terima kasih.';
    if (s.severity > 0.7) return 'Dok, saya seperti mau pingsan.';
    if (s.severity > 0.5) return 'Makin berat, Dok. Saya mual.';
    return 'Dada saya seperti ditindih gajah, Dok.';
  },
  echo: (s) => ({
    ef: 0.4, lv: 1, la: 1, wall: 1, effusion: 0, rvCollapse: false, mr: false,
    hypokinesis: 'anterior-apex',
    caption: s.flags.reperfused
      ? 'Dinding anterior dan apeks masih hipokinetik setelah reperfusi. Fraksi ejeksi sekitar 40%. Tidak ada efusi perikard.'
      : 'Dinding anterior dan apeks hampir tidak bergerak. Fraksi ejeksi sekitar 40%. Tidak ada efusi perikard.',
  }),

  history: {
    speaker: 'Pasien',
    chips: ['complaint', 'onset', 'severity', 'radiation', 'pmh', 'meds', 'allergies'],
    asks: {
      complaint: 'Keluhannya apa, Pak?',
      onset: 'Sejak kapan?',
      severity: 'Nyerinya berapa dari 10?',
      radiation: 'Menjalar ke mana?',
      pmh: 'Ada riwayat penyakit?',
      meds: 'Obat apa yang diminum?',
      allergies: 'Ada alergi?',
    },
    answers: {
      complaint: 'Nyeri sekali di tengah dada, Dok.',
      onset: 'Kira-kira 45 menit lalu, waktu angkat belanjaan naik tangga.',
      severity: (s) => (s.flags.reperfused ? 'Sekarang tinggal 2 dari 10.' : '8 dari 10, Dok.'),
      location: 'Di tengah dada, di belakang tulang dada.',
      quality: 'Seperti ditindih beban berat.',
      radiation: 'Ke lengan kiri dan rahang.',
      provoking: 'Muncul waktu naik tangga, istirahat tidak hilang.',
      sweating: 'Iya, basah semua.',
      nausea: 'Mual, tapi belum muntah.',
      breathless: 'Sedikit. Susah tarik napas dalam.',
      syncope: 'Tidak, tapi rasanya mau pingsan.',
      prior: 'Kadang sesak di dada kalau naik tangga, tapi tidak seberat ini.',
      pmh: 'Darah tinggi dan kolesterol. Jantung belum pernah.',
      meds: 'Amlodipin saja untuk darah tinggi.',
      adherence: 'Hampir tiap hari diminum.',
      allergies: 'Setahu saya tidak ada.',
      family: 'Ayah saya serangan jantung umur 55.',
      social: 'Rokok 20 batang sehari. Tidak pakai narkoba.',
      lastmeal: 'Sarapan, sekitar empat jam lalu.',
    },
  },
  auscultation: R.auscultation,

  setup: () => ({ severity: P.startSeverity, flags: {} }),

  rates(s) {
    const f = s.flags;
    if (f.reperfused) return P.reperfusionRatePerMin;
    let r = P.growthPerMin;
    if (f.aspirin) r *= P.aspirinFactor;
    if (f.heparin) r *= P.heparinFactor;
    if (f.p2y12) r *= P.p2y12Factor;
    return r;
  },

  events(s) {
    const f = s.flags;
    const arrest = arrestEvents(s);
    if (arrest.length) return arrest;
    if (f.pciAt != null && !f.reperfused && s.t >= f.pciAt && (!f.needConsent || f.consent) && !inArrest(s)) {
      f.reperfused = true;
      return ['PCI primer selesai: arteri LAD yang tersumbat sudah terbuka. Nyeri dadanya berkurang.'];
    }
    return [];
  },

  targets(s) {
    const f = s.flags;
    if (inArrest(s)) return { vitals: { hr: 0, sbp: 0, dbp: 0, spo2: 70, rr: 0, temp: 36.6 }, rhythm: 'vf', ecg: { stElev: 0, amp: 1, pattern: 'anterior-stemi' } };
    let sbp = lin(P.vitals.sbp, s.severity);
    if (f.nitroAt != null && s.t - f.nitroAt < P.nitroDurationMin) sbp -= P.nitroSbpDrop;
    return {
      vitals: {
        hr: Math.min(P.hrCap, lin(P.vitals.hr, s.severity)),
        sbp,
        dbp: lin(P.vitals.dbp, s.severity),
        spo2: lin(P.vitals.spo2, s.severity),
        rr: lin(P.vitals.rr, s.severity),
        temp: lin(P.vitals.temp, s.severity),
      },
      rhythm: 'sinus',
      ecg: {
        stElev: f.reperfused ? P.residualStElevMv : P.stElevMv,
        amp: 1,
        pattern: f.reperfused ? 'anterior-stemi-reperfused' : 'anterior-stemi',
      },
    };
  },

  end(s) {
    if (inArrest(s) && !arrestOver(s)) return null;
    if (arrestOver(s)) return { status: 'dead', reason: 'Henti jantung: sirkulasi tidak kembali.' };
    if (s.severity >= 1) return { status: 'dead', reason: 'Pasien jatuh ke syok kardiogenik lalu fibrilasi ventrikel. Arteri yang tersumbat tidak dibuka tepat waktu.' };
    if (s.flags.reperfused && s.severity <= P.stableSeverity) return { status: 'stabilized', reason: 'Pasien bebas nyeri dan stabil setelah reperfusi. Dipindahkan ke ICCU.' };
    return null;
  },

  treat: {
    ...unindicated(SRC.STEMI, UNSAFE_UNLESS_INDICATED, 0.04, SAY),
    aspirin: { rating: 'helpful', why: 'Aspirin menghambat pertumbuhan trombus pada infark akut.', source: SRC.STEMI, apply: (s) => { s.flags.aspirin = true; }, text: 'Aspirin dikunyah pasien.' },
    heparin: { rating: 'helpful', why: 'Antikoagulan diberikan bersama PCI primer.', source: SRC.STEMI, apply: (s) => { s.flags.heparin = true; }, text: 'Heparin sudah diberikan.' },
    p2y12: { rating: 'helpful', why: 'Penghambat P2Y12 diberikan dosis muat sebagai bagian terapi antiplatelet ganda untuk PCI.', source: SRC.STEMI, apply: (s) => { s.flags.p2y12 = true; }, text: 'Ticagrelor sudah diberikan.' },
    cathLab: {
      rating: 'helpful', why: 'PCI primer adalah cara utama membuka arteri, idealnya dalam 90 menit sejak kontak medis pertama.', source: SRC.STEMI,
      apply: (s) => { if (s.flags.pciAt == null) { s.flags.pciAt = s.t + P.pciDelayMin; } },
      text: `Tim cath lab bersiap. Arteri diperkirakan terbuka dalam ${P.pciDelayMin} menit.`,
    },
    nitro: {
      rate: (s) => (s.vitals.sbp < P.hypotensionSbp
        ? { rating: 'harmful', why: 'Nitrat menurunkan tekanan darah dan berbahaya bila sistolik rendah.', source: SRC.CHEST_PAIN }
        : { rating: 'helpful', why: 'Nitrogliserin mengurangi nyeri iskemik bila tekanan darah cukup.', source: SRC.CHEST_PAIN }),
      apply: (s) => { if (s.vitals.sbp < P.hypotensionSbp) harm(s, P.harm.nitroWhenHypotensive); s.flags.nitroAt = s.t; },
      text: 'Nitrogliserin diletakkan di bawah lidah.',
    },
    oxygen: { rating: 'neutral', why: 'Oksigen tidak diperlukan bila saturasi 90% atau lebih.', source: SRC.STEMI, text: 'Oksigen terpasang.' },
    metoprolol: {
      rate: (s) => (s.severity > P.shockSeverity || s.vitals.sbp < P.hypotensionSbp
        ? { rating: 'harmful', why: 'Penyekat beta IV dapat memicu syok bila jantung sudah gagal atau tekanan rendah.', source: SRC.STEMI }
        : { rating: 'neutral', why: 'Penyekat beta IV tidak rutin pada awal STEMI. Terapi oral dalam 24 jam boleh bila tidak ada gagal jantung atau syok.', source: SRC.STEMI }),
      apply: (s) => { if (s.severity > P.shockSeverity || s.vitals.sbp < P.hypotensionSbp) harm(s, P.harm.metoprolol); },
      text: 'Metoprolol IV diberikan.',
    },
    fluids: { rating: 'harmful', why: 'Tambahan cairan menaikkan tekanan pengisian ventrikel kiri yang cedera dan berisiko edema paru.', source: SRC.STEMI, apply: (s) => { harm(s, P.harm.fluids); }, text: 'Bolus cairan mengalir.' },
    diltiazem: { rating: 'harmful', why: 'Diltiazem melemahkan kontraksi dan tidak dianjurkan pada infark anterior luas.', source: SRC.STEMI, apply: (s) => { harm(s, P.harm.diltiazem); }, text: 'Diltiazem diberikan.' },
    pericardiocentesis: { rating: 'harmful', why: 'Tidak ada efusi perikard, jadi tindakan ini hanya menambah risiko mencederai jantung.', source: SRC.PERICARDIAL, apply: (s) => { harm(s, P.harm.pericardiocentesis); }, text: 'Jarum dimasukkan. Tidak ada cairan.' },
    cardioversion: { rating: 'harmful', why: 'Iramanya sinus, jadi kejut listrik tidak berguna dan bisa memicu aritmia berbahaya.', source: SRC.AF, apply: (s) => { harm(s, P.harm.cardioversion); }, text: 'Kejut tersinkron diberikan.' },
    norepi: { rating: 'harmful', why: 'Vasopresor menaikkan afterload dan kebutuhan oksigen bila tekanan darah tidak rendah.', source: SRC.STEMI, apply: (s) => { harm(s, P.harm.norepi); }, text: 'Norepinefrin dimulai.' },
    furosemide: { rating: 'neutral', why: 'Tidak ada kelebihan cairan, jadi diuretik tidak membantu.', source: SRC.HF, text: 'Furosemid diberikan.' },
    niv: { rating: 'neutral', why: 'Pasien tidak mengalami gagal napas.', source: '', text: 'BiPAP dipasang.' },
  },

  exam: R.exam,
  tests: R.tests,
  unchanged: R.unchanged,

  useful: {
    ecg12: { why: 'EKG 12 sadapan menegakkan diagnosis dan memulai reperfusi.', source: SRC.STEMI },
    troponin: { why: 'Troponin mendukung diagnosis, tetapi tidak boleh menunda reperfusi.', source: SRC.CHEST_PAIN },
    lungs: { why: 'Ada tidaknya edema paru memengaruhi pilihan obat.', source: SRC.STEMI },
    heartSounds: { why: 'Bising baru atau gallop menunjukkan komplikasi mekanik.', source: SRC.STEMI },
  },

  key: [
    { label: 'Rekam EKG 12 sadapan', ids: ['ecg12'], weight: 20, deadline: 10, why: 'EKG harus direkam dan dibaca dalam 10 menit sejak datang.', source: SRC.STEMI },
    { label: 'Beri aspirin', ids: ['aspirin'], weight: 15, deadline: 15, why: 'Aspirin diberikan sedini mungkin.', source: SRC.STEMI },
    { label: 'Aktifkan cath lab untuk PCI primer', ids: ['cathLab'], weight: 35, deadline: 20, why: 'Reperfusi adalah terapi yang mengubah luaran, dan penundaan mengorbankan otot jantung.', source: SRC.STEMI },
    { label: 'Beri heparin', ids: ['heparin'], weight: 10, deadline: 30, why: 'Antikoagulan menunjang PCI.', source: SRC.STEMI },
    { label: 'Muat penghambat P2Y12', ids: ['p2y12'], weight: 10, deadline: 30, why: 'Terapi antiplatelet ganda menunjang PCI.', source: SRC.STEMI },
    { label: 'Beri nitrogliserin untuk nyeri', ids: ['nitro'], weight: 10, deadline: 30, why: 'Mengurangi nyeri iskemik selama tekanan darah cukup.', source: SRC.CHEST_PAIN },
  ],

  sounds: (s) => ({ heart: 'normal', lungs: s.severity > 0.7 ? 'crackles' : 'clear' }),

  rules: [
    'Keparahan (0 sampai 1) naik tiap menit sampai arteri terbuka. Aspirin mengalikan laju kenaikan dengan 0,75, heparin 0,85, dan penghambat P2Y12 0,9.',
    'Setelah cath lab diaktifkan, arteri terbuka 30 menit kemudian. Sesudah itu keparahan turun 0,025 per menit.',
    'Pasien stabil bila arteri terbuka dan keparahan 0,2 atau kurang. Pasien meninggal bila keparahan mencapai 1.',
    'Nitrogliserin menurunkan sistolik 12 mmHg selama 30 menit, dan menambah keparahan 0,08 bila sistolik di bawah 100.',
    'Metoprolol IV netral kecuali keparahan di atas 0,6 atau sistolik di bawah 100, yang menambah keparahan 0,06.',
    'Di adegan foto, arteri baru dibuka setelah keluarga menyetujui PCI.',
    'Dosis yang dianggap benar di adegan foto: aspirin 320 mg dikunyah, heparin 70 U/kgBB bolus IV, ticagrelor 180 mg oral, nitrogliserin 0,4 mg sublingual, metoprolol 5 mg IV. Dosis atau rute lain yang tetap diberikan dinilai membahayakan.',
    'Di adegan foto, keparahan 1 memicu VF satu kali. RJP 2 menit dan defibrilasi 200 J: bila kejut pertama dalam 3 menit, nadi kembali pada kejut kedua; bila terlambat, perlu kejut ketiga dengan epinefrin atau amiodaron. Tanpa nadi dalam 10 menit, pasien meninggal.',
    'Skor kepemimpinan tim: instruksi obat dan laporan cath lab yang benar (serta RJP dalam 1 menit dan kejut dalam 3 menit bila VF). Skor komunikasi: jawaban kepada keluarga, persetujuan, anamnesis, dan pertanyaan alergi.',
  ],
};
