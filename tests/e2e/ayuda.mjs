// Pasos comunes de las pruebas de navegador.
import { sleep } from './cdp.mjs';

export const clic = (b, sel, text) =>
  b.eval(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const e = ${text ? `els.find(x=>x.textContent.includes(${JSON.stringify(text)}))` : 'els[0]'}; if(!e) return false; e.click(); return true; })()`);

export const escribir = (b, sel, v) =>
  b.eval(`(() => { const i=document.querySelector(${JSON.stringify(sel)}); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);

/** Recorre la configuración inicial como lo haría un papá. */
export async function configurar(b, { nombre = 'Luna', nacimiento = '2022-03-10', color = 'rosa', animal = 'perro', pin = '1234', minutos = null } = {}) {
  await b.waitFor("!!document.querySelector('.setup')");
  await escribir(b, 'input[type=text]', nombre);
  await escribir(b, 'input[type=date]', nacimiento);
  await sleep(100);
  await clic(b, '.setup-nav button', 'Siguiente');
  await sleep(250);
  await clic(b, `.p-swatch[aria-label=${color}]`);
  await sleep(100);
  await clic(b, `.p-animal[data-id=${animal}]`);
  await clic(b, '.setup-nav button', 'Siguiente');
  await sleep(250);
  for (let r = 0; r < 2; r++) {
    for (const d of pin) await clic(b, '.pin-key', d);
    await sleep(400);
  }
  await sleep(400);
  if (minutos) for (let i = 0; i < 40; i++) { const t = await b.eval("document.querySelector('.p-step-val')?.textContent"); if (parseInt(t) === minutos) break; await clic(b, parseInt(t) < minutos ? '.p-stepper button[aria-label=Más]' : '.p-stepper button[aria-label=Menos]'); }
  await clic(b, '.setup-nav button', 'Siguiente');
  await sleep(250);
  await clic(b, '.setup-nav button', 'Empezar');
  await b.waitFor("!!document.querySelector('.screen.home')");
  await sleep(500);
}

export async function abrirJuego(b, id) {
  await b.eval(`document.querySelector('.game-card[data-game=${id}]')?.click() ?? false`);
  await b.waitFor(`!!document.querySelector('.game-screen[data-game=${id}]')`);
  await sleep(600);
}
