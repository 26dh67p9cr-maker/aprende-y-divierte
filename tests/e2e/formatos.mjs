// Capturas en vertical y en pantalla pequeña. Uso: node tests/e2e/formatos.mjs <carpeta>
import { servir } from '../../tools/servir.mjs';
import { abrir, sleep } from './cdp.mjs';
import { configurar, abrirJuego } from './ayuda.mjs';
const out = process.argv[2];
const srv = await servir(8085);
const b = await abrir({ width: 768, height: 1024, port: 9337 });
try {
  await b.goto('http://localhost:8085/');
  await configurar(b);
  for (const [n, w, h] of [['vertical', 768, 1024], ['telefono', 390, 844], ['horizontal-chica', 800, 480]]) {
    await b.setSize(w, h);
    await sleep(500);
    await b.eval("document.querySelector('.topbar .btn')?.click()");
    await sleep(400);
    await b.shot(`${out}/90-${n}-menu.png`);
    for (const g of ['colorear', 'formas', 'cuenta']) {
      await abrirJuego(b, g);
      await sleep(500);
      await b.shot(`${out}/90-${n}-${g}.png`);
      await b.eval("document.querySelector('.topbar .btn')?.click()");
      await b.waitFor("!!document.querySelector('.screen.home')");
    }
  }
} catch (e) { console.log('ERROR', e.stack); }
console.log(b.logs.join('\n'));
await b.close(); srv.close();
