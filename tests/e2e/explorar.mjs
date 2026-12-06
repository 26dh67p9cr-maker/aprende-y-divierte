import { servir } from '../../tools/servir.mjs';
import { abrir, sleep } from './cdp.mjs';
const out = process.argv[2];
const srv = await servir(8081);
const b = await abrir({ width: 1024, height: 768 });
const click = (sel, text) => b.eval(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const e = ${text ? `els.find(x=>x.textContent.trim().startsWith(${JSON.stringify(text)}))` : 'els[0]'}; if(!e) return false; e.click(); return true; })()`);
const typeIn = (sel, v) => b.eval(`(() => { const i=document.querySelector(${JSON.stringify(sel)}); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
const step = async (name, fn) => { try { await fn(); } catch (e) { console.log('FALLO en', name, '→', e.message); await b.shot(out + '/fallo-' + name + '.png'); } };
try {
  await b.goto('http://localhost:8081/');
  await sleep(2000);
  await step('setup0', async () => { await typeIn('input[type=text]', 'Luna'); await typeIn('input[type=date]', '2022-03-10'); await sleep(100); await click('.setup-nav button', 'Siguiente'); await sleep(300); });
  await step('setup1', async () => { await b.shot(out + '/02-gustos.png'); await click('.p-swatch[aria-label=rosa]'); await sleep(100); await click('.p-animal[data-id=perro]'); await click('.setup-nav button', 'Siguiente'); await sleep(300); });
  await step('pin', async () => { for (let r = 0; r < 2; r++) { for (const d of '1234') await click('.pin-key', d); await sleep(400); } await sleep(400); });
  await step('setup3', async () => { await b.shot(out + '/03-tiempo.png'); await click('.setup-nav button', 'Siguiente'); await sleep(300); });
  await step('setup4', async () => { await click('.setup-nav button', 'Empezar'); await sleep(1500); });
  console.log('pantalla:', await b.eval("document.querySelector('.screen')?.className"));
  await b.shot(out + '/04-inicio.png');
  console.log('tarjetas:', await b.eval("[...document.querySelectorAll('.game-card')].map(c=>c.textContent.trim()).join(' | ')"));
} catch (e) { console.log('ERROR', e.message); }
console.log('--- consola ---\n' + b.logs.join('\n'));
await b.close();
srv.close();
