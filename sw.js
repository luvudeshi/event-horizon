const CACHE = 'event-horizon-9';
const FILES = [
  './',
  'index.html',
  'crowd.html',
  'style.css',
  'icon.svg',
  'src/main.js',
  'src/crowd.js',
  'src/game.js',
  'src/physics.js',
  'src/render.js',
  'src/shaders.js',
  'src/figures.js',
  'src/glass.js',
  'src/light.js',
  'src/play.js',
  'src/cards.js',
  'src/title.js',
  'src/end.js',
  'src/font.js',
  'src/lines.js',
  'src/particles.js',
  'src/cine.js',
  'src/fall.js',
  'src/twin.js',
  'src/scene.js',
  'src/hud.js',
  'src/audio.js',
  'src/board.js'
];

addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names
        .filter(name => name.startsWith('event-horizon') && name !== CACHE)
        .map(name => caches.delete(name))))
      .then(() => clients.claim())
  );
});

addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});