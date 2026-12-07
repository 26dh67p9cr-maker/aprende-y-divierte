import { h, svgEl } from '../../core/ui.js';
import { shapeSvg } from '../../core/shapes.js';
import { storage } from '../../core/storage.js';
import { shuffle } from '../../core/util.js';

const SCENES = [
  { name: 'Un cohete', parts: [
    ['triangulo', 50, 16, 24, 180, '#ff986d'], ['rectangulo', 50, 39, 25, 180, '#72baf1'],
    ['circulo', 50, 39, 12, 0, '#ffd15c'], ['triangulo', 38, 62, 16, 0, '#ff6b70'], ['triangulo', 62, 62, 16, 0, '#ff6b70'],
  ] },
  { name: 'Un castillo', parts: [
    ['rectangulo', 50, 46, 34, 0, '#f1c66b'], ['triangulo', 50, 20, 24, 0, '#ff7e78'],
    ['cuadrado', 25, 37, 18, 0, '#82c7f2'], ['triangulo', 25, 18, 17, 0, '#ae87f7'],
    ['cuadrado', 75, 37, 18, 0, '#82c7f2'], ['triangulo', 75, 18, 17, 0, '#ae87f7'],
  ] },
  { name: 'Una mariposa', parts: [
    ['ovalo', 50, 43, 30, 0, '#7fc99f'], ['ovalo', 28, 31, 30, 90, '#ff8eb2'],
    ['ovalo', 72, 31, 30, 270, '#85c8f4'], ['ovalo', 32, 61, 25, 270, '#f8ca62'],
    ['ovalo', 68, 61, 25, 90, '#b596f5'], ['triangulo', 50, 19, 13, 0, '#ff7e78'],
  ] },
  { name: 'Una flor', parts: [
    ['circulo', 50, 25, 18, 0, '#ffd15c'], ['circulo', 35, 25, 17, 0, '#ff8eb2'],
    ['circulo', 65, 25, 17, 0, '#ff8eb2'], ['circulo', 50, 12, 17, 0, '#ff8eb2'],
    ['circulo', 50, 39, 17, 0, '#ff8eb2'], ['rectangulo', 50, 67, 12, 0, '#69c894'],
  ] },
];
const COLORS = ['#ff986d', '#72baf1', '#ffd15c', '#7fc99f', '#b596f5', '#ff8eb2'];

