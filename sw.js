// Keeps the whole simulator on the device, so a case can be played offline after it has been opened once.
// The network is asked first, so a new release shows up as soon as the learner is online.
const CACHE = 'cvsim-v1';
const FILES = [
  './',
  'index.html',
  'styles.css',
  'photo.css',
  'fonts/atkinson-mono.woff2',
  'fonts/atkinson-next.woff2',
  'fonts/fonts.css',
  'img/stemi/A1.webp',
  'img/stemi/A2.webp',
  'img/stemi/B1.webp',
  'img/stemi/B2.webp',
  'img/stemi/B3.webp',
  'img/stemi/B4.webp',
  'img/stemi/C1.webp',
  'img/stemi/C2.webp',
  'img/stemi/D1.webp',
  'img/stemi/Z1.webp',
  'img/stemi/Z2.webp',
  'img/stemi/Z3.webp',
  'src/cases/afib.js',
  'src/cases/arrest.js',
  'src/cases/heartFailure.js',
  'src/cases/htn.js',
  'src/cases/index.js',
  'src/cases/results/afib.js',
  'src/cases/results/arrest.js',
  'src/cases/results/heartFailure.js',
  'src/cases/results/htn.js',
  'src/cases/results/shock.js',
  'src/cases/results/stemi.js',
  'src/cases/results/svt.js',
  'src/cases/results/tamponade.js',
  'src/cases/results/vt.js',
  'src/cases/shared.js',
  'src/cases/shock.js',
  'src/cases/sources.js',
  'src/cases/stemi.js',
  'src/cases/stemiArrest.js',
  'src/cases/stemiDebrief.js',
  'src/cases/stemiPhotos.js',
  'src/cases/stemiTeam.js',
  'src/cases/stemiText.js',
  'src/cases/svt.js',
  'src/cases/tamponade.js',
  'src/cases/vt.js',
  'src/data/sampleCases.js',
  'src/engine/catalog.js',
  'src/engine/score.js',
  'src/engine/sim.js',
  'src/engine/util.js',
  'src/search/caseSearch.js',
  'src/storage/progress.js',
  'src/ui/alarms.js',
  'src/ui/app.js',
  'src/ui/audio.js',
  'src/ui/dom.js',
  'src/ui/ecg.js',
  'src/ui/ecg12.js',
  'src/ui/echo.js',
  'src/ui/embed.js',
  'src/ui/history.js',
  'src/ui/patientScene.js',
  'src/ui/photo/play.js',
  'src/ui/photo/sheet.js',
  'src/ui/photo/soundscape.js',
  'src/ui/photo/stage.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('cvsim-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && new URL(request.url).origin === self.location.origin) event.respondWith(networkFirst(request));
});
