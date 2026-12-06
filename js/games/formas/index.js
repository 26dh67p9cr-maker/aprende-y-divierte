// Formas y colores: se arrastra cada pieza a su silueta (formas) o a la canasta de su color.
// Varias piezas se pueden arrastrar a la vez con varios dedos. Equivocarse sólo regresa la pieza.
import { h, sizeOf } from '../../core/ui.js';
import { shapeSvg, SHAPE_KINDS } from '../../core/shapes.js';
import { PENCILS } from '../../core/palette.js';
import { clamp, shuffle, sleep } from '../../core/util.js';

// nivel -> cuántas piezas, qué tipos de ronda hay, y cuánto se perdona al soltar
const LEVELS = {
  1: { n: 2, modes: ['shape'], snap: 1.0, kinds: ['circulo', 'cuadrado', 'triangulo'] },
  2: { n: 3, modes: ['shape'], snap: 0.85, kinds: ['circulo', 'cuadrado', 'triangulo', 'estrella'] },
  3: { n: 3, modes: ['shape', 'color'], snap: 0.75, kinds: SHAPE_KINDS },
  4: { n: 4, modes: ['shape', 'color'], snap: 0.65, kinds: SHAPE_KINDS },
  5: { n: 5, modes: ['shape', 'color'], snap: 0.55, kinds: SHAPE_KINDS },
};
// Colores bien distintos entre sí para las canastas.
const COLOR_POOL = ['rojo', 'amarillo', 'verde', 'celeste', 'morado', 'naranja', 'rosa'];
const hexOf = (id) => PENCILS.find((p) => p.id === id).hex;

