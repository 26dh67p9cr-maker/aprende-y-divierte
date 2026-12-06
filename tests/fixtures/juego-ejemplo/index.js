// Juego de ejemplo (plantilla): una estrella que cambia de lugar al tocarla.
// Contrato: exportar start(container, session) y devolver { destroy() }.
import { h } from '../../core/ui.js';
import { shapeSvg } from '../../core/shapes.js';

export async function start(root, session) {
  const { audio } = session;
  let taps = 0;
  const star = h('button', { class: 'ej-star', type: 'button', 'aria-label': 'estrella', html: shapeSvg('estrella', { fill: '#ffd91a', size: 150, strokeWidth: 5 }), style: { position: 'absolute', width: '150px', height: '150px', padding: 0 } });
  const move = () => {
    const w = root.clientWidth - 150;
    const hh = root.clientHeight - 150;
    star.style.left = Math.round(Math.random() * Math.max(0, w)) + 'px';
    star.style.top = Math.round(Math.random() * Math.max(0, hh)) + 'px';
  };
  star.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    taps++;
    audio.note(taps % 10);
    audio.music.poke();
    session.result({ task: 'tap_star', skills: ['fine_motor'], ok: true, attempts: 1 });
    session.report({ ok: true });
    if (taps % 5 === 0) session.reward(1);
    move();
  });
  root.append(star);
  move();
  return { destroy: () => star.remove() };
}
