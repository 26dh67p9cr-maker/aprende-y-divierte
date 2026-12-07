import { h } from '../../core/ui.js';
import { COLORS, mixHex } from '../colorear/palette.js';
import { shuffle } from '../../core/util.js';

const RECIPES = [
  { a: '#ff3b4e', b: '#ffd91a' },
  { a: '#3fcf4f', b: '#35a7ff' },
  { a: '#ff5fb7', b: '#35a7ff' },
];
const WARM = new Set(['rojo', 'naranja', 'amarillo', 'coral', 'mandarina', 'mango', 'cereza']);
const tint = (hex, amount) => {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return '#' + rgb.map((v) => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0')).join('');
};

export async function start(root, session) {
  const { audio } = session;
  let round = -1, attempts = 0, phase = 0, destroyed = false;
  const title = h('h1', { class: 'cl-title' });
  const hint = h('p', { class: 'cl-hint', 'aria-live': 'polite' });
  const stage = h('div', { class: 'cl-stage' });
  const board = h('div', { class: 'cl-game' }, h('header', { class: 'cl-head' }, title, hint), stage);
  root.append(board);

  function feedback(ok) {
    attempts++; audio.music.poke();
    if (ok) {
      phase++; audio.good();
      session.result({ task: ['shade_order', 'temperature', 'color_mix'][round], skills: ['colors', 'creativity'], ok: true, attempts, score: Math.max(0.4, 1 - (attempts - 1) * 0.16) });
      session.report({ ok: true, attempts }); attempts = 0;
      if (phase % 3 === 0) { audio.success(); session.celebrate({ big: false }); session.reward(1); }
      if (!destroyed) newRound();
    } else {
      audio.tap(); hint.textContent = round === 0 ? 'Prueba con otro tono. ¡Tú puedes!' : 'Mira los colores otra vez y prueba de nuevo.';
      stage.classList.remove('cl-nudge'); void stage.offsetWidth; stage.classList.add('cl-nudge');
    }
  }

  function newRound() {
    if (destroyed) return;
    round = (round + 1) % 3; stage.replaceChildren();
    if (round === 0) gradation(); else if (round === 1) temperature(); else recipe();
  }

  function gradation() {
    const base = COLORS[Math.floor(Math.random() * COLORS.length)].hex;
    const steps = [0.62, 0.42, 0.2, 0];
    const shades = shuffle(steps.map((amount, key) => ({ amount, color: tint(base, amount), key })));
    let target = 0;
    title.textContent = 'Escalera de tonos'; hint.textContent = 'Toca primero el más clarito.';
    const tray = h('div', { class: 'cl-choices' });
    function paint() {
      tray.replaceChildren(...shades.map((shade) => h('button', {
        class: 'btn cl-choice', type: 'button', style: { '--paint': shade.color }, 'aria-label': `Tono ${Math.round(shade.amount * 100)} por ciento`,
        onClick: () => {
          if (shade.key === target) {
            audio.note(Math.min(9, target + 2)); target++;
            if (target === steps.length) feedback(true);
            else { hint.textContent = ['¡Buen ojo! Ahora busca uno un poquito más oscuro.', '¡Así! ¿Cuál sigue?', '¡Ya casi completas la escalera!'][target - 1]; paint(); }
          } else feedback(false);
        },
      }, h('i', { class: 'cl-dot' }))));
    }
    paint(); stage.append(tray);
  }

  function temperature() {
    const warm = Math.random() > 0.5;
    const candidates = COLORS.filter((c) => WARM.has(c.id));
    const cold = COLORS.filter((c) => !WARM.has(c.id) && !['gris', 'café', 'noche'].includes(c.id));
    const pool = warm ? candidates : cold;
    const item = pool[Math.floor(Math.random() * pool.length)];
    title.textContent = '¿Sol o mar?'; hint.textContent = '¿Este color se siente cálido o frío?';
    stage.append(h('div', { class: 'cl-sample', style: { '--paint': item.hex }, 'aria-label': item.id }),
      h('div', { class: 'cl-choices' },
        h('button', { class: 'btn cl-answer warm', type: 'button', onClick: () => feedback(warm) }, '☀️', h('span', {}, 'Cálido')),
        h('button', { class: 'btn cl-answer cool', type: 'button', onClick: () => feedback(!warm) }, '🌊', h('span', {}, 'Frío'))));
  }

  function recipe() {
    const rec = RECIPES[Math.floor(Math.random() * RECIPES.length)];
    const correct = mixHex(rec.a, rec.b);
    const options = shuffle([correct, tint(correct, 0.34), mixHex(correct, '#fff1a8')]);
    title.textContent = 'Receta de color'; hint.textContent = '¿Qué color aparece al juntar estas pinturas?';
    stage.append(h('div', { class: 'cl-mix' }, h('i', { style: { '--paint': rec.a } }), h('span', {}, '+'), h('i', { style: { '--paint': rec.b } }), h('span', {}, '→'), h('b', { style: { '--paint': correct }, 'aria-hidden': 'true' })),
      h('div', { class: 'cl-choices' }, ...options.map((hex, i) => h('button', { class: 'btn cl-choice', type: 'button', style: { '--paint': hex }, 'aria-label': `Mezcla ${i + 1}`, onClick: () => feedback(hex === correct) }, h('i', { class: 'cl-dot' })))));
  }

  newRound();
  return { destroy() { destroyed = true; board.remove(); } };
}
