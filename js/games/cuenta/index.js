// Cuenta con el gato: toca cada objeto para contarlo (suena una nota más alta cada vez)
// y después elige cuántos había. Si se equivoca, el gato cuenta con ella: nunca se pierde.
import { h, sizeOf } from '../../core/ui.js';
import { shapeSvg } from '../../core/shapes.js';
import { clamp, rand, randInt, sleep, shuffle, pick } from '../../core/util.js';

// nivel -> cantidad mínima y máxima de objetos, y cuántas opciones de respuesta se muestran
const LEVELS = {
  1: { min: 1, max: 3, options: 3, size: 140 },
  2: { min: 1, max: 4, options: 3, size: 124 },
  3: { min: 2, max: 5, options: 4, size: 112 },
  4: { min: 2, max: 5, options: 5, size: 100 },
  5: { min: 3, max: 5, options: 5, size: 92 },
};

const THINGS = [
  (s) => shapeSvg('estrella', { fill: '#ffd91a', size: s, strokeWidth: 5 }),
  (s) => shapeSvg('corazon', { fill: '#ff5fb7', size: s, strokeWidth: 5 }),
  (s) => shapeSvg('circulo', { fill: '#35a7ff', size: s, strokeWidth: 5 }),
  (s) => shapeSvg('rombo', { fill: '#3fcf4f', size: s, strokeWidth: 5 }),
  (s) =>
    `<svg viewBox="0 0 100 100" width="${s}" height="${s}"><path d="M14 52C30 24 62 24 76 46L94 30V74L76 58C62 80 30 80 14 52Z" fill="#ff8a1f" stroke="#2b2350" stroke-width="5" stroke-linejoin="round"/><circle cx="30" cy="48" r="4.5" fill="#2b2350"/></svg>`, // pez
  (s) =>
    `<svg viewBox="0 0 100 100" width="${s}" height="${s}"><path d="M50 26C30 12 8 30 14 58C20 84 40 92 50 86C60 92 80 84 86 58C92 30 70 12 50 26Z" fill="#ff3b4e" stroke="#2b2350" stroke-width="5" stroke-linejoin="round"/><path d="M50 26C50 16 56 10 64 8" fill="none" stroke="#2b2350" stroke-width="5" stroke-linecap="round"/><path d="M60 14C70 6 82 10 82 10C80 20 70 22 60 14Z" fill="#3fcf4f" stroke="#2b2350" stroke-width="4" stroke-linejoin="round"/></svg>`, // manzana
];

/** Puntitos de un número (1..5), como en un dado, para quien aún no lee el numeral. */
function pips(n, size) {
  const spots = { 1: [[50, 50]], 2: [[30, 30], [70, 70]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[30, 30], [70, 30], [30, 70], [70, 70]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]] }[n];
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${spots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#2b2350"/>`).join('')}</svg>`;
}

