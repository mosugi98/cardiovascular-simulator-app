// What the examinations, tests and listening sites show for the anterior STEMI, at each stage of the case.
// Every result reads the patient's current state: what has been given, the vital signs, and the time.
const r = Math.round;
const hr = (s) => r(s.vitals.hr);
const rep = (s) => !!s.flags.reperfused;
const fluids = (s) => (s.given.fluids ?? 0) > 0;
const worse = (s) => s.severity > 0.7;

export const exam = {
  inspect: (s) => (rep(s) ? 'Nyaman, bebas nyeri, tidak berkeringat lagi. Bicara lancar.'
    : worse(s) ? 'Kelabu, basah oleh keringat, mengantuk, dan sangat kesakitan.'
      : s.flags.nitroAt != null ? 'Masih pucat dan berkeringat, tetapi lebih tenang. Nyeri sedikit berkurang setelah nitrogliserin.'
        : 'Cemas, pucat, berkeringat, memegang dada.'),
  heartSounds: (s) => (worse(s) ? `Cepat, sekitar ${hr(s)} x/menit. Muncul bunyi jantung ketiga (gallop) di samping bunyi keempat.`
    : rep(s) ? `Teratur, sekitar ${hr(s)} x/menit. Bunyi keempat melemah, tidak ada bising.`
      : `Irama teratur, sekitar ${hr(s)} x/menit. S1 dan S2 normal, S4 halus, tidak ada bising.`),
  lungs: (s) => (worse(s) ? 'Ronki basah di kedua basal paru.' : fluids(s) ? 'Ronki halus di kedua basal setelah bolus cairan.' : 'Bersih di kedua sisi.'),
  jvp: (s) => (worse(s) || fluids(s) ? 'Vena leher meningkat, sekitar 8 cm.' : 'Vena leher tidak meningkat.'),
  pulses: (s) => (worse(s) ? 'Nadi lemah dan cepat. Akral dingin dan lembap.'
    : rep(s) ? 'Nadi kuat dan teratur. Akral hangat.'
      : s.flags.nitroAt != null ? 'Nadi kuat dan sama. Tekanan darah turun setelah nitrogliserin.'
        : 'Nadi kuat dan sama di kedua lengan. Akral hangat.'),
};

export const tests = {
  ecg12: (s) => (rep(s)
    ? `Irama sinus ${hr(s)} x/menit. Elevasi ST di V1 sampai V4 menurun, muncul inversi T baru. Pola reperfusi.`
    : s.t >= 30
      ? `Irama sinus ${hr(s)} x/menit. Elevasi ST 3 sampai 4 mm di V1 sampai V4, depresi ST resiprokal di II, III, aVF. Gelombang Q mulai terbentuk di V1 sampai V3. STEMI anterior.`
      : `Irama sinus ${hr(s)} x/menit. Elevasi ST 3 sampai 4 mm di V1 sampai V4, depresi ST resiprokal di II, III, aVF. STEMI anterior.`),
  troponin: (s) => (rep(s)
    ? `Troponin I ${(1.4 + 0.1 * Math.max(0, s.t - s.flags.pciAt)).toFixed(1)} ng/mL (normal di bawah 0,04). Masih naik setelah reperfusi, puncaknya dalam hitungan jam.`
    : `Troponin I ${(0.12 + 0.05 * s.t).toFixed(2)} ng/mL (normal di bawah 0,04), naik sesuai lama sejak nyeri mulai.`),
  bnp: (s) => (worse(s) ? 'BNP 640 pg/mL dan naik: ventrikel kiri kewalahan.'
    : fluids(s) ? 'BNP 420 pg/mL, lebih tinggi setelah bolus cairan.'
      : rep(s) ? 'BNP 230 pg/mL, sedikit tinggi. Turunnya dalam hitungan hari.'
        : 'BNP 210 pg/mL, sedikit tinggi.'),
  bmp: (s) => (worse(s) ? 'Kalium 4,4, bikarbonat 19 (rendah), kreatinin 1,3 mg/dL. Laktat 3,1 mmol/L (tinggi).'
    : rep(s) ? 'Kalium 4,0, natrium 139, kreatinin 1,0 mg/dL. Kreatinin diulang dalam 24 jam karena zat kontras.'
      : 'Kalium 4,1, natrium 139, kreatinin 1,0 mg/dL, glukosa 128 mg/dL.'),
  cxr: (s) => (worse(s) ? 'Ukuran jantung normal. Edema paru mulai muncul.'
    : fluids(s) ? 'Ukuran jantung normal. Kongesti vaskular awal setelah bolus cairan.'
      : 'Ukuran jantung normal. Lapang paru bersih.'),
  // The echo result is the live echo caption, supplied by the case.
};

export const auscultation = {
  heart: {
    aortic: () => 'S1 dan S2 normal. Tidak ada bising di area aorta.',
    pulmonic: () => 'S1 dan S2 normal. Tidak ada bising di area pulmonal.',
    tricuspid: () => 'Bunyi normal. Tidak ada bising di tepi sternum kiri bawah.',
    mitral: (s) => (worse(s) ? 'Bunyi jantung ketiga dan bising holosistolik baru di apeks: muskulus papilaris iskemik.'
      : rep(s) ? 'Di apeks terdengar S4 lemah. Tidak ada bising.'
        : 'Di apeks terdengar S4 halus. Tidak ada bising.'),
  },
  lungs: {
    upper: (s) => (worse(s) || fluids(s) ? 'Ronki halus di lapang atas.' : 'Lapang atas bersih.'),
    lower: (s) => (worse(s) || fluids(s) ? 'Ronki di basal.' : 'Basal bersih.'),
  },
};

const CLEAR = 'Paru bersih sejak awal dan tetap bersih bila ditangani benar. Berubah hanya bila cairan membahayakan atau pasien memburuk.';
export const unchanged = {
  'exam.lungs': CLEAR,
  'exam.jvp': 'Vena leher tidak meningkat sejak awal dan tetap datar bila ditangani benar. Naik hanya bila cairan membahayakan atau pasien memburuk.',
  'test.cxr': 'Foto toraks bersih sejak awal dan setelah terapi yang benar. Tampak kongesti hanya bila cairan membahayakan atau pasien memburuk.',
  'site.heart.aortic': 'Tidak terdengar apa pun di area aorta pada keadaan apa pun: bising ruptur muskulus papilaris terdengar di apeks.',
  'site.heart.pulmonic': 'Tidak terdengar apa pun di area pulmonal pada keadaan apa pun: bunyi abnormal terdengar di apeks.',
  'site.heart.tricuspid': 'Tidak terdengar apa pun di tepi sternum kiri bawah pada keadaan apa pun: bunyi abnormal terdengar di apeks.',
  'site.lungs.upper': CLEAR,
  'site.lungs.lower': CLEAR,
};