export async function start(root, session) {
  const { audio } = session;
  let sceneIndex = 0, active = 0, busy = false, destroyed = false;
  let pieces = [];
  const title = h('h1', { class: 'geo-title' });
  const hint = h('p', { class: 'geo-hint', 'aria-live': 'polite' });
  const board = h('div', { class: 'geo-board' });
  const rotate = h('button', { class: 'btn geo-action', type: 'button', onClick: rotateActive }, '↻', h('span', {}, 'Girar'));
  const guideBtn = h('button', { class: 'btn geo-action geo-guide-btn', type: 'button', onClick: sendGuide, hidden: true }, '🎨', h('span', {}, 'Llevar al lienzo'));
  const nextBtn = h('button', { class: 'btn geo-action geo-next-btn', type: 'button', hidden: true, onClick: () => { sceneIndex++; startScene(); } }, '➜', h('span', {}, 'Otra figura'));
  const controls = h('div', { class: 'geo-controls' }, rotate, guideBtn, nextBtn);
  const page = h('div', { class: 'geo-game' }, h('header', { class: 'geo-head' }, title, hint), board, controls);
  root.append(page);

  function startScene() {
    if (destroyed) return;
    const scene = SCENES[sceneIndex % SCENES.length];
    title.textContent = scene.name; hint.textContent = 'Arrastra cada pieza hasta su sombra. Algunas necesitan girar.';
    guideBtn.hidden = true; guideBtn.disabled = false; guideBtn.replaceChildren('🎨', h('span', {}, 'Llevar al lienzo')); nextBtn.hidden = true; board.replaceChildren(); busy = false;
    const targets = [];
    pieces = shuffle(scene.parts.map(([shape, x, y, size, rotation, color], index) => ({ shape, x, y, size, rotation, color, index, px: 12 + index * (76 / scene.parts.length), py: 82, angle: 0, done: false })));
    scene.parts.forEach(([shape, x, y, size, rotation, color], index) => {
      const slot = h('div', { class: 'geo-target', 'data-target-index': String(index), style: { left: `${x}%`, top: `${y}%`, width: `${size}%`, height: `${size}%`, transform: `translate(-50%,-50%) rotate(${rotation}deg)` }, html: shapeSvg(shape, { fill: color, stroke: color, strokeWidth: 3, dash: true, opacity: 0.25 }) });
      board.append(slot); targets.push({ x, y, index, el: slot });
    });
    pieces.forEach((piece, index) => {
      piece.index = scene.parts.findIndex((p) => p[0] === piece.shape && p[1] === piece.x && p[2] === piece.y);
      const el = h('div', { class: 'geo-piece', 'data-target-index': String(piece.index), role: 'button', tabindex: '0', 'aria-label': `${piece.shape}, pieza ${index + 1}`, style: { left: `${piece.px}%`, top: `${piece.py}%`, width: `${piece.size}%`, '--piece-color': piece.color }, html: shapeSvg(piece.shape, { fill: piece.color, stroke: '#fff', strokeWidth: 5 }) });
      piece.el = el; el.addEventListener('click', () => { active = pieces.indexOf(piece); markActive(); audio.tap(); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); active = pieces.indexOf(piece); rotateActive(); } });
      board.append(el);
      el.addEventListener('pointerdown', (e) => {
        if (piece.done || busy) return;
        e.preventDefault(); el.setPointerCapture(e.pointerId); active = pieces.indexOf(piece); markActive();
        const r = board.getBoundingClientRect(); piece.dx = e.clientX - r.left - (piece.px / 100) * r.width; piece.dy = e.clientY - r.top - (piece.py / 100) * r.height;
        piece.dragging = true; el.classList.add('lift'); audio.tap();
      });
      el.addEventListener('pointermove', (e) => {
        if (!piece.dragging) return;
        const r = board.getBoundingClientRect(); piece.px = Math.max(4, Math.min(96, ((e.clientX - r.left - piece.dx) / r.width) * 100));
        piece.py = Math.max(8, Math.min(94, ((e.clientY - r.top - piece.dy) / r.height) * 100));
        el.style.left = `${piece.px}%`; el.style.top = `${piece.py}%`;
      });
      const drop = () => {
        if (!piece.dragging) return; piece.dragging = false; el.classList.remove('lift');
        const target = targets[piece.index];
        const angleDelta = ((piece.angle - piece.rotation + 540) % 360) - 180;
        if (Math.hypot(piece.px - target.x, piece.py - target.y) < 13 && Math.abs(angleDelta) < 50) {
          piece.done = true; piece.px = target.x; piece.py = target.y; el.style.left = `${piece.px}%`; el.style.top = `${piece.py}%`; el.style.transform = `translate(-50%,-50%) rotate(${piece.rotation}deg)`; el.classList.add('placed'); target.el.classList.add('geo-filled');
          audio.good(); audio.note(Math.min(9, pieces.indexOf(piece) + 2)); session.result({ task: 'compose_shape', skills: ['shapes', 'fine_motor', 'creativity'], ok: true, attempts: 1 }); session.report({ ok: true });
          if (pieces.every((p) => p.done)) finishScene();
        } else { el.animate([{ transform: 'translate(-50%,-50%) scale(1.08)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 240 }); audio.tap(); }
      };
      el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
    });
    markActive();
  }

  function markActive() { pieces.forEach((p, i) => p.el?.classList.toggle('selected', i === active && !p.done)); }
  function rotateActive() {
    const piece = pieces[active]; if (!piece || piece.done) return audio.tap();
    piece.angle = (piece.angle + 90) % 360; piece.el.style.transform = `translate(-50%,-50%) rotate(${piece.angle}deg)`; audio.pop(0.3); audio.haptic('tap');
  }
  function finishScene() {
    hint.textContent = '¡Lo construiste! Mira cómo las formas se convierten en una idea.';
    guideBtn.hidden = false; audio.success(); session.celebrate({ big: true }); session.reward(1);
    session.track('composition_done', { scene: SCENES[sceneIndex % SCENES.length].name });
  }
  async function sendGuide() {
    const scene = SCENES[sceneIndex % SCENES.length];
    const guide = { name: scene.name, parts: pieces.map(({ shape, x, y, size, rotation, color }) => ({ shape, x: x * 4, y: y * 4, size: size * 4, rotation, color })) };
    await storage.patch('creative', { guide });
    hint.textContent = '¡La guía ya está lista! Abre Colorear desde el menú para crear encima.';
    guideBtn.replaceChildren('✓', h('span', {}, 'Guía lista')); guideBtn.disabled = true; nextBtn.hidden = false; audio.good();
  }

  startScene();
  return { destroy() { destroyed = true; page.remove(); } };
}
