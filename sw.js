// Service worker: deja toda la app guardada para usarla sin internet.
//
//  - Los archivos de la app ("shell") se guardan al instalarse, en una caché con la versión.
//  - Un SW nuevo NO se activa solo mientras haya una sesión abierta: espera a que se cierre
//    la app, o a que los papás pulsen «Actualizar ahora» (mensaje SKIP_WAITING).
//  - Los juegos instalados desde «Novedades» viven en cachés propias (ayd-game-<id>), que
//    escribe la página después de comprobar la huella SHA-256 de cada archivo.
//  - catalog.json nunca se guarda: siempre se pide a la red (si no hay, la app lo ignora).
//
// BUILD y PRECACHE los escribe `node tools/build.mjs`. No se editan a mano.

const BUILD = '2c675e830708';
const SHELL_CACHE = `ayd-shell-${BUILD}`;
const PRECACHE = [
/*PRECACHE-START*/
  './',
  './assets/audio/maullido-gata.ogg',
  './assets/games/colorear/nuevos/amigo-azul-espacio.jpg',
  './assets/games/colorear/nuevos/amigo-azul-helado.jpg',
  './assets/games/colorear/nuevos/amigos-hawai.jpg',
  './assets/games/colorear/nuevos/gatita-flores.jpg',
  './assets/games/colorear/nuevos/gatitos-apilados.jpg',
  './assets/games/colorear/nuevos/grupo-aventura.jpg',
  './assets/games/colorear/nuevos/hada-flores.jpg',
  './assets/games/colorear/nuevos/helados-felices.jpg',
  './assets/games/colorear/nuevos/heroina-estrellas.jpg',
  './assets/games/colorear/nuevos/heroina-fantasia.jpg',
  './assets/games/colorear/nuevos/mariposa-jardin.jpg',
  './assets/games/colorear/nuevos/perrito-regalo.jpg',
  './assets/games/colorear/nuevos/princesa-fantasia.jpg',
  './assets/games/colorear/nuevos/ratoncita-flores.jpg',
  './assets/games/colorear/nuevos/unicornio-flores.jpg',
  './assets/games/colorear/nuevos/unicornio-luna.jpg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/icon.svg',
  './css/base.css',
  './css/games.css',
  './css/parent.css',
  './index.html',
  './js/core/app.js',
  './js/core/audio.js',
  './js/core/celebrate.js',
  './js/core/difficulty.js',
  './js/core/games.js',
  './js/core/hash.js',
  './js/core/i18n.js',
  './js/core/icons.js',
  './js/core/learning.js',
  './js/core/limits.js',
  './js/core/mascot.js',
  './js/core/palette.js',
  './js/core/rewards.js',
  './js/core/runtime.js',
  './js/core/shapes.js',
  './js/core/storage.js',
  './js/core/telemetry.js',
  './js/core/ui.js',
  './js/core/updater.js',
  './js/core/util.js',
  './js/core/version.js',
  './js/games/burbujas/index.js',
  './js/games/colorear/index.js',
  './js/games/colorear/materiales.js',
  './js/games/colorear/mentor.js',
  './js/games/colorear/palette.js',
  './js/games/colorear/pictures.js',
  './js/games/colorear/render.js',
  './js/games/colorear/textures.js',
  './js/games/cuenta/index.js',
  './js/games/formas/index.js',
  './js/games/geometria-composicion/index.js',
  './js/games/laboratorio-color/index.js',
  './js/i18n/es-MX.js',
  './js/parent/analytics.js',
  './js/parent/charts.js',
  './js/parent/demo.js',
  './js/parent/gate.js',
  './js/parent/index.js',
  './js/parent/setup.js',
  './js/parent/tabs/ajustes.js',
  './js/parent/tabs/desempeno.js',
  './js/parent/tabs/juegos.js',
  './js/parent/tabs/limites.js',
  './js/parent/tabs/privacidad.js',
  './js/parent/tabs/resumen.js',
  './js/parent/tabs/uso.js',
  './js/parent/widgets.js',
  './manifest.json'
/*PRECACHE-END*/
];

const scope = self.registration.scope;
const abs = (p) => new URL(p, scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE.map((p) => new Request(abs(p), { cache: 'reload' })))),
  );
  // Sin skipWaiting(): no se cambia de versión en medio de una sesión de juego.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('ayd-shell-') && name !== SHELL_CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data === 'GET_BUILD') event.source?.postMessage({ type: 'BUILD', build: BUILD });
});

async function fromCaches(request, ignoreSearch = false) {
  const names = (await caches.keys()).filter((n) => n === SHELL_CACHE || n.startsWith('ayd-game-'));
  for (const name of names) {
    const hit = await (await caches.open(name)).match(request, { ignoreSearch });
    if (hit) return hit;
  }
  return null;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // la app nunca pide nada a terceros

  if (url.pathname.endsWith('/catalog.json')) {
    event.respondWith(fetch(req).catch(() => new Response('', { status: 503, statusText: 'Sin conexión' })));
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => (await fromCaches(abs('./index.html'))) || (await fromCaches(abs('./'))) || fetch(req))().catch(
        async () => (await fromCaches(abs('./index.html'))) || new Response('Sin conexión', { status: 503 }),
      ),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const hit = await fromCaches(req);
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch {
        return new Response('', { status: 503, statusText: 'Sin conexión' });
      }
    })(),
  );
});