export async function start(root, session) {
  const { audio } = session;
  const board = h('div', { class: 'fm-board' });
  root.append(board);
  let destroyed = false;
  let roundNo = 0;
  let lastMode = null;
  let busy = false;

  const later = async (ms) => {
    await sleep(ms);
    return !destroyed;
  };

  async function newRound() {
    if (destroyed) return;
    busy = true;
    board.replaceChildren();
    const L = LEVELS[clamp(session.level, 1, 5)];
    const mode = L.modes.length === 1 ? L.modes[0] : lastMode === 'shape' ? 'color' : 'shape';
    lastMode = mode;
    roundNo++;
    const { w, h: hh } = sizeOf(board);
    const n = L.n;

    // Qué se pide: n formas distintas (modo forma) o n colores distintos (modo color).
    const kinds = shuffle(L.kinds).slice(0, n);
    const colors = shuffle(COLOR_POOL).slice(0, n);
    const slotSize = Math.round(clamp(Math.min(w / (n + 0.6), hh / 3.1), 90, 170));
    const pieceSize = Math.round(slotSize * 0.82);

    const slots = [];
    const pieces = [];
    const rowY = (r) => (r === 0 ? hh * 0.27 : hh * 0.74);
    const colX = (i, total) => (w * (i + 0.5)) / total;

    const slotOrder = shuffle([...Array(n).keys()]);
    const pieceOrder = shuffle([...Array(n).keys()]);

    for (let i = 0; i < n; i++) {
      const idx = slotOrder[i];
      const el =
        mode === 'shape'
          ? h('div', { class: 'fm-slot', html: shapeSvg(kinds[idx], { fill: '#ffffff', size: slotSize, strokeWidth: 3.5, dash: true, opacity: 0.5 }) })
          : h('div', { class: 'fm-basket', style: { '--c': hexOf(colors[idx]), width: slotSize + 'px', height: slotSize + 'px' } }, h('i', {}));
      const x = colX(i, n);
      const y = rowY(0);
      el.style.cssText += `;left:${x - slotSize / 2}px;top:${y - slotSize / 2}px;width:${slotSize}px;height:${slotSize}px`;
      board.append(el);
      slots.push({ el, key: idx, x, y });
    }

    for (let i = 0; i < n; i++) {
      const idx = pieceOrder[i];
      // En modo color, la forma de la pieza es lo de menos: se reparte al azar.
      const shape = mode === 'shape' ? kinds[idx] : L.kinds[(idx + roundNo) % L.kinds.length];
      const fill = hexOf(colors[idx]);
      const el = h('div', { class: 'fm-piece', html: shapeSvg(shape, { fill, size: pieceSize, strokeWidth: 5 }), style: { width: pieceSize + 'px', height: pieceSize + 'px' } });
      const x = colX(i, n);
      const y = rowY(1);
      const p = { el, key: idx, x, y, hx: x, hy: y, done: false, attempts: 0, shown: performance.now() };
      place(p, x, y);
      board.append(el);
      pieces.push(p);
      el.animate([{ transform: `translate(${x - pieceSize / 2}px, ${hh}px) scale(0.6)` }, { transform: `translate(${x - pieceSize / 2}px, ${y - pieceSize / 2}px) scale(1)` }], { duration: 420 + i * 90, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    }

    function place(p, x, y) {
      p.el.style.transform = `translate(${x - pieceSize / 2}px, ${y - pieceSize / 2}px)`;
    }

    // ----- Arrastrar -----
    const drag = new Map(); // pointerId -> pieza
    for (const p of pieces) {
      p.el.addEventListener('pointerdown', (e) => {
        if (p.done || p.dragging || busy === 'locked') return;
        e.preventDefault();
        p.el.setPointerCapture(e.pointerId);
        const r = board.getBoundingClientRect();
        p.dragging = true;
        p.dx = e.clientX - r.left - p.x;
        p.dy = e.clientY - r.top - p.y;
        drag.set(e.pointerId, p);
        p.el.classList.add('lift');
        audio.tap();
        audio.music.poke();
      });
      p.el.addEventListener('pointermove', (e) => {
        if (drag.get(e.pointerId) !== p) return;
        const r = board.getBoundingClientRect();
        p.x = clamp(e.clientX - r.left - p.dx, 0, w);
        p.y = clamp(e.clientY - r.top - p.dy, 0, hh);
        place(p, p.x, p.y);
      });
      const drop = (e) => {
        if (drag.get(e.pointerId) !== p) return;
        drag.delete(e.pointerId);
        p.dragging = false;
        p.el.classList.remove('lift');
        release(p);
      };
      p.el.addEventListener('pointerup', drop);
      p.el.addEventListener('pointercancel', drop);
    }

    function release(p) {
      // ¿Soltó sobre alguna silueta o canasta (lo bastante cerca)?
      let best = null;
      let bd = Infinity;
      for (const s of slots) {
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      const reach = slotSize * (0.5 + 0.5 * LEVELS[clamp(session.level, 1, 5)].snap);
      if (!best || bd > reach) return back(p, false);
      p.attempts++;
      if (best.key === p.key && !best.filled) return settle(p, best);
      return back(p, true);
    }

    function back(p, wrong) {
      if (wrong) {
        audio.oops();
        if (p.attempts >= 2) hint(p);
      }
      p.el.classList.add('glide');
      place(p, p.hx, p.hy);
      p.x = p.hx;
      p.y = p.hy;
      setTimeout(() => p.el.classList.remove('glide'), 380);
      if (wrong) p.el.animate([{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '9deg' }, { rotate: '0deg' }], { duration: 360 });
    }

    function hint(p) {
      const s = slots.find((q) => q.key === p.key);
      s?.el.classList.add('hint');
      setTimeout(() => s?.el.classList.remove('hint'), 2200);
    }

    function settle(p, s) {
      p.done = true;
      s.filled = true;
      p.el.classList.add('glide', 'placed');
      p.x = s.x;
      p.y = s.y;
      place(p, s.x, s.y);
      s.el.classList.add('filled');
      audio.good();
      audio.note(pieces.indexOf(p) * 2 + 1);
      audio.music.poke();
      const task = mode === 'shape' ? 'match_shape' : 'match_color';
      session.result({ task, skills: [mode === 'shape' ? 'shapes' : 'colors', 'fine_motor'], ok: true, attempts: p.attempts, reactionMs: Math.round(performance.now() - p.shown) });
      session.report({ ok: true, attempts: p.attempts });
      if (pieces.every((q) => q.done)) roundDone();
    }

    async function roundDone() {
      busy = 'locked';
      if (!(await later(500))) return;
      audio.success();
      session.celebrate({ big: false });
      if (roundNo % 2 === 0) session.reward(1);
      if (!(await later(2600))) return;
      newRound();
    }
    busy = false;
  }

  newRound();

  return {
    destroy() {
      destroyed = true;
      board.remove();
    },
  };
}
