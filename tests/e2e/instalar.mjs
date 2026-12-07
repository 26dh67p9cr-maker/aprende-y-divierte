// Instalación de un juego desde «Novedades», verificación de huellas, rollback y uso sin conexión.
// Trabaja sobre una COPIA temporal de la app para poder "publicar" un juego nuevo.
// Uso: node tests/e2e/instalar.mjs <carpeta de capturas>
import { cpSync, mkdtempSync, rmSync, appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { servir } from '../../tools/servir.mjs';
import { abrir, sleep } from './cdp.mjs';
import { configurar, clic } from './ayuda.mjs';

const REPO = fileURLToPath(new URL('../..', import.meta.url));
const out = process.argv[2];
const tmp = mkdtempSync(join(tmpdir(), 'ayd-sitio-'));
cpSync(REPO, tmp, { recursive: true, filter: (p) => !/[\\/](\.git|node_modules|tests|docs)([\\/]|$)/.test(p.slice(REPO.length)) });
const build = () => execFileSync(process.execPath, [join(tmp, 'tools', 'build.mjs')], { cwd: tmp, stdio: 'pipe' });
build();

const srv = await servir(8084, tmp);
const b = await abrir({ width: 1024, height: 768, port: 9336 });
let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : ' FALLA ') + m); if (!c) fallos++; };
const abrirPanel = async (pestana) => {
  const l = await b.center('.corner-btn');
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: l.x, y: l.y }] });
  await sleep(3300);
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await b.waitFor("!!document.querySelector('.pin-pad')");
  for (const d of '1234') await clic(b, '.pin-key', d);
  await b.waitFor("!!document.querySelector('.panel')");
  await clic(b, '.p-tab', pestana);
  await sleep(600);
};
const textoPanel = () => b.eval("document.querySelector('#p-content').innerText");
try {
  await b.goto('http://localhost:8084/');
  await configurar(b);

  // ---- el service worker deja todo guardado ----
  await b.waitFor("navigator.serviceWorker.controller !== null || navigator.serviceWorker.ready.then(() => true)", 10000);
  await sleep(1500);
  const sw = await b.eval(`(async () => { const names = await caches.keys(); const shell = names.find(n => n.startsWith('ayd-shell-')); const keys = shell ? (await (await caches.open(shell)).keys()).length : 0; return { shell: !!shell, keys, controlled: !!navigator.serviceWorker.controller }; })()`);
  const sw_js = readFileSync(join(tmp, 'sw.js'), 'utf8');
  const esperados = (sw_js.match(/^\s+'\.\/.*'/gm) || []).length;
  ok(sw.shell && sw.keys >= esperados - 1, `el service worker guardó la app completa (${sw.keys} de ${esperados} archivos)`);

  // ---- «se publica» un juego nuevo ----
  cpSync(join(REPO, 'tests/fixtures/juego-ejemplo'), join(tmp, 'js/games/ejemplo'), { recursive: true });
  build();
  appendFileSync(join(tmp, 'js/games/ejemplo/index.js'), '\n// alterado a propósito después de calcular la huella\n');
  await abrirPanel('Juegos');
  await b.eval("import('/js/core/updater.js').then(m => m.check({ manual: true }))");
  await sleep(800);
  await clic(b, '.p-tab', 'Uso'); await clic(b, '.p-tab', 'Juegos'); await sleep(600);
  let t = await textoPanel();
  ok(/Toca la estrella/.test(t), 'el juego nuevo aparece en Novedades');
  await b.shot(out + '/80-novedades.png');

  // ---- con la huella alterada NO se instala ----
  await clic(b, '.p-btn', 'Instalar');
  await sleep(1500);
  const inst1 = await b.eval("Object.keys(window.__ayd.storage.get('games').installed)");
  ok(inst1.length === 0, 'una huella que no coincide cancela la instalación (no se guardó nada)');
  t = await textoPanel();
  ok(/No se pudo instalar|no coincide/i.test(await b.eval("document.body.innerText")), 'se avisa a los papás con un mensaje');

  // ---- ya corregido, se instala, queda APAGADO y se activa ----
  writeFileSync(join(tmp, 'js/games/ejemplo/index.js'), readFileSync(join(REPO, 'tests/fixtures/juego-ejemplo/index.js')));
  build();
  await b.eval("import('/js/core/updater.js').then(m => m.check({ manual: true }))");
  await sleep(800);
  await clic(b, '.p-tab', 'Uso'); await clic(b, '.p-tab', 'Juegos'); await sleep(600);
  await clic(b, '.p-btn', 'Instalar');
  await sleep(2000);
  const g = await b.eval("window.__ayd.storage.get('games')");
  ok(!!g.installed.ejemplo && g.enabled.ejemplo === false, 'con la huella buena se instala y nace APAGADO');
  await clic(b, '.p-tab', 'Uso'); await clic(b, '.p-tab', 'Juegos'); await sleep(600);
  await b.shot(out + '/81-instalado.png');
  const sw2 = await b.eval("caches.keys()");
  ok(sw2.includes('ayd-game-ejemplo'), 'sus archivos quedaron en su propia caché');
  // activar: el interruptor de ese juego
  const activado = await b.eval(`(() => { const filas = [...document.querySelectorAll('#p-content .p-row, #p-content .p-game, #p-content li, #p-content div')].filter(e => e.textContent.includes('Toca la estrella') && e.querySelector('[role=switch]') && e.querySelectorAll('[role=switch]').length === 1); const e = filas[filas.length - 1]; if (!e) return false; e.querySelector('[role=switch]').click(); return true; })()`);
  ok(activado, 'se encontró el interruptor para activarlo');
  await sleep(400);
  ok((await b.eval("window.__ayd.storage.get('games').enabled.ejemplo")) === true, 'queda activado');
  await clic(b, '.p-btn.close', 'Salir');
  await sleep(900);
  ok(await b.eval("!!document.querySelector('.game-card[data-game=ejemplo]')"), 'aparece en el menú de la niña');
  await b.eval("document.querySelector('.game-card[data-game=ejemplo]').click()");
  await b.waitFor("!!document.querySelector('.ej-star')");
  await b.tapSel('.ej-star'); await sleep(200); await b.tapSel('.ej-star');
  const evs = await b.eval("window.__ayd.storage.events.all().then(a => a.filter(e => e.gameId === 'ejemplo' && e.type === 'result').length)");
  ok(evs === 2, 'el juego instalado funciona y reporta su telemetría (' + evs + ')');
  await b.shot(out + '/82-juego-instalado.png');

  // ---- sin conexión: todo sigue funcionando ----
  srv.closeAllConnections();
  await new Promise((r) => srv.close(r));
  await b.send('Network.enable');
  await b.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await b.goto('http://localhost:8084/');
  await sleep(2500);
  ok(await b.eval("!!document.querySelector('.screen.home')"), 'sin conexión la app abre desde la caché');
  ok(await b.eval("document.querySelectorAll('.game-card').length") === 7, 'y muestra sus 7 juegos (6 incluidos + el instalado)');
  await b.eval("document.querySelector('.game-card[data-game=ejemplo]').click()");
  ok(await b.waitFor("!!document.querySelector('.ej-star')", 6000).catch(() => false), 'el juego instalado abre sin conexión');
  await b.eval("document.querySelector('.topbar .btn').click()");
  await b.waitFor("!!document.querySelector('.screen.home')");
  await b.eval("document.querySelector('.game-card[data-game=colorear]').click()");
  ok(await b.waitFor("!!document.querySelector('.co-board')", 6000).catch(() => false), 'Colorear abre sin conexión');
  await b.shot(out + '/83-sin-conexion.png');
} catch (e) { console.log('ERROR', e.stack); fallos++; await b.shot(out + '/99-error.png').catch(() => {}); }
console.log('--- consola ---\n' + b.logs.filter((l) => !/Failed to load resource|ERR_INTERNET|catalog/i.test(l)).join('\n'));
console.log(fallos ? `\n${fallos} FALLO(S)` : '\nTodo bien');
await b.close();
try { srv.closeAllConnections(); srv.close(); } catch {}
rmSync(tmp, { recursive: true, force: true });
process.exit(fallos ? 1 : 0);
