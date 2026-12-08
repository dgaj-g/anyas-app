/* Network first, so a new version always arrives; the saved copy is only used with no signal. */
const V = '16';
const CACHE = 'anya-' + V;
const CORE = ['./', 'index.html', 'css/app.css', 'fonts/quicksand.woff2', 'fonts/allura.woff2',
  'js/config.js', 'js/wordmark-data.js', 'js/fx.js', 'js/intro.js', 'js/store.js', 'js/diagram.js', 'js/questions.js',
  'js/ring.js', 'js/lessons.js', 'js/player.js', 'js/minus.js', 'js/minusplay.js', 'js/times.js', 'js/timesplay.js', 'js/re.js', 'js/sci.js', 'js/fr.js', 'js/he.js', 'js/ga.js', 'js/es.js', 'js/en.js', 'js/enplay.js', 'js/replay.js', 'js/app.js', 'icons/icon-192.png', 'manifest.webmanifest',
  'img/ghs/caution.svg', 'img/ghs/corrosive.svg', 'img/ghs/explosive.svg', 'img/ghs/flammable.svg', 'img/ghs/toxic.svg', 'img/sci/chrom-setup.svg', 'img/sci/chromatogram.svg', 'img/sci/cyl-18.svg', 'img/sci/cyl-37.svg', 'img/sci/cyl-46.svg', 'img/sci/cyl-64.svg', 'img/sci/cyl-eye.svg', 'img/sci/evaporation-letters.svg', 'img/sci/evaporation.svg', 'img/sci/fall-fast.svg', 'img/sci/fall-steady.svg', 'img/sci/filtration-letters.svg', 'img/sci/filtration.svg', 'img/sci/for-table.svg', 'img/sci/force-box.svg', 'img/sci/ph-scale.svg', 'img/sci/wm-graph.svg', 'img/he/baking-tray.png', 'img/he/chopping-board.png', 'img/he/colander.png', 'img/he/cooling-tray.png', 'img/he/egg-whisk.png', 'img/he/electric-whisk.png', 'img/he/grater.png', 'img/he/measuring-jug.png', 'img/he/mixing-bowl.png', 'img/he/pastry-brush.png', 'img/he/rolling-pin.png', 'img/he/sieve.png', 'img/he/spatula.png', 'img/he/vegetable-knife.png', 'img/he/wooden-spoon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
