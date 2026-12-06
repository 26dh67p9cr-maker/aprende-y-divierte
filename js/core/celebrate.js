// Celebraciones: confeti, mascota que festeja y el nombre de la niña. Siempre positivas.
import { h, reducedMotion } from './ui.js';
import { sleep } from './util.js';
import { audio } from './audio.js';
import { createMascot, mascotMood, nameLetters } from './mascot.js';
import { PENCILS } from './palette.js';

export function confetti(host, { count = 110, ms = 2600 } = {}) {
  if (reducedMotion()) return Promise.resolve();
  const canvas = h('canvas', { class: 'confetti' });
  host.append(canvas);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = (canvas.width = host.clientWidth * dpr);
  const H = (canvas.height = host.clientHeight * dpr);
  const ctx = canvas.getContext('2d');
  const parts = Array.from({ length: count }, () => ({
    x: Math.random() * W,
    y: -Math.random() * H * 0.4,
    vx: (Math.random() - 0.5) * 5 * dpr,
    vy: (Math.random() * 4 + 3) * dpr,
    s: (Math.random() * 12 + 8) * dpr,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    c: PENCILS[Math.floor(Math.random() * PENCILS.length)].hex,
    round: Math.random() < 0.4,
  }));
  return new Promise((resolve) => {
    const t0 = performance.now();
    (function frame(t) {
      const k = (t - t0) / ms;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = k > 0.75 ? Math.max(0, 1 - (k - 0.75) * 4) : 1;
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06 * dpr;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.s / 2, 0, 7);
          ctx.fill();
        } else ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6);
        ctx.restore();
      }
      if (k < 1) requestAnimationFrame(frame);
      else {
        canvas.remove();
        resolve();
      }
    })(t0);
  });
}

/**
 * Celebración sobre la pantalla. `big` incluye a la mascota y el nombre; la pequeña es
 * sólo confeti y una melodía corta.
 */
export function celebrate(host, { big = false, profile, accent } = {}) {
  audio.celebrate();
  const layer = h('div', { class: 'celebrate' });
  host.append(layer);
  // Con «reducir movimiento» no hay confeti, pero la tarjeta y el nombre se quedan un rato a la vista.
  const done = reducedMotion() ? sleep(big ? 2200 : 1200) : confetti(layer, { count: big ? 140 : 70, ms: big ? 3200 : 2000 });
  if (big) {
    const m = createMascot({ accent, size: 190 });
    layer.append(h('div', { class: 'celebrate-card' }, m, nameLetters(profile?.name, { accent, cls: 'big' })));
    mascotMood(m, 'cheer', 3000);
  }
  return done.then(() => layer.remove());
}
