// Prueba de navegador de los cuatro juegos con toques reales. Uso: node tests/e2e/juegos.mjs <carpeta de capturas>
import { servir } from '../../tools/servir.mjs';
import { abrir, sleep } from './cdp.mjs';
import { configurar, abrirJuego } from './ayuda.mjs';

const out = process.argv[2];
const srv = await servir(8081);
const b = await abrir({ width: 1024, height: 768 });
let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : ' FALLA ') + m); if (!c) fallos++; };
try {
  await b.goto('http://localhost:8081/');
  await configurar(b);
  await b.shot(out + '/10-menu.png');

  // ---------- Colorear ----------
  await abrirJuego(b, 'colorear');
  await b.shot(out + '/11-colorear.png');
  const info = await b.eval(`(() => ({ pictureRegions: document.querySelectorAll('[data-r]').length, pencils: document.querySelectorAll('.co-pencil').length, mode: document.querySelector('.co-tool.mode.on')?.getAttribute('aria-label') }))()`);
  console.log(info);
  ok(info.pencils === 10, '10 lápices');
  ok(info.pictureRegions > 5, 'el dibujo tiene regiones');
  // pinta cada región con un lápiz distinto tocando su centro
  const n = info.pictureRegions;
  for (let i = 0; i < n; i++) {
    await b.tapSel(`.co-pencil:nth-child(${(i % 10) + 1})`);
    const c = await b.eval(`(() => { const e = document.querySelectorAll('[data-r]')[${i}]; const r = e.getBBox(); const svg = e.ownerSVGElement; const m = e.getScreenCTM(); const pt = svg.createSVGPoint(); pt.x = r.x + r.width/2; pt.y = r.y + r.height/2; const p = pt.matrixTransform(m); return { x: p.x, y: p.y }; })()`);
    await b.tap(c.x, c.y);
    await sleep(120);
  }
  const filled = await b.eval(`[...document.querySelectorAll('[data-r]')].filter(e => e.getAttribute('fill') !== '#ffffff').length`);
  console.log('regiones pintadas:', filled, 'de', n);
  await sleep(300);
  await b.shot(out + '/12-colorear-pintado.png');
  ok(filled >= n - 2, 'al tocar el centro de cada región se pinta (centros de formas huecas pueden caer en otra)');
  await sleep(2500);
  await b.shot(out + '/13-colorear-fiesta.png');
  const dibujos = await b.eval(`window.__ayd.storage.drawings.all().then(a => a.length)`);
  ok(dibujos === 1, 'al terminar se guardó el dibujo (' + dibujos + ')');
  // modo libre
  await sleep(3500);
  await b.tapSel('.co-tool.mode:nth-child(2)');
  await b.tapSel('.co-pencil:nth-child(6)');
  const bb = await b.center('.co-board');
  await b.drag(bb.x - 100, bb.y - 60, bb.x + 100, bb.y + 60);
  await b.drag(bb.x - 100, bb.y + 60, bb.x + 100, bb.y - 60);
  await sleep(300);
  await b.shot(out + '/14-colorear-libre.png');
  const estrellas = await b.eval(`window.__ayd.storage.get('rewards').stars`);
  ok(estrellas === 1, 'terminar un dibujo da una estrella (' + estrellas + ')');
  // galería
  await b.tapSel('.co-tool[aria-label="Mis dibujos"]');
  await sleep(500);
  await b.shot(out + '/15-galeria.png');

  // ---------- Burbujas ----------
  await b.eval("document.querySelector('.co-gallery .btn')?.click()");
  await b.eval("document.querySelector('.topbar .btn')?.click()");
  await b.waitFor("!!document.querySelector('.screen.home')");
  await abrirJuego(b, 'burbujas');
  await sleep(3500);
  await b.shot(out + '/20-burbujas.png');
  let reventadas = 0;
  for (let i = 0; i < 6; i++) {
    const c = await b.center('.bubble');
    if (c) { await b.tap(c.x, c.y); reventadas++; }
    await sleep(500);
  }
  const quedan = await b.eval("document.querySelectorAll('.bubble').length");
  ok(reventadas >= 3, 'se reventaron burbujas con toques reales (' + reventadas + ', quedan ' + quedan + ')');
  const popEvents = await b.eval("window.__ayd.storage.events.all().then(a => a.filter(e => e.type === 'result' && e.data.task === 'pop').length)");
  ok(popEvents >= 3, 'cada burbuja deja su resultado (' + popEvents + ')');
  await b.eval("document.querySelector('.topbar .btn')?.click()");
  await b.waitFor("!!document.querySelector('.screen.home')");

  // ---------- Formas y colores ----------
  await abrirJuego(b, 'formas');
  await sleep(900);
  await b.shot(out + '/30-formas.png');
  for (let ronda = 0; ronda < 2; ronda++) {
    const n = await b.eval("document.querySelectorAll('.fm-piece:not(.placed)').length");
    for (let i = 0; i < n; i++) {
      // la pieza y su destino comparten orden de clave; se busca por el color o la silueta correcta
      const par = await b.eval(`(() => {
        const piece = document.querySelector('.fm-piece:not(.placed)');
        const slots = [...document.querySelectorAll('.fm-slot:not(.filled), .fm-basket:not(.filled)')];
        const pr = piece.getBoundingClientRect();
        const pc = piece.querySelector('path'); const pf = pc.getAttribute('fill'); const pd = pc.getAttribute('d');
        let dest = slots.find(s => s.classList.contains('fm-slot') ? s.querySelector('path').getAttribute('d') === pd : getComputedStyle(s).getPropertyValue('--c').trim().toLowerCase() === pf.toLowerCase());
        const r = dest.getBoundingClientRect();
        return { x0: pr.left + pr.width/2, y0: pr.top + pr.height/2, x1: r.left + r.width/2, y1: r.top + r.height/2 };
      })()`);
      await b.drag(par.x0, par.y0, par.x1, par.y1);
      await sleep(450);
    }
    await sleep(ronda === 0 ? 800 : 200);
    if (ronda === 0) { await b.shot(out + '/31-formas-ronda.png'); await sleep(3200); }
  }
  const matches = await b.eval("window.__ayd.storage.events.all().then(a => a.filter(e => e.type === 'result' && /match_/.test(e.data.task)).length)");
  ok(matches >= 4, 'las piezas arrastradas a su lugar se registran (' + matches + ')');
  await b.eval("document.querySelector('.topbar .btn')?.click()");
  await b.waitFor("!!document.querySelector('.screen.home')");

  // ---------- Cuenta con el gato ----------
  await abrirJuego(b, 'cuenta');
  await sleep(900);
  await b.shot(out + '/40-cuenta.png');
  for (let ronda = 0; ronda < 2; ronda++) {
    const n = await b.eval("document.querySelectorAll('.cu-item').length");
    for (let i = 0; i < n; i++) {
      const c = await b.center('.cu-item:not(.counted)');
      await b.tap(c.x, c.y);
      await sleep(260);
    }
    await b.waitFor("document.querySelector('.cu-answers.on')");
    if (ronda === 0) await b.shot(out + '/41-cuenta-opciones.png');
    const eligidas = await b.eval(`(() => { const btn = [...document.querySelectorAll('.cu-choice')].find(x => x.getAttribute('aria-label') === String(${n})); const r = btn.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
    await b.tap(eligidas.x, eligidas.y);
    await sleep(ronda === 0 ? 3600 : 600);
  }
  const cuentas = await b.eval("window.__ayd.storage.events.all().then(a => a.filter(e => e.type === 'result' && e.data.task === 'count').length)");
  ok(cuentas === 2, 'dos conteos correctos registrados (' + cuentas + ')');
  // equivocarse nunca castiga: dos errores y el gato cuenta con ella
  await b.shot(out + '/42-cuenta-2.png');
} catch (e) { console.log('ERROR', e.stack); fallos++; }
console.log('--- consola ---\n' + b.logs.join('\n'));
console.log(fallos ? `\n${fallos} FALLO(S)` : '\nTodo bien');
await b.close();
srv.close();
