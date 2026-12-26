// The team and family around the STEMI patient: drug orders, the wife's questions, consent, the cath lab call
// and what the nurse reports unprompted. Pure data and choices. Doses are simulation values, not clinically reviewed.

const o = (text, good = false, reply = '') => ({ text, good, reply });

/** Drugs that are ordered with a dose and a route. Other treatments are only read back. */
export const ORDERS = Object.freeze({
  aspirin: { doses: [o('80 mg'), o('320 mg', true), o('1000 mg')], routes: [o('Ditelan utuh'), o('IV'), o('Dikunyah', true)] },
  heparin: { doses: [o('70 U/kgBB', true), o('10 U/kgBB'), o('300 U/kgBB')], routes: [o('Subkutan'), o('Bolus IV', true), o('IM')] },
  p2y12: { doses: [o('90 mg'), o('360 mg'), o('180 mg', true)], routes: [o('Oral', true), o('IV'), o('Sublingual')] },
  nitro: { doses: [o('0,4 mg', true), o('4 mg'), o('10 mg')], routes: [o('Ditelan'), o('Sublingual', true), o('IM')] },
  metoprolol: { doses: [o('50 mg'), o('5 mg', true), o('25 mg')], routes: [o('IV pelan', true), o('IM'), o('Subkutan')] },
});

/** The nurse's doubt about an unsafe order, or null. */
export function caution(def, s, id) {
  const v = s.vitals;
  if (id === 'oxygen') return v.spo2 >= 90 ? `Saturasi ${Math.round(v.spo2)}%, Dok. Tetap pasang oksigen?` : null;
  if (id === 'nitro') return v.sbp < 100 ? 'Tensi rendah, Dok. Yakin beri nitrat?' : null;
  const t = def.treat[id];
  const rating = t?.rate ? t.rate(s).rating : t?.rating;
  if (id === 'metoprolol') return rating === 'harmful' ? 'Kondisinya belum stabil, Dok. Yakin penyekat beta?' : null;
  return rating === 'harmful' ? 'Dok, apa indikasinya? Ini bisa membahayakan.' : null;
}

const done = (s, id) => s.log.some((e) => e.id === id);

export const FAMILY = Object.freeze([
  {
    id: 'arrival', ask: 'Dok, suami saya kenapa?', when: (s) => s.log.length > 0 && !s.flags.reperfused,
    options: [
      o('Ibu tunggu di luar saja, kami sibuk.', false, 'Tapi saya mau tahu, Dok...'),
      o('Nyeri dadanya serius. Kami periksa segera, Ibu kami kabari.', true, 'Baik, Dok. Tolong suami saya.'),
      o('Tenang, ini cuma masuk angin biasa.', false, 'Masuk angin? Tapi dia pucat sekali...'),
    ],
  },
  {
    id: 'ecg', ask: 'Rekam jantungnya bagaimana, Dok? Bahaya?', when: (s) => done(s, 'ecg12') && !s.flags.reperfused,
    options: [
      o('Serangan jantung. Pembuluhnya tersumbat, harus segera dibuka.', true, 'Ya Allah... lakukan yang terbaik, Dok.'),
      o('STEMI anterior dengan resiprokal inferior, Bu.', false, 'Maksudnya apa itu, Dok?'),
      o('Nanti saja, hasilnya belum penting.', false, 'Kok belum penting, Dok?'),
    ],
  },
  {
    id: 'worse', ask: 'Dok, kenapa dia makin kesakitan?! Tolong!', when: (s) => s.severity > 0.5 && !s.flags.reperfused && !s.flags.arrest,
    options: [
      o('Ibu jangan teriak, mengganggu.', false, 'Saya takut, Dok!'),
      o('Pasti aman, tidak usah khawatir.', false, 'Tapi dia makin parah!'),
      o('Kondisinya memberat. Tim sedang menanganinya, Ibu di sini.', true, 'Baik, Dok. Saya di sini.'),
    ],
  },
  {
    id: 'after', ask: 'Apakah dia akan baik-baik saja, Dok?', when: (s) => !!s.flags.reperfused,
    options: [
      o('Sudah sembuh total, besok boleh pulang.', false, 'Secepat itu, Dok?'),
      o('Pembuluhnya terbuka. Dia tetap dipantau ketat di ICCU.', true, 'Alhamdulillah. Terima kasih, Dok.'),
      o('Entahlah, lihat saja nanti.', false, 'Jadi bagaimana, Dok?'),
    ],
  },
]);

/** The wife's question that is waiting for an answer, or null. */
export function pendingFamily(s) {
  if (s.status === 'dead' || (s.flags.arrest && !s.flags.arrest.rosc)) return null; // no questions over an arrest
  const answered = s.flags.answered ?? [];
  return FAMILY.find((m) => !answered.includes(m.id) && m.when(s)) ?? null;
}

export const CONSENT = Object.freeze([
  {
    ask: 'Tindakan kateter itu untuk apa, Dok?',
    options: [
      o('Supaya nyerinya hilang, itu saja.'),
      o('Membuka pembuluh jantung tersumbat, menyelamatkan otot jantung.', true),
      o('Dijamin sembuh total setelah ini.'),
    ],
  },
  {
    ask: 'Ada risikonya tidak, Dok?',
    options: [
      o('Tidak ada risiko, Ibu tenang saja.'),
      o('Risikonya besar sekali, terserah Ibu.'),
      o('Ada: perdarahan, gangguan irama, ginjal. Manfaatnya jauh lebih besar.', true),
    ],
  },
]);

export const CALL = Object.freeze({
  ask: 'Cath lab. Ada apa, Dok?',
  options: [
    o('Ada pasien nyeri dada, tolong ke sini.', false, 'Umur, onset, dan EKG-nya bagaimana, Dok?'),
    o('Pria 58, nyeri 45 menit, STEMI anterior, mohon PCI.', true, 'Siap, Dok. Mohon persetujuan keluarga.'),
    o('Pasien hipertensi, mohon advis.', false, 'Maksudnya minta kateterisasi atau tidak, Dok?'),
  ],
});

const ALERTS = [
  ['arrest', (s) => !!s.flags.arrest && !s.flags.arrest.rosc, 'Dok! Pasien tidak respons, monitor VF!'],
  ['consent', (s) => s.flags.needConsent && !s.flags.consent && s.flags.pciAt != null && s.t >= s.flags.pciAt, 'Dok, cath lab menunggu persetujuan keluarga.'],
  ['open', (s) => !!s.flags.reperfused, 'Dok, PCI selesai, pembuluhnya sudah terbuka.'],
  ['shock', (s) => !s.flags.reperfused && s.severity > 0.7, 'Dok, tensi turun, pasien mulai mengantuk!'],
  ['worse', (s) => !s.flags.reperfused && s.severity > 0.5, 'Dok, pasien makin nyeri dan berkeringat.'],
];

/** The next change the nurse has not yet reported, or null. `seen` is updated. */
export function nurseAlert(s, seen) {
  if (s.status === 'dead') return null;
  const hit = ALERTS.find(([id, when]) => !seen.has(id) && when(s));
  if (!hit) return null;
  seen.add(hit[0]);
  if (hit[0] === 'shock') seen.add('worse');
  return hit[2];
}

export const TEAM = Object.freeze({ ORDERS, FAMILY, CONSENT, CALL, caution, pendingFamily, nurseAlert });
