// Actualizaciones de la app y juegos nuevos.
//
//  · La red se usa SÓLO para descargar del propio sitio (HTTPS, sin redirecciones) y nunca
//    durante una sesión de juego.
//  · La app nueva se descarga en segundo plano y se aplica al cerrar la app o desde el panel
//    de papás («Actualizar ahora»). Los datos no se tocan.
//  · Un juego nuevo aparece en «Novedades»; los papás lo instalan y queda APAGADO hasta que
//    lo activen. Cada archivo se verifica con su huella SHA-256 antes de guardarse.
//  · Se conserva la versión anterior para poder volver atrás si una actualización falla.

import { APP_BUILD, APP_VERSION } from './version.js';
import { storage } from './storage.js';
import { sha256Hex } from './hash.js';
import { cmpVersion } from './util.js';

export const BASE = new URL('../../', import.meta.url);

const GAME_ID = /^[a-z0-9-]{2,32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const MIME = { js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', html: 'text/html' };
export const mimeOf = (path) => MIME[path.split('.').pop().toLowerCase()] || 'application/octet-stream';

// ---------- Lógica pura (se prueba en Node) ----------

/** Comprueba el catálogo y descarta lo que no sea del propio sitio o tenga forma rara. */
export function validateCatalog(raw) {
  if (!raw || raw.schema !== 1 || !Array.isArray(raw.games)) throw new Error('catálogo no válido');
  const games = [];
  for (const g of raw.games) {
    if (!g || !GAME_ID.test(g.id) || !/^\d+\.\d+\.\d+$/.test(g.version) || !Array.isArray(g.files) || !g.files.length) continue;
    const prefix = [`js/games/${g.id}/`, `assets/games/${g.id}/`];
    const ok = g.files.every((f) => typeof f.path === 'string' && !f.path.includes('..') && !f.path.includes('//') && !/^[a-z]+:/i.test(f.path) && prefix.some((p) => f.path.startsWith(p)) && HEX64.test(f.sha256) && Number.isFinite(f.size));
    if (!ok || !g.files.some((f) => f.path === `js/games/${g.id}/index.js`)) continue;
    games.push(g);
  }
  return { schema: 1, app: raw.app || {}, games };
}

/** Qué hay de nuevo: juegos nuevos o con versión más reciente (los incluidos con la app no cuentan). */
export function diffCatalog(catalog, installed, build = APP_BUILD) {
  const news = [];
  for (const g of catalog.games) {
    if (g.bundled) continue;
    const have = installed[g.id];
    if (!have) news.push({ kind: 'new', id: g.id, version: g.version, name: g.name, size: g.size, description: g.description });
    else if (cmpVersion(g.version, have.version) > 0) news.push({ kind: 'update', id: g.id, version: g.version, from: have.version, name: g.name, size: g.size, description: g.description });
  }
  const appNew = !!catalog.app?.build && catalog.app.build !== build;
  return { news, appNew };
}

/**
 * Descarga todos los archivos de un juego y verifica cada huella. Si UNA falla, no se instala nada.
 * fetchFn se inyecta para poder probarlo sin red.
 */
export async function downloadVerified(entry, { base = BASE, fetchFn = fetch, onProgress = () => {} } = {}) {
  const out = [];
  let done = 0;
  for (const f of entry.files) {
    const url = new URL(f.path, base);
    if (url.origin !== new URL(base).origin) throw new Error('archivo fuera del sitio');
    url.searchParams.set('h', f.sha256.slice(0, 10)); // evita que la caché de la app devuelva una copia vieja
    const res = await fetchFn(url.href, { cache: 'no-store', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error(`no se pudo descargar ${f.path}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    // El catálogo calcula la huella con saltos de línea LF; se normaliza igual para los textos.
    const isText = /\.(js|mjs|json|css|svg|html)$/i.test(f.path);
    const checked = isText ? new TextEncoder().encode(new TextDecoder().decode(buf).replace(/\r\n/g, '\n')) : buf;
    if ((await sha256Hex(checked)) !== f.sha256) throw new Error(`la huella de ${f.path} no coincide`);
    out.push({ path: f.path, buf: checked, type: mimeOf(f.path) });
    onProgress(++done / entry.files.length);
  }
  return out;
}

// ---------- Estado y efectos (sólo en el navegador) ----------

export const state = { status: 'idle', lastCheck: 0, news: [], appNew: false, appReady: false, busy: false, error: null, catalog: null, build: APP_BUILD, version: APP_VERSION };
const listeners = new Set();
export const onUpdate = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = () => listeners.forEach((fn) => fn(state));

let reg = null;
let canCheck = () => true;
let reloading = false;

export async function init({ canCheck: fn } = {}) {
  if (fn) canCheck = fn;
  const saved = storage.get('updater');
  state.lastCheck = saved.lastCheck || 0;
  state.status = saved.status === 'news' ? 'news' : 'idle';
  if (saved.catalog) {
    try {
      state.catalog = validateCatalog(saved.catalog);
      recompute();
    } catch {}
  }
  if (!('serviceWorker' in navigator)) return;
  try {
    reg = await navigator.serviceWorker.register('./sw.js');
  } catch {
    return;
  }
  const watch = (sw) => {
    sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed' && navigator.serviceWorker.controller) {
        state.appReady = true;
        state.status = 'news';
        emit();
      }
    });
  };
  reg.addEventListener('updatefound', () => watch(reg.installing));
  if (reg.waiting && navigator.serviceWorker.controller) state.appReady = true;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) location.reload();
  });
  emit();
}

function recompute() {
  const d = diffCatalog(state.catalog, storage.get('games').installed);
  state.news = d.news;
  state.appNew = d.appNew;
}

/** Revisa si hay una versión nueva. Nunca durante una sesión de juego (salvo que los papás lo pidan). */
export async function check({ manual = false } = {}) {
  if (state.busy) return state;
  if (!manual && !canCheck()) return state;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    state.status = 'offline';
    emit();
    return state;
  }
  state.busy = true;
  state.error = null;
  emit();
  try {
    reg?.update?.().catch(() => {});
    const res = await fetch(new URL('catalog.json', BASE).href, { cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error('sin conexión');
    state.catalog = validateCatalog(await res.json());
    recompute();
    state.lastCheck = Date.now();
    state.status = state.news.length || state.appNew || state.appReady ? 'news' : 'uptodate';
    storage.set('updater', { lastCheck: state.lastCheck, status: state.status, catalog: state.catalog });
  } catch (e) {
    state.status = 'offline';
    state.error = String(e.message || e);
  } finally {
    state.busy = false;
    emit();
  }
  return state;
}

/** Aplica la app nueva ya descargada: activa el service worker y recarga. */
export function applyAppUpdate() {
  if (!reg?.waiting) {
    location.reload();
    return;
  }
  reloading = true;
  reg.waiting.postMessage('SKIP_WAITING');
}

// ---------- Juegos instalables ----------
const gameCache = (id) => `ayd-game-${id}`;
const backupCache = (id) => `ayd-bak-${id}`;

async function copyCache(from, to) {
  const src = await caches.open(from);
  const dst = await caches.open(to);
  for (const req of await src.keys()) await dst.put(req, await src.match(req));
}

export async function installGame(id, { onProgress } = {}) {
  const entry = state.catalog?.games.find((g) => g.id === id);
  if (!entry || entry.bundled) throw new Error('juego no disponible');
  if (!('caches' in self)) throw new Error('este navegador no puede guardar juegos sin conexión');
  state.busy = true;
  emit();
  try {
    const files = await downloadVerified(entry, { onProgress });
    const games = storage.get('games');
    const prev = games.installed[id];
    if (prev) {
      await caches.delete(backupCache(id));
      await copyCache(gameCache(id), backupCache(id));
    }
    await caches.delete(gameCache(id));
    const cache = await caches.open(gameCache(id));
    for (const f of files) await cache.put(new Request(new URL(f.path, BASE).href), new Response(f.buf, { headers: { 'content-type': f.type } }));
    games.installed[id] = {
      version: entry.version,
      prevVersion: prev?.version || null,
      installedAt: Date.now(),
      name: entry.name,
      iconSvg: entry.iconSvg || null,
      minAge: entry.minAge,
      maxAge: entry.maxAge,
      skills: entry.skills,
      size: entry.size,
    };
    if (!(id in games.enabled)) games.enabled[id] = false; // queda apagado hasta que los papás lo activen
    storage.save('games');
    recompute();
    storage.patch('updater', { status: state.news.length ? 'news' : 'uptodate' });
    state.status = state.news.length || state.appNew || state.appReady ? 'news' : 'uptodate';
  } finally {
    state.busy = false;
    emit();
  }
}

/** Vuelve a la versión anterior de un juego instalado (si existe). */
export async function rollbackGame(id) {
  const games = storage.get('games');
  const rec = games.installed[id];
  if (!rec?.prevVersion || !(await caches.has(backupCache(id)))) throw new Error('no hay versión anterior');
  const tmp = `ayd-tmp-${id}`;
  await caches.delete(tmp);
  await copyCache(gameCache(id), tmp);
  await caches.delete(gameCache(id));
  await copyCache(backupCache(id), gameCache(id));
  await caches.delete(backupCache(id));
  await copyCache(tmp, backupCache(id));
  await caches.delete(tmp);
  const now = rec.version;
  rec.version = rec.prevVersion;
  rec.prevVersion = now;
  storage.save('games');
  recompute();
  emit();
}

export async function removeGame(id) {
  const games = storage.get('games');
  delete games.installed[id];
  delete games.enabled[id];
  storage.save('games');
  await caches.delete(gameCache(id));
  await caches.delete(backupCache(id));
  if (state.catalog) recompute();
  emit();
}

export const hasBackup = (id) => !!storage.get('games').installed[id]?.prevVersion;
