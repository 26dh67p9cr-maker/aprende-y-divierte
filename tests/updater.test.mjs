import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { validateCatalog, diffCatalog, downloadVerified, mimeOf } from '../js/core/updater.js';

const sha = (s) => createHash('sha256').update(s).digest('hex');
const entry = (id, files) => ({ id, version: '1.0.0', name: id, size: 10, files: files.map(([path, text]) => ({ path, sha256: sha(text), size: text.length })) });
const base = 'https://ejemplo.github.io/app/';

test('catálogo: acepta un juego bien formado', () => {
  const cat = validateCatalog({ schema: 1, games: [entry('dino', [['js/games/dino/index.js', 'x'], ['assets/games/dino/a.svg', '<svg/>']])] });
  assert.equal(cat.games.length, 1);
});

test('catálogo: descarta rutas fuera de la carpeta del juego, con .. o con otro sitio', () => {
  const malos = [
    entry('dino', [['js/games/dino/index.js', 'x'], ['js/core/audio.js', 'y']]), // toca el núcleo
    entry('dino', [['js/games/dino/index.js', 'x'], ['js/games/dino/../../core/app.js', 'y']]),
    entry('dino', [['js/games/dino/index.js', 'x'], ['https://malo.com/x.js', 'y']]),
    entry('dino', [['js/games/otro/index.js', 'x']]), // carpeta de otro juego
    entry('dino', [['assets/games/dino/a.svg', 'x']]), // sin index.js
    { ...entry('Dino Raro!', [['js/games/dino/index.js', 'x']]) }, // id inválido
    { ...entry('dino', [['js/games/dino/index.js', 'x']]), version: 'v1' },
  ];
  assert.equal(validateCatalog({ schema: 1, games: malos }).games.length, 0);
});

test('catálogo: una huella que no es SHA-256 se rechaza', () => {
  const e = entry('dino', [['js/games/dino/index.js', 'x']]);
  e.files[0].sha256 = 'abc';
  assert.equal(validateCatalog({ schema: 1, games: [e] }).games.length, 0);
});

test('catálogo: esquema desconocido lanza error', () => {
  assert.throws(() => validateCatalog({ schema: 9, games: [] }));
  assert.throws(() => validateCatalog(null));
});

test('novedades: juego nuevo, actualización y los incluidos no cuentan', () => {
  const cat = {
    app: { build: 'B2' },
    games: [{ ...entry('dino', [['js/games/dino/index.js', 'x']]), version: '1.1.0' }, { ...entry('pez', [['js/games/pez/index.js', 'x']]), version: '1.0.0' }, { ...entry('colorear', [['js/games/colorear/index.js', 'x']]), bundled: true }],
  };
  const d = diffCatalog(cat, { dino: { version: '1.0.0' } }, 'B1');
  assert.deepEqual(d.news.map((n) => `${n.kind}:${n.id}`).sort(), ['new:pez', 'update:dino']);
  assert.equal(d.appNew, true);
  assert.equal(diffCatalog(cat, {}, 'B2').appNew, false);
});

test('descarga: con huellas correctas devuelve los archivos, normalizando saltos de línea', async () => {
  const e = entry('dino', [['js/games/dino/index.js', 'a\nb\n']]);
  const fetchFn = async () => ({ ok: true, arrayBuffer: async () => new TextEncoder().encode('a\r\nb\r\n').buffer }); // Windows
  const files = await downloadVerified(e, { base, fetchFn });
  assert.equal(new TextDecoder().decode(files[0].buf), 'a\nb\n');
  assert.equal(files[0].type, 'text/javascript');
});

test('descarga: UNA huella distinta cancela todo (no se instala nada)', async () => {
  const e = entry('dino', [['js/games/dino/index.js', 'bueno'], ['js/games/dino/b.js', 'tambien bueno']]);
  const fetchFn = async (url) => ({ ok: true, arrayBuffer: async () => new TextEncoder().encode(url.includes('b.js') ? 'ALTERADO' : 'bueno').buffer });
  await assert.rejects(() => downloadVerified(e, { base, fetchFn }), /no coincide/);
});

test('descarga: una respuesta con error aborta y nunca se piden redirecciones ni cookies', async () => {
  const e = entry('dino', [['js/games/dino/index.js', 'x']]);
  await assert.rejects(() => downloadVerified(e, { base, fetchFn: async () => ({ ok: false }) }), /no se pudo descargar/);
  let opts;
  await downloadVerified(e, { base, fetchFn: async (u, o) => ((opts = o), { ok: true, arrayBuffer: async () => new TextEncoder().encode('x').buffer }) });
  assert.equal(opts.redirect, 'error');
  assert.equal(opts.credentials, 'omit');
});

test('descarga: sólo del mismo sitio', async () => {
  const e = entry('dino', [['js/games/dino/index.js', 'x']]);
  e.files[0].path = '//malo.com/js/games/dino/index.js';
  await assert.rejects(() => downloadVerified(e, { base, fetchFn: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }) }), /fuera del sitio/);
});

test('tipos MIME', () => {
  assert.equal(mimeOf('a/b.svg'), 'image/svg+xml');
  assert.equal(mimeOf('x.raro'), 'application/octet-stream');
});
