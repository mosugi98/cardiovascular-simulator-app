// Indonesian wording for the STEMI case: action names and the sentences the engine would otherwise say in English.
import { CATALOG } from '../engine/catalog.js';

export const LABELS = Object.freeze({
  wait: 'Observasi 5 menit', inspect: 'Inspeksi umum', heartSounds: 'Auskultasi jantung', lungs: 'Auskultasi paru', jvp: 'Periksa vena leher (JVP)', pulses: 'Periksa nadi dan perfusi',
  ecg12: 'EKG 12 sadapan', troponin: 'Troponin', bnp: 'BNP', bmp: 'Elektrolit dan kreatinin', cxr: 'Foto toraks', echo: 'Ekokardiografi',
  oxygen: 'Oksigen masker', niv: 'Ventilasi non-invasif (BiPAP)', aspirin: 'Aspirin', heparin: 'Heparin IV', p2y12: 'Ticagrelor', nitro: 'Nitrogliserin', metoprolol: 'Metoprolol IV',
  diltiazem: 'Diltiazem IV', furosemide: 'Furosemid IV', fluids: 'Bolus cairan', norepi: 'Norepinefrin', cardioversion: 'Kardioversi tersinkron', cathLab: 'Aktivasi cath lab (PCI primer)',
  pericardiocentesis: 'Perikardiosentesis', cpr: 'Kompresi dada (RJP)', defib: 'Defibrilasi', epinephrine: 'Epinefrin IV', amiodarone: 'Amiodaron IV', adenosine: 'Adenosin IV',
  vagal: 'Manuver vagal', labetalol: 'Labetalol IV', nicardipine: 'Nikardipin IV', dobutamine: 'Dobutamin', history: 'Anamnesis',
});

export const TEXT = Object.freeze({
  history: 'Anamnesis bagian dari tiap asesmen. Tidak diberi nilai.',
  repeatDose: 'Dosis ulang tidak menambah manfaat di sini.',
  repeat: 'Mengulang ini hampir tidak menambah informasi.',
  reasonable: 'Wajar, tetapi tidak mengubah tata laksana di sini.',
  waitWhy: 'Mengamati dan menunggu tidak mengobati pasien.',
  observe: 'Anda mengamati pasien.',
  done: 'Sudah dikerjakan.',
  noEffect: 'Terapi ini tidak diindikasikan dan tidak berpengaruh besar pada pasien ini.',
  deteriorated: 'Pasien memburuk sebelum hasil ini keluar.',
  ended: 'Anda mengakhiri kasus.',
  wrongOrder: 'Dosis atau rute tidak sesuai pedoman.',
  outcome: { stabilized: 'Pasien stabil.', dead: 'Pasien meninggal.', finished: 'Kasus diakhiri sebelum pasien stabil.', active: 'Kasus masih berjalan.' },
});

/** The wording for treatments that are unsafe without an indication. */
export const SAY = Object.freeze({
  why: {
    epinephrine: 'Epinefrin mempercepat jantung dan menaikkan tekanan darah. Hanya untuk henti jantung dan sedikit kegawatan lain; berbahaya di sini.',
    defib: 'Kejut tak tersinkron untuk VF atau VT tanpa nadi. Pada pasien bernadi dapat memicu irama berbahaya.',
    adenosine: 'Adenosin hanya untuk irama cepat teratur tertentu. Tidak diindikasikan di sini.',
    labetalol: 'Labetalol menurunkan tekanan darah dan nadi. Tidak diindikasikan dan bisa menurunkan tekanan secara berbahaya.',
    nicardipine: 'Nikardipin menurunkan tekanan darah. Tidak diindikasikan dan bisa menurunkan tekanan secara berbahaya.',
    cpr: 'Kompresi dada pada pasien bernadi dapat mencederai dan tidak diindikasikan.',
  },
  text: (id) => `${LABELS[id] ?? CATALOG[id].label}. Tidak ada indikasi, kondisi pasien memburuk karenanya.`,
});
