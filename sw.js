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

const BUILD = '016d2b36182a';
const SHELL_CACHE = `ayd-shell-${BUILD}`;
const PRECACHE = [
/*PRECACHE-START*/
  './',
  './.scratch/capturas/10-menu.png',
  './.scratch/capturas/11-colorear.png',
  './.scratch/capturas/12-colorear-pintado.png',
  './.scratch/capturas/13-colorear-fiesta.png',
  './.scratch/capturas/14-colorear-libre.png',
  './.scratch/capturas/15-galeria.png',
  './.scratch/capturas/20-burbujas.png',
  './.scratch/capturas/30-formas.png',
  './.scratch/capturas/31-formas-ronda.png',
  './.scratch/capturas/40-cuenta.png',
  './.scratch/capturas/41-cuenta-opciones.png',
  './.scratch/capturas/42-cuenta-2.png',
  './.scratch/capturas/50-pin-mal.png',
  './.scratch/capturas/60-resumen.png',
  './.scratch/capturas/61-limites.png',
  './.scratch/capturas/62-uso.png',
  './.scratch/capturas/63-desempeno.png',
  './.scratch/capturas/64-juegos.png',
  './.scratch/capturas/65-ajustes.png',
  './.scratch/capturas/66-privacidad.png',
  './.scratch/capturas/70-descanso.png',
  './.scratch/capturas/80-novedades.png',
  './.scratch/capturas/81-instalado.png',
  './.scratch/capturas/82-juego-instalado.png',
  './.scratch/capturas/83-sin-conexion.png',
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
  './js/games/colorear/pictures.js',
  './js/games/cuenta/index.js',
  './js/games/formas/index.js',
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
