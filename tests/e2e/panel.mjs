// Panel de papás y límites en un navegador real. Uso: node tests/e2e/panel.mjs <carpeta de capturas>
import { servir } from '../../tools/servir.mjs';
import { abrir, sleep } from './cdp.mjs';
import { configurar, clic, abrirJuego } from './ayuda.mjs';

const out = process.argv[2];
const srv = await servir(8082);
const b = await abrir({ width: 1024, height: 768, port: 9334 });
let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : ' FALLA ') + m); if (!c) fallos++; };
try {
  await b.goto('http://localhost:8082/');
  await configurar(b, { minutos: 10 });

  // --- abrir el panel: mantener el candado 3 s y poner el PIN ---
  const lock = await b.center('.corner-btn');
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: lock.x, y: lock.y }] });
  await sleep(1000);
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(300);
  ok(!(await b.eval("!!document.querySelector('.pin-pad')")), 'soltar el candado antes de 3 s NO abre el PIN');
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: lock.x, y: lock.y }] });
  await sleep(3300);
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await b.waitFor("!!document.querySelector('.pin-pad')");
  for (const d of '9999') await clic(b, '.pin-key', d);
  await sleep(500);
  ok(await b.eval("!!document.querySelector('.pin-pad')"), 'un PIN equivocado no abre el panel');
  await b.shot(out + '/50-pin-mal.png');
  for (const d of '1234') await clic(b, '.pin-key', d);
  await b.waitFor("!!document.querySelector('.panel')");
  ok(true, 'con el PIN bueno se abre el panel');
  await sleep(500);

  // --- cargar datos de demostración y recorrer las pestañas ---
  const tabs = ['resumen', 'limites', 'uso', 'desempeno', 'juegos', 'ajustes', 'privacidad'];
  const nombres = ['Hoy', 'Límites', 'Uso', 'Desempeño', 'Juegos', 'Ajustes', 'Privacidad'];
  await clic(b, '.p-tab', 'Uso');
  await sleep(400);
  ok(await clic(b, '.p-btn', 'Cargar datos de demostración'), 'el botón de datos de demostración está en Uso');
  await sleep(2000);
  for (let i = 0; i < tabs.length; i++) {
    await clic(b, '.p-tab', nombres[i]);
    await sleep(700);
    const texto = await b.eval("document.querySelector('#p-content').innerText.length");
    ok(texto > 40, `pestaña ${nombres[i]} se dibuja (${texto} caracteres)`);
    await b.shot(out + `/6${i}-${tabs[i]}.png`);
  }
} catch (e) { console.log('ERROR', e.stack); fallos++; await b.shot(out + '/99-error.png'); }
console.log('--- consola ---\n' + b.logs.join('\n'));
console.log(fallos ? `\n${fallos} FALLO(S)` : '\nTodo bien');
await b.close();
srv.close();
