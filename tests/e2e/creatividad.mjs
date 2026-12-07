// Verifica el estudio creativo, las dos actividades nuevas y su enlace con Colorear.
import { servir } from '../../tools/servir.mjs';
import { abrir, sleep } from './cdp.mjs';
import { configurar, abrirJuego } from './ayuda.mjs';

const out = process.argv[2];
const srv = await servir(8085);
const b = await abrir({ width: 1280, height: 900, port: 9338 });
let fallos = 0;
const ok = (condition, message) => { console.log((condition ? '  ok  ' : ' FALLA ') + message); if (!condition) fallos++; };
const volver = async () => {
  await b.eval("document.querySelector('.topbar .btn')?.click()");
  await b.waitFor("!!document.querySelector('.screen.home')");
};

try {
  await b.goto('http://localhost:8085/');
  await configurar(b);
  const games = await b.eval('[...document.querySelectorAll(".game-card")].map((e) => e.dataset.game)');
  ok(games.includes('geometria-composicion') && games.includes('laboratorio-color'), 'el menú muestra las dos actividades nuevas');

  await abrirJuego(b, 'geometria-composicion');
  const geometry = await b.eval('({ pieces: document.querySelectorAll(".geo-piece").length, targets: document.querySelectorAll(".geo-target").length })');
  ok(geometry.pieces >= 5 && geometry.pieces === geometry.targets, 'Taller de formas crea piezas y siluetas');
  await b.tapSel('.geo-action');
  ok((await b.eval('document.querySelector(".geo-piece")?.style.transform.includes("90deg")')) === true, 'la pieza activa gira en pasos de 90 grados');
  for (let index = 0; index < geometry.pieces; index++) {
    const piece = `.geo-piece[data-target-index="${index}"]`;
    const target = `.geo-target[data-target-index="${index}"]`;
    await b.eval(`document.querySelector(${JSON.stringify(piece)})?.click()`);
    const angles = await b.eval(`(() => { const p=document.querySelector(${JSON.stringify(piece)}); const t=document.querySelector(${JSON.stringify(target)}); const deg=(s)=>Number(s.split('rotate(')[1]?.split('deg')[0]||0); return { now:deg(p.style.transform), want:deg(t.style.transform) }; })()`);
    let turns = ((angles.want - angles.now) % 360 + 360) % 360 / 90;
    while (turns-- > 0) await b.eval("document.querySelector('.geo-action')?.click()");
    const centers = await b.eval(`(() => { const r=document.querySelector(${JSON.stringify(piece)}).getBoundingClientRect(); const t=document.querySelector(${JSON.stringify(target)}).getBoundingClientRect(); return { x:r.left+r.width/2, y:r.top+r.height/2, tx:t.left+t.width/2, ty:t.top+t.height/2 }; })()`);
    await b.drag(centers.x, centers.y, centers.tx, centers.ty);
  }
  ok(await b.eval('!document.querySelector(".geo-guide-btn").hidden'), 'al completar la figura se habilita enviarla al lienzo');
  await b.eval("(() => { const button=document.querySelector('.geo-guide-btn'); if(!button.hidden) button.click(); })()");
  ok(await b.eval('window.__ayd.storage.get("creative").guide?.parts.length > 0'), 'la composición se guarda como guía local');
  await volver();
  await abrirJuego(b, 'colorear');
  ok(await b.eval('!!document.querySelector(".co-guide-svg")'), 'Colorear recibe la composición desde Taller de formas');
  await volver();

  await abrirJuego(b, 'laboratorio-color');
  ok((await b.eval('document.querySelector(".cl-title")?.textContent')) === 'Escalera de tonos', 'Laboratorio de color abre su primera actividad');
  ok((await b.eval('document.querySelectorAll(".cl-choice").length')) === 4, 'la escalera presenta cuatro tonos para ordenar');
  await volver();

  await abrirJuego(b, 'colorear');
  await b.eval("document.querySelector('.co-material')?.click()");
  ok((await b.eval('document.querySelector(".co-material")?.getAttribute("aria-label")'))?.includes('Crayón'), 'se puede cambiar de material de dibujo');

  await b.eval(`document.querySelector('.co-tool[aria-label="Más colores"]')?.click()`);
  await b.eval("[...document.querySelectorAll('.co-color-tab')].find((e) => e.textContent.includes('Sol y fuego'))?.click()");
  const swatches = await b.eval('document.querySelectorAll(".co-studio-swatch").length');
  ok(swatches > 4, 'la paleta organiza una familia amplia de colores');
  await b.eval("document.querySelector('.co-mix-button')?.click()");
  ok((await b.eval('document.querySelector(".co-studio-colors")?.textContent'))?.includes('mezcla'), 'la mezcla creada aparece como color elegible');
  await b.eval("document.querySelector('.co-studio-panel .btn.round')?.click()");

  await b.eval(`document.querySelector('.co-tool[aria-label="Tamaño de herramienta"]')?.click()`);
  const size = await b.eval('({ range: !!document.querySelector(".co-size-range"), preview: !!document.querySelector(".co-tip-preview") })');
  ok(size.range && size.preview, 'el tamaño preciso incluye control y vista previa de punta');
  await b.eval("document.querySelector('.co-studio-panel .btn.round')?.click()");

  await b.eval(`document.querySelector('.co-tool[aria-label="Estudio creativo"]')?.click()`);
  await b.eval("[...document.querySelectorAll('.co-studio-tab')].find((e) => e.textContent === 'Ideas')?.click()");
  const tips = await b.eval('document.querySelectorAll(".co-tip-card").length');
  ok(tips >= 4, 'la mentoría ofrece ideas artísticas con acciones para probar');
  await b.eval("[...document.querySelectorAll('.co-tip-try')].find((e) => e.getAttribute('aria-label')?.includes('formas'))?.click()");
  ok(await b.eval('!!document.querySelector(".co-guide-svg")'), 'una idea de formas coloca una guía directamente en el lienzo');

  await b.shot(out + '/90-estudio-creativo.png');
  console.log('consola:', b.logs.length ? b.logs.join('\n') : 'sin errores');
  ok(b.logs.length === 0, 'sin errores de consola en los juegos creativos');
} catch (error) {
  fallos++;
  console.error('ERROR', error);
  console.error('--- consola ---\n' + b.logs.join('\n'));
  try { await b.shot(out + '/99-creatividad-error.png'); } catch {}
} finally {
  await b.close();
  await srv.close();
}
process.exit(fallos ? 1 : 0);
