// Photos of the anterior STEMI case. Pure data and choices, so they can be tested without a browser.

const NITRO_MIN = 30;
const BAD = 0.6;

const relieved = (s) => !!s.flags.reperfused || (s.flags.nitroAt != null && s.t - s.flags.nitroAt < NITRO_MIN);

export function pickScene(s, { attached }) {
  if (s.status === 'dead') return 'C1';
  const a = s.flags.arrest;
  if (a && !a.rosc) return a.cprAt == null ? 'B3' : 'C1';
  if (a && !s.flags.reperfused) return 'C2';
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
  if (s.status === 'dead' || (s.flags.arrest && !s.flags.arrest.rosc)) return '';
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
    { id: 'neck', name: 'JVP', action: 'jvp', x: 38, y: 57 },
    { id: 'aortic', name: 'Area aorta', action: 'heartSounds', area: 'aortic', x: 43, y: 68 },
    { id: 'pulmonic', name: 'Area pulmonal', action: 'heartSounds', area: 'pulmonic', x: 58, y: 68 },
    { id: 'tricuspid', name: 'Area trikuspid', action: 'heartSounds', area: 'tricuspid', x: 54, y: 83 },
    { id: 'mitral', name: 'Apeks (mitral)', action: 'heartSounds', area: 'mitral', x: 68, y: 92 },
    { id: 'lung-ur', name: 'Paru kanan atas', action: 'lungs', area: 'upper', x: 28, y: 69 },
    { id: 'lung-ul', name: 'Paru kiri atas', action: 'lungs', area: 'upper', x: 73, y: 69 },
    { id: 'lung-lr', name: 'Paru kanan bawah', action: 'lungs', area: 'lower', x: 21, y: 88 },
    { id: 'lung-ll', name: 'Paru kiri bawah', action: 'lungs', area: 'lower', x: 85, y: 85 },
  ]),
});
