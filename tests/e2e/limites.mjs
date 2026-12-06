// Límites de pantalla en un navegador real, con la hora y el día simulados. Uso: node tests/e2e/limites.mjs <carpeta de capturas>
import { servir } from '../../tools/servir.mjs';
import { abrir, sleep } from './cdp.mjs';
import { configurar, clic, abrirJuego } from './ayuda.mjs';

const out = process.argv[2];
const srv = await servir(8083);
const b = await abrir({ width: 1024, height: 768, port: 9335 });
let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : ' FALLA ') + m); if (!c) fallos++; };
const lock = () => b.eval("!!document.querySelector('.lock-screen')");
const razon = () => b.eval("window.__ayd.rt.engine.status(null).reason");
// Reloj simulable: window.__fecha fija la hora (ms) o null para la real.
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__skew = 0; const __d = Date.now.bind(Date); Date.now = () => __d() + window.__skew; window.__irA = (h, m = 0, dias = 0) => { const n = new Date(__d() + dias * 86400000); n.setHours(h, m, 0, 0); window.__skew = n.getTime() - __d(); };` });
try {
  await b.goto('http://localhost:8083/');
  await configurar(b, { minutos: 10 });
  ok((await b.eval('window.__ayd.storage.get("limits").days[new Date().getDay()].maxMinutes')) === 10, 'el asistente dejó 10 min de límite diario');
  await b.eval('window.__irA(10, 0)'); // hoy a las 10:00, dentro del horario
  await b.eval("window.__ayd.rt.engine.check()");
  ok(!(await lock()), 'a las 10:00, con 10 min de límite, se puede jugar');

  // --- el tiempo total se agota ---
  await abrirJuego(b, 'burbujas');
  await b.eval("window.__ayd.rt.engine.tick(540)"); // 9 min
  await sleep(300);
  ok(!(await lock()), 'a los 9 min todavía juega');
  await b.eval("window.__ayd.rt.engine.tick(70)");
  await sleep(500);
  ok(await lock(), 'al pasar los 10 min aparece la pantalla de descanso');
  ok((await razon()) === 'total-exhausted', 'la razón es total-exhausted');
  await b.shot(out + '/70-descanso.png');
  ok((await b.eval("window.__ayd.storage.sessions.all().then(a => a.length)")) >= 1, 'la sesión de juego quedó registrada');

  // --- no se salta atrasando el reloj dos horas ---
  await b.eval('window.__irA(8, 0)');
  await sleep(400);
  await b.eval("window.__ayd.rt.engine.check()");
  ok(await lock(), 'atrasar el reloj a las 8:00 NO desbloquea (se respeta lo ya jugado)');
  await b.eval('window.__irA(10, 0, -1)'); // y tampoco ayer
  await b.eval("window.__ayd.rt.engine.check()");
  ok(await lock(), 'atrasar el reloj un día NO desbloquea');

  // --- tiempo extra con PIN desde el panel ---
  const l = await b.center('.corner-btn');
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: l.x, y: l.y }] });
  await sleep(3300);
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await b.waitFor("!!document.querySelector('.pin-pad')");
  for (const d of '1234') await clic(b, '.pin-key', d);
  await b.waitFor("!!document.querySelector('.panel')");
  await sleep(500);
  await clic(b, '.p-btn', '+10 min');
  await sleep(400);
  await clic(b, '.p-btn.close', 'Salir');
  await sleep(800);
  ok(!(await lock()), 'con +10 min extra con PIN vuelve a poder jugar');

  // --- horario permitido (se quita el tiempo extra de hoy: el extra salta el horario a propósito) ---
  await b.eval(`(() => { const u = window.__ayd.storage.get('usage'); for (const k of Object.keys(u)) u[k].extra = 0; })()`);
  await b.eval(`(() => { const l = window.__ayd.storage.get('limits'); const d = new Date().getDay(); l.days[d].from = '09:00'; l.days[d].to = '17:00'; l.days[d].maxMinutes = 120; window.__ayd.storage.save('limits'); })()`);
  await b.eval('window.__irA(22, 0)');
  await b.eval("window.__ayd.rt.engine.check()");
  await sleep(400);
  ok((await razon()) === 'after-window', 'a las 22:00 con horario 9–17 → after-window');
  await b.eval('window.__irA(6, 0, 7)'); // dentro de 7 días a las 6:00 (mismo día de la semana)
  await b.eval("window.__ayd.rt.engine.check()");
  ok((await razon()) === 'before-window', 'a las 6:00 → before-window');
  await b.eval('window.__irA(12, 0, 7)');
  await b.eval("window.__ayd.rt.engine.check()");
  ok(await b.waitFor("!document.querySelector('.lock-screen')", 13000).catch(() => false), 'a las 12:00 dentro de horario vuelve a abrirse sola (la pantalla de descanso revisa cada 10 s)');

  // --- reglas por día: dentro de 8 días, el día de la semana siguiente a hoy no está permitido ---
  await b.eval(`(() => { const l = window.__ayd.storage.get('limits'); const m = (new Date().getDay() + 1) % 7; l.days[m].allowed = false; window.__ayd.storage.save('limits'); })()`);
  await b.eval('window.__irA(10, 0, 8)');
  await b.eval("window.__ayd.rt.engine.check()");
  await sleep(500);
  ok((await razon()) === 'day-blocked' && (await lock()), 'un día no permitido → day-blocked');
  await b.eval('window.__irA(10, 0, 9)'); // al día siguiente de ese, ya está permitido
  await b.eval("window.__ayd.rt.engine.check()");
  ok(await b.waitFor("!document.querySelector('.lock-screen')", 13000).catch(() => false), 'al día siguiente (permitido) se desbloquea sola');

  // --- un juego apagado ---
  await b.eval(`(() => { const l = window.__ayd.storage.get('limits'); for (const d of l.days) d.games = { cuenta: { enabled: false } }; window.__ayd.storage.save('limits'); })()`);
  await b.eval("document.querySelector('.screen.home') || window.__ayd.ui?.exit?.()");
  const st = await b.eval("window.__ayd.rt.engine.status('cuenta').reason");
  ok(st === 'game-off', 'un juego apagado por papás da game-off (' + st + ')');
} catch (e) { console.log('ERROR', e.stack); fallos++; await b.shot(out + '/99-error.png'); }
console.log('--- consola ---\n' + b.logs.join('\n'));
console.log(fallos ? `\n${fallos} FALLO(S)` : '\nTodo bien');
await b.close();
srv.close();
