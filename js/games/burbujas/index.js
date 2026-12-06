// Burbujas: suben flotando y suenan al reventarlas. Se revientan con el dedo (varios a la vez).
// Nunca se pierde: las que se escapan simplemente se desvanecen arriba.
import { h, sizeOf } from '../../core/ui.js';
import { PENCILS } from '../../core/palette.js';
import { clamp, rand, pick } from '../../core/util.js';

// nivel -> tamaño de burbuja (px), velocidad (alturas de pantalla por segundo), cada cuánto sale una, máximo a la vez
const LEVELS = {
  1: { d: [150, 190], v: 0.1, every: 1.7, max: 4 },
  2: { d: [130, 170], v: 0.13, every: 1.4, max: 5 },
  3: { d: [112, 150], v: 0.17, every: 1.15, max: 6 },
  4: { d: [98, 132], v: 0.21, every: 0.95, max: 7 },
  5: { d: [88, 118], v: 0.26, every: 0.8, max: 8 },
};

export async function start(root, session) {
  const { audio } = session;
  const field = h('div', { class: 'bb-field' });
  root.append(field);
  let { w, h: hh } = sizeOf(root);
  const ro = new ResizeObserver(() => ({ w, h: hh } = sizeOf(root)));
  ro.observe(root);

  const bubbles = new Set();
  let raf = 0;
  let last = performance.now();
  let spawnIn = 0.3;
  let popped = 0;
  let destroyed = false;

  function spawn() {
    const L = LEVELS[clamp(session.level, 1, 5)];
    const d = Math.round(rand(L.d[0], L.d[1]));
    const ci = Math.floor(Math.random() * PENCILS.length);
    const el = h('button', { class: 'bubble', type: 'button', 'aria-label': 'burbuja', style: { width: d + 'px', height: d + 'px', '--c': PENCILS[ci].hex } });
    const b = {
      el,
      d,
      ci,
      x: rand(8, Math.max(9, w - d - 8)),
      y: hh + d * 0.2,
      vy: hh * L.v * rand(0.85, 1.2),
      ph: rand(0, 6.28),
      sway: rand(10, 28),
      born: performance.now(),
      alive: true,
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      popIt(b, e.clientX, e.clientY);
    });
    field.append(el);
    bubbles.add(b);
    place(b, 0);
  }

  function place(b, t) {
    const x = b.x + Math.sin(t * 1.4 + b.ph) * b.sway;
    b.el.style.transform = `translate(${x.toFixed(1)}px, ${b.y.toFixed(1)}px)`;
  }

  function popIt(b, cx, cy) {
    if (!b.alive) return;
    b.alive = false;
    bubbles.delete(b);
    popped++;
    const react = performance.now() - b.born;
    audio.pop(clamp((b.d - 80) / 120, 0, 1));
    audio.note(b.ci, { gain: 0.16, dur: 0.5, when: 0.04 });
    audio.music.poke();
    session.result({ task: 'pop', skills: ['fine_motor', 'attention'], ok: true, attempts: 1, reactionMs: Math.round(react) });
    session.report({ ok: true });
    burst(b, cx, cy);
    b.el.remove();
    if (popped % 12 === 0) session.reward(1);
  }

  function burst(b, cx, cy) {
    const r = field.getBoundingClientRect();
    const x = cx - r.left;
    const y = cy - r.top;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rand(-0.2, 0.2);
      const dist = b.d * rand(0.45, 0.8);
      const p = h('i', { class: 'drop', style: { left: x + 'px', top: y + 'px', '--c': PENCILS[b.ci].hex } });
      field.append(p);
      p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist}px)) scale(0.2)`, opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => p.remove();
    }
    const ring = h('i', { class: 'ring', style: { left: x + 'px', top: y + 'px', width: b.d + 'px', height: b.d + 'px', '--c': PENCILS[b.ci].hex } });
    field.append(ring);
    ring.animate([{ transform: 'translate(-50%,-50%) scale(0.6)', opacity: 0.9 }, { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = () => ring.remove();
  }

  function frame(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const L = LEVELS[clamp(session.level, 1, 5)];
    spawnIn -= dt;
    if (spawnIn <= 0 && bubbles.size < L.max) {
      spawn();
      spawnIn = L.every * rand(0.8, 1.25);
    }
    for (const b of bubbles) {
      b.y -= b.vy * dt;
      place(b, (now - b.born) / 1000);
      // Las que llegan arriba se desvanecen sin drama.
      if (b.y < -b.d) {
        bubbles.delete(b);
        b.alive = false;
        b.el.remove();
        session.report({ ok: true, score: 0.5 }); // se escapó: no cuenta como error, sólo no sube el nivel
      } else if (b.y < hh * 0.12) b.el.style.opacity = String(clamp(b.y / (hh * 0.12) + 0.2, 0, 1));
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  // Un toque en el fondo también suena, pero suave: así nunca es "fallar".
  field.addEventListener('pointerdown', (e) => {
    if (e.target !== field) return;
    audio.tap();
    audio.music.poke();
    const r = field.getBoundingClientRect();
    const p = h('i', { class: 'ring', style: { left: e.clientX - r.left + 'px', top: e.clientY - r.top + 'px', width: '70px', height: '70px', '--c': pick(PENCILS).hex } });
    field.append(p);
    p.animate([{ transform: 'translate(-50%,-50%) scale(0.5)', opacity: 0.8 }, { transform: 'translate(-50%,-50%) scale(1.4)', opacity: 0 }], { duration: 400 }).onfinish = () => p.remove();
  });

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      field.remove();
    },
  };
}