export async function start(root, session) {
  const { audio } = session;
  const cat = session.mascot({ size: 120 });
  const play = h('div', { class: 'cu-play' });
  const answers = h('div', { class: 'cu-answers' });
  const badge = h('div', { class: 'cu-badge', 'aria-live': 'polite' });
  const wrap = h('div', { class: 'cu' }, h('div', { class: 'cu-top' }, cat, badge), play, answers);
  root.append(wrap);
  let destroyed = false;
  let asked = 0;
  let sessionToken = 0;

  const alive = (tok) => !destroyed && tok === sessionToken;

  async function round() {
    const tok = ++sessionToken;
    const L = LEVELS[clamp(session.level, 1, 5)];
    const n = randInt(L.min, L.max);
    const thing = pick(THINGS);
    asked++;
    play.replaceChildren();
    answers.replaceChildren();
    answers.classList.remove('on');
    badge.textContent = '';

    await sleep(80);
    if (!alive(tok)) return;
    const { w, h: hh } = sizeOf(play);
    const size = Math.min(L.size, Math.floor(Math.min(w, hh) / 2.4));
    const spots = layout(n, w, hh, size);
    const items = spots.map(([x, y], i) => {
      const el = h('button', { class: 'cu-item', type: 'button', 'aria-label': 'objeto', html: thing(size), style: { left: x + 'px', top: y + 'px', width: size + 'px', height: size + 'px', '--d': i * 70 + 'ms' } });
      return { el, counted: false };
    });
    items.forEach((it) => play.append(it.el));

    let counted = 0;
    let shownAt = performance.now();
    const cheer = () => session.mood(cat, 'nod');

    for (const it of items) {
      it.el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (it.counted) return audio.tap();
        if (answers.classList.contains('on')) return;
        it.counted = true;
        counted++;
        it.el.classList.add('counted');
        const num = h('i', { class: 'cu-num' }, String(counted));
        it.el.append(num);
        audio.note(counted * 2 - 1, { gain: 0.3, dur: 0.9 });
        audio.music.poke();
        badge.replaceChildren(h('b', {}, String(counted)));
        badge.classList.remove('hop');
        void badge.offsetWidth;
        badge.classList.add('hop');
        cheer();
        if (counted === n) later(askNow, 700);
      });
    }

    const later = (fn, ms) =>
      setTimeout(() => {
        if (alive(tok)) fn();
      }, ms);

    async function countAlong() {
      // El gato cuenta con ella: cada objeto salta, uno tras otro.
      for (let i = 0; i < items.length; i++) {
        if (!alive(tok)) return;
        const it = items[i];
        it.el.classList.remove('counted');
        void it.el.offsetWidth;
        it.el.classList.add('counted');
        it.el.querySelector('.cu-num')?.remove();
        it.el.append(h('i', { class: 'cu-num' }, String(i + 1)));
        audio.note(i * 2 + 1, { gain: 0.3 });
        badge.replaceChildren(h('b', {}, String(i + 1)));
        await sleep(650);
      }
    }

    function askNow() {
      shownAt = performance.now();
      let attempts = 0;
      const nums = shuffle([...new Set([n, ...shuffle([1, 2, 3, 4, 5].filter((x) => x !== n)).slice(0, L.options - 1)])]).slice(0, L.options);
      nums.sort((a, b) => a - b);
      const btns = nums.map((v) =>
        h(
          'button',
          {
            class: 'btn cu-choice',
            type: 'button',
            'aria-label': String(v),
            onClick: async (ev) => {
              if (btns.some((b) => b.disabled)) return;
              attempts++;
              audio.music.poke();
              if (v === n) {
                btns.forEach((b) => (b.disabled = true));
                ev.currentTarget.classList.add('right');
                audio.good();
                audio.meow({ when: 0.16 });
                session.result({ task: 'count', skills: ['counting'], ok: true, attempts, reactionMs: Math.round(performance.now() - shownAt), n });
                session.report({ ok: true, attempts });
                session.mood(cat, 'cheer', 1800);
                await sleep(500);
                if (!alive(tok)) return;
                audio.success();
                session.celebrate({ big: false });
                if (asked % 2 === 0) session.reward(1);
                later(round, 2700);
              } else {
                audio.oops();
                ev.currentTarget.classList.add('shake');
                setTimeout(() => ev.currentTarget.classList.remove('shake'), 450);
                ev.currentTarget.disabled = true;
                ev.currentTarget.classList.add('gone');
                if (attempts >= 2) {
                  // Ya intentó dos veces: se cuenta juntas y se resalta la buena.
                  session.result({ task: 'count', skills: ['counting'], ok: true, attempts: attempts + 1, reactionMs: Math.round(performance.now() - shownAt), n });
                  session.report({ ok: true, attempts: attempts + 1 });
                  btns.forEach((b) => (b.disabled = true));
                  await sleep(400);
                  await countAlong();
                  if (!alive(tok)) return;
                  btns.find((b) => b.getAttribute('aria-label') === String(n))?.classList.add('right');
                  audio.good();
                  audio.meow({ when: 0.16 });
                  later(round, 1800);
                }
              }
            },
          },
          h('span', { class: 'cu-pips', html: pips(v, 56) }),
          h('span', { class: 'cu-digit' }, String(v)),
        ),
      );
      answers.append(...btns);
      answers.classList.add('on');
    }
  }

  round();
  audio.meow();

  return {
    destroy() {
      destroyed = true;
      wrap.remove();
    },
  };
}

/** Reparte n puntos sin que se encimen, dentro de un área w x h (esquina superior izquierda de cada uno). */
function layout(n, w, hh, size) {
  const pts = [];
  const pad = 10;
  for (let i = 0; i < n; i++) {
    let best = null;
    let bestD = -1;
    for (let tries = 0; tries < 60; tries++) {
      const p = [rand(pad, Math.max(pad + 1, w - size - pad)), rand(pad, Math.max(pad + 1, hh - size - pad))];
      const d = pts.length ? Math.min(...pts.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))) : 999;
      if (d > bestD) {
        bestD = d;
        best = p;
      }
      if (d > size * 1.15) break;
    }
    pts.push(best);
  }
  return pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
}
