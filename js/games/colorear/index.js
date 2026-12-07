// Colorear: nueve siluetas para pintar. Dos modos:
//   Rellenar  toca una parte del dibujo y se llena del color elegido (suena su nota).
//   Libre     se pinta con el dedo encima del dibujo.
// Cada lápiz tiene su nota; mientras se pinta suena una cajita de música suave.
import { h, svgEl, sizeOf } from '../../core/ui.js';
import { icon } from '../../core/icons.js';
import { PENCILS, INK } from '../../core/palette.js';
import { clamp } from '../../core/util.js';
import { storage } from '../../core/storage.js';
import { PICTURES, pictureById } from './pictures.js';

const BOARD = 400; // las coordenadas de los dibujos y de los trazos van en 0..400
const BRUSH = 22; // grosor base, en unidades del dibujo
const MATERIALS = [
  { id: 'plumon', name: 'Plumón', icon: '🖍️', width: 31, alpha: 0.9, sound: 'marker' },
  { id: 'crayola', name: 'Crayola', icon: '🖍', width: 35, alpha: 0.78, dash: [2, 1.4], sound: 'crayon' },
  { id: 'lapiz', name: 'Lápiz', icon: '✏️', width: 13, alpha: 0.72, dash: [1, 0.8], sound: 'pencil' },
  { id: 'pluma', name: 'Pluma', icon: '🖊️', width: 8, alpha: 0.92, sound: 'pen' },
  { id: 'acuarela', name: 'Acuarela', icon: '💧', width: 39, alpha: 0.27, sound: 'watercolor' },
  { id: 'brillo', name: 'Brillo', icon: '✨', width: 19, alpha: 0.88, dash: [1, 2.2], sound: 'glitter' },
];
const MAX_SAVED = 60;
const MAX_STROKES = 400;
const EXTRA_COLORS = [
  ['coral', '#ff6b6b'], ['mandarina', '#ff922b'], ['mango', '#ffd43b'], ['lima', '#a9e34b'],
  ['menta', '#38d9a9'], ['turquesa', '#22b8cf'], ['cielo', '#4dabf7'], ['azul tinta', '#4263eb'],
  ['lavanda', '#9775fa'], ['uva', '#da77f2'], ['rosa', '#f06595'], ['cereza', '#c2255c'],
  ['café', '#8d5524'], ['arena', '#d6b98c'], ['gris', '#868e96'], ['noche', '#343a40'],
];
const COLORS = [...PENCILS, ...EXTRA_COLORS.map(([id, hex]) => ({ id, hex }))];
const STAMPS = [
  ['🌳', 'Árbol'], ['🌲', 'Pino'], ['🌻', 'Girasol'], ['🌼', 'Flor'], ['☀️', 'Sol'],
  ['☁️', 'Nube'], ['🌈', 'Arcoíris'], ['🦋', 'Mariposa'], ['🐞', 'Mariquita'], ['⭐', 'Estrella'],
  ['🍄', 'Hongo'], ['🏠', 'Casita'],
];

// Según el nivel se permiten dibujos con más partes y se perdona más al tocar fuera.
const MAX_REGIONS = { 1: 10, 2: 11, 3: 12, 4: 13, 5: 99 };
const SNAP_PX = { 1: 46, 2: 32, 3: 18, 4: 8, 5: 0 };

// ---------- Dibujo en marcado SVG (sirve para la pantalla y para la miniatura) ----------
export function pictureMarkup(pic, fills = {}, { size = BOARD, bg = '#ffffff' } = {}) {
  if (pic.image) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOARD} ${BOARD}" width="${size}" height="${size}"><image href="${pic.image}" width="${BOARD}" height="${BOARD}" preserveAspectRatio="xMidYMid meet"/></svg>`;
  const regions = pic.fills
    .map((f) => {
      if (f.fixed) return `<path d="${f.d}" fill="${f.fixed}" class="fx"/>`;
      return `<path d="${f.d}" fill="${fills[f.id] || '#ffffff'}" data-r="${f.id}" class="rg"/>`;
    })
    .join('');
  const lines = pic.lines.map((d) => `<path d="${d}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOARD} ${BOARD}" width="${size}" height="${size}">` +
    `<rect width="${BOARD}" height="${BOARD}" fill="${bg}"/>` +
    `<g transform="translate(12 12) scale(0.94)">` +
    `<g stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${regions}</g>` +
    `<g fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" class="ln">${lines}</g>` +
    `</g>` +
    `</svg>`
  );
}

function drawStroke(ctx, s, k) {
  const pts = s.pts;
  const material = MATERIALS.find((m) => m.id === s.material) || MATERIALS[0];
  const width = Number.isFinite(s.size) ? s.size : material.width;
  ctx.save();
  ctx.globalAlpha = material.alpha;
  if (s.color === 'rainbow' && pts.length > 1) {
    const last = pts[pts.length - 1];
    const g = ctx.createLinearGradient(pts[0][0] * k, pts[0][1] * k, last[0] * k, last[1] * k);
    ['#ff4d6d', '#ff922b', '#ffd43b', '#51cf66', '#22b8cf', '#4dabf7', '#9775fa', '#f06595'].forEach((c, i) => g.addColorStop(i / 7, c));
    ctx.strokeStyle = g;
    ctx.fillStyle = '#f06595';
  } else {
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
  }
  ctx.lineWidth = width * k;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(material.dash ? material.dash.map((n) => n * k) : []);
  if (material.id === 'acuarela') ctx.shadowBlur = 2.5 * k;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0] * k, pts[0][1] * k, (width * k) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * k, pts[0][1] * k);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * k, pts[i][1] * k);
  ctx.stroke();
  if (material.id === 'brillo') {
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < pts.length; i += 3) {
      ctx.beginPath();
      ctx.arc(pts[i][0] * k, pts[i][1] * k, Math.max(1.5, 2.4 * k), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawStamps(ctx, stamps, k) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const stamp of stamps) {
    ctx.font = `${stamp.size * k}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.fillText(stamp.glyph, stamp.x * k, stamp.y * k);
  }
  ctx.restore();
}

/** Miniatura PNG (data URL) de un dibujo, pintado desde los datos y no desde la pantalla. */
async function makeThumb(pic, fills, strokes, stamps = [], px = 300) {
  const url = URL.createObjectURL(new Blob([pictureMarkup(pic, fills, { size: px })], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, px, px);
    ctx.globalCompositeOperation = 'multiply';
    for (const s of strokes) drawStroke(ctx, s, px / BOARD);
    drawStamps(ctx, stamps, px / BOARD);
    return c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function start(root, session) {
  const { audio, t } = session;
  const lvl = () => session.level;

  // ---------- Estado ----------
  let pic = pictureById(session.profile.animal && PICTURES.some((p) => p.id === session.profile.animal) ? session.profile.animal : 'gato');
  let mode = pic.image ? 'free' : 'fill';
  let materialIndex = 0;
  let color = 0; // índice del lápiz
  let materialSizes = Object.fromEntries(MATERIALS.map((m) => [m.id, m.width]));
  let activeStamp = null;
  let fills = {}; // regionId -> color hex
  let strokes = [];
  let stamps = [];
  let undo = []; // { k:'fill', id, prev } | { k:'stroke' }
  let picId = null; // id del dibujo guardado que se está editando
  let hits = 0;
  let misses = 0;
  let startedAt = performance.now();
  let usedColors = new Set();
  let announced = new Set();
  let finished = false;
  let rewarded = false;
  let dirty = false;
  const seen = new Set();
  let destroyed = false;
  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!destroyed) fn();
    }, ms);
    timers.add(id);
  };

  // ---------- Elementos ----------
  const board = h('div', { class: 'co-board' });
  const canvas = h('canvas', { class: 'co-ink' });
  const picBox = h('div', { class: 'co-pic' }, board);
  const pencilBtns = PENCILS.map((p, i) =>
    h('button', { class: 'co-pencil', type: 'button', style: { '--c': p.hex }, 'aria-label': p.id, onClick: () => pick(i) }, h('i', { class: 'tip' }), h('i', { class: 'tick', html: icon('check', 30) })),
  );
  const pal = h('div', { class: 'co-pal' }, pencilBtns);

  const mkBtn = (name, label, fn, cls = '') => h('button', { class: 'btn co-tool ' + cls, type: 'button', 'aria-label': label, onClick: fn }, svgEl(icon(name, 40)));
  const bFill = mkBtn('bucket', t('Rellenar'), () => { activeStamp = null; setMode('fill'); }, 'mode');
  const bFree = mkBtn('brush', t('Libre'), () => { activeStamp = null; setMode('free'); }, 'mode');
  const bUndo = mkBtn('undo', t('Deshacer'), () => doUndo());
  const bClear = mkBtn('trash', t('Borrar todo'), () => askClear(), 'danger');
  const bNext = mkBtn('next', t('Otro dibujo'), () => nextPicture(), 'good');
  const bDesigns = mkBtn('book', t('Elegir dibujo'), () => openDesignPicker());
  const bSave = mkBtn('save', t('Guardar'), () => save(true));
  const bGal = mkBtn('gallery', t('Mis dibujos'), () => openGallery());
  const colorPreview = h('i', { class: 'co-color-preview' });
  const bColors = h('button', { class: 'btn co-tool co-extra-tool', type: 'button', 'aria-label': t('Más colores'), onClick: () => openStudioPanel('colors') }, '🎨', colorPreview, h('small', {}, t('Colores')));
  const bSize = h('button', { class: 'btn co-tool co-extra-tool', type: 'button', 'aria-label': t('Tamaño de herramienta'), onClick: () => openStudioPanel('size') }, '↕', h('small', {}, t('Tamaño')));
  const bStamps = h('button', { class: 'btn co-tool co-extra-tool', type: 'button', 'aria-label': t('Sellos decorativos'), onClick: () => openStudioPanel('stamps') }, '🌳', h('small', {}, t('Sellos')));
  const materialIcon = h('strong', { class: 'co-material-icon' }, MATERIALS[0].icon);
  const materialName = h('small', { class: 'co-material-name' }, t(MATERIALS[0].name));
  const bMaterial = h('button', { class: 'btn co-tool co-material', type: 'button', 'aria-label': t('Material: {name}', { name: MATERIALS[0].name }), onClick: cycleMaterial }, materialIcon, materialName);
  const tools = h('div', { class: 'co-tools' }, bFill, bFree, bMaterial, bColors, bSize, bStamps, bDesigns, bUndo, bClear, bSave, bGal, bNext);

  const wrap = h('div', { class: 'co' }, tools, picBox, pal);
  root.append(wrap);

  // ---------- Tablero ----------
  let side = 300;
  let k = 1; // píxeles del lienzo por unidad del dibujo
  let svg = null;

  function fit() {
    const { w, h: hh } = sizeOf(picBox);
    side = Math.floor(clamp(Math.min(w, hh) - 6, 120, 900));
    board.style.width = board.style.height = side + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(side * dpr);
    canvas.style.width = canvas.style.height = side + 'px';
    k = canvas.width / BOARD;
    redrawInk();
  }
  function redrawInk() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of strokes) drawStroke(ctx, s, k);
    drawStamps(ctx, stamps, k);
  }
  const ro = new ResizeObserver(() => fit());
  ro.observe(picBox);

  function buildBoard() {
    board.replaceChildren();
    if (pic.image) {
      svg = h('img', { class: 'co-svg co-template', src: pic.image, alt: t(pic.name), draggable: 'false' });
      bFill.disabled = true;
    } else {
      svg = svgEl(pictureMarkup(pic, fills, { size: BOARD }));
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.setAttribute('class', 'co-svg');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', t('Dibujo para colorear'));
      bFill.disabled = false;
    }
    board.append(svg, canvas);
    board.classList.toggle('free', mode === 'free');
    fit();
  }

  function paintAll() {
    if (!svg) return;
    for (const p of svg.querySelectorAll('[data-r]')) p.setAttribute('fill', fills[p.dataset.r] || '#ffffff');
  }

  // ---------- Lápices y modos ----------
  function pick(i, quiet = false) {
    activeStamp = null;
    color = i;
    refreshColorPreview();
    pencilBtns.forEach((b, j) => b.classList.toggle('on', j === i));
    if (!quiet) {
      audio.note(i % PENCILS.length);
      audio.music.poke();
    }
    const id = COLORS[i].id;
    if (!announced.has(id) && !quiet) {
      announced.add(id);
      session.track('color_used', { color: id });
    }
  }

  function refreshColorPreview() {
    colorPreview.classList.toggle('rainbow', color === COLORS.length);
    colorPreview.style.background = color === COLORS.length ? '' : (COLORS[color] || COLORS[0]).hex;
  }

  function openStudioPanel(kind) {
    wrap.querySelector('.co-studio-panel')?.remove();
    activeStamp = kind === 'stamps' ? activeStamp : null;
    const title = kind === 'colors' ? 'Elige un color' : kind === 'size' ? `Tamaño · ${MATERIALS[materialIndex].name}` : 'Pon un sello en tu dibujo';
    const panel = h('div', { class: 'co-gallery co-studio-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    const close = h('button', { class: 'btn round', type: 'button', 'aria-label': t('Cerrar'), onClick: () => panel.remove() }, svgEl(icon('back', 44)));
    panel.append(h('div', { class: 'co-gal-bar' }, h('h2', { class: 'co-picker-title' }, title), close));
    if (kind === 'colors') {
      const grid = h('div', { class: 'co-studio-colors' });
      COLORS.forEach((c, i) => grid.append(h('button', {
        class: 'co-studio-swatch', type: 'button', style: { '--swatch': c.hex },
        'aria-label': c.id, 'aria-pressed': String(color === i), onClick: () => { pick(i); panel.remove(); },
      }, h('span', {}, c.id))));
      grid.append(h('button', { class: 'co-studio-swatch co-rainbow', type: 'button', 'aria-label': t('Arcoíris'), onClick: () => { color = COLORS.length; refreshColorPreview(); pencilBtns.forEach((b) => b.classList.remove('on')); activeStamp = null; panel.remove(); } }, h('span', {}, t('Arcoíris'))));
      panel.append(grid);
    } else if (kind === 'size') {
      const material = MATERIALS[materialIndex];
      const size = materialSizes[material.id] || material.width;
      const choices = [0.55, 0.8, 1, 1.3, 1.65].map((factor, i) => ({ label: ['Fino', 'Delgado', 'Medio', 'Grueso', 'Gigante'][i], size: Math.round(material.width * factor) }));
      const grid = h('div', { class: 'co-size-grid' });
      choices.forEach((choice) => grid.append(h('button', { class: 'btn co-size-choice', type: 'button', 'aria-pressed': String(size === choice.size), onClick: () => { materialSizes[material.id] = choice.size; dirty = true; panel.remove(); audio.tool(material.sound); } }, h('i', { style: { width: `${clamp(choice.size, 8, 58)}px`, height: `${clamp(choice.size, 8, 58)}px` } }), h('span', {}, choice.label))));
      panel.append(grid, h('p', { class: 'co-panel-hint' }, t('El tamaño se conserva para cada herramienta.')));
    } else {
      const grid = h('div', { class: 'co-stamp-grid' });
      STAMPS.forEach(([glyph, label]) => grid.append(h('button', { class: 'btn co-stamp-choice', type: 'button', 'aria-label': label, onClick: () => { activeStamp = { glyph, label }; setMode('free', true); panel.remove(); audio.pop(0.35); } }, h('span', {}, glyph), h('small', {}, label))));
      panel.append(grid, h('p', { class: 'co-panel-hint' }, t('Después toca el dibujo para colocar el sello.')));
    }
    wrap.append(panel);
    close.focus();
  }

  function cycleMaterial() {
    activeStamp = null;
    materialIndex = (materialIndex + 1) % MATERIALS.length;
    const material = MATERIALS[materialIndex];
    setMode('free', true);
    materialIcon.textContent = material.icon;
    materialName.textContent = t(material.name);
    bMaterial.setAttribute('aria-label', t('Material: {name}', { name: material.name }));
    audio.tool(material.sound);
    audio.haptic(material.id);
  }

  function setMode(m, quiet = false) {
    if (pic.image && m === 'fill') return;
    mode = m;
    bFill.classList.toggle('on', m === 'fill');
    bFree.classList.toggle('on', m === 'free');
    board.classList.toggle('free', m === 'free');
    if (!quiet) audio.tap();
  }

  // ---------- Rellenar ----------
  function regionAt(x, y) {
    const els = document.elementsFromPoint(x, y);
    return els.find((e) => e.dataset?.r) || null;
  }
  function nearestRegion(x, y) {
    const r = SNAP_PX[clamp(lvl(), 1, 5)] || 0;
    if (!r) return null;
    for (const f of [0.5, 1]) {
      for (let a = 0; a < 8; a++) {
        const el = regionAt(x + Math.cos((a * Math.PI) / 4) * r * f, y + Math.sin((a * Math.PI) / 4) * r * f);
        if (el && board.contains(el)) return el;
      }
    }
    return null;
  }

  function ripple(x, y, hex) {
    const b = board.getBoundingClientRect();
    const d = h('i', { class: 'co-ripple', style: { left: x - b.left + 'px', top: y - b.top + 'px', '--c': hex } });
    board.append(d);
    later(() => d.remove(), 650);
  }

  function onBoardDown(e) {
    if (mode !== 'fill' || e.button > 0) return;
    const activeColor = COLORS[color] || COLORS[0];
    const hex = color === COLORS.length ? '#ff4d6d' : activeColor.hex;
    let el = e.target.closest?.('[data-r]') || null;
    if (!el) el = nearestRegion(e.clientX, e.clientY);
    ripple(e.clientX, e.clientY, hex);
    audio.music.poke();
    if (!el) {
      misses++;
      session.result({ task: 'fill', skills: ['fine_motor'], ok: false, attempts: 1 });
      audio.tap();
      return;
    }
    hits++;
    session.result({ task: 'fill', skills: ['fine_motor'], ok: true, attempts: 1 });
    const id = el.dataset.r;
    const prev = fills[id] || null;
    if (prev === hex) {
      audio.tap();
      return;
    }
    audio.haptic('fill');
    undo.push({ k: 'fill', id, prev });
    fills[id] = hex;
    usedColors.add(activeColor.id);
    dirty = true;
    el.setAttribute('fill', hex);
    el.classList.remove('flash');
    void el.getBoundingClientRect(); // reinicia la animación
    el.classList.add('flash');
    later(() => el.classList.remove('flash'), 600);
    audio.note(color % PENCILS.length, { gain: 0.3 });
    audio.pop(0.4);
    checkDone();
  }
  board.addEventListener('pointerdown', onBoardDown);

  // ---------- Libre ----------
  const live = new Map(); // pointerId -> trazo
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'free') return;
    canvas.setPointerCapture?.(e.pointerId);
    const p = unit(e);
    if (activeStamp) {
      stamps.push({ glyph: activeStamp.glyph, x: p[0], y: p[1], size: 52 });
      undo.push({ k: 'stamp' });
      dirty = true;
      setMode('free', true);
      redrawInk();
      audio.pop(0.35);
      audio.haptic('fill');
      return;
    }
    const currentColor = COLORS[color] || COLORS[0];
    const s = { color: color === COLORS.length ? 'rainbow' : currentColor.hex, material: MATERIALS[materialIndex].id, size: materialSizes[MATERIALS[materialIndex].id], pts: [p] };
    live.set(e.pointerId, s);
    strokes.push(s);
    undo.push({ k: 'stroke' });
    usedColors.add(currentColor.id);
    dirty = true;
    const id = currentColor.id;
    if (!announced.has(id)) {
      announced.add(id);
      session.track('color_used', { color: id });
    }
    drawStroke(canvas.getContext('2d'), s, k);
    audio.tool(MATERIALS[materialIndex].sound);
    audio.haptic(MATERIALS[materialIndex].id);
    audio.music.poke();
    audio.note(color % PENCILS.length, { gain: 0.18, dur: 0.5 });
    if (strokes.length > MAX_STROKES) {
      strokes.shift();
      undo = undo.filter((u) => u.k !== 'stroke').concat(undo.filter((u) => u.k === 'stroke').slice(-MAX_STROKES));
      redrawInk();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const s = live.get(e.pointerId);
    if (!s) return;
    const last = s.pts[s.pts.length - 1];
    const p = unit(e);
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.5) return;
    s.pts.push(p);
    const ctx = canvas.getContext('2d');
    drawStroke(ctx, { color: s.color, material: s.material, size: s.size, pts: [last, p] }, k);
    audio.music.poke();
  });
  const endStroke = (e) => {
    if (live.delete(e.pointerId)) checkDoneFree();
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  function unit(e) {
    const r = canvas.getBoundingClientRect();
    return [clamp(((e.clientX - r.left) / r.width) * BOARD, 0, BOARD), clamp(((e.clientY - r.top) / r.height) * BOARD, 0, BOARD)];
  }
  function checkDoneFree() {
    // En modo libre no hay "terminado": cada cierto número de trazos se da una pequeña alegría.
    if (strokes.length % 12 === 0 && strokes.length > 0) {
      audio.good();
    }
  }

  // ---------- Terminar ----------
  function regionTotal() {
    return pic.regions;
  }
  function checkDone() {
    if (finished) return;
    if (Object.keys(fills).length < regionTotal()) return;
    finished = true;
    finishPicture();
  }

  async function finishPicture() {
    const total = hits + misses;
    const ratio = total ? hits / total : 1;
    const colors = new Set(Object.values(fills)).size;
    const secs = Math.round((performance.now() - startedAt) / 1000);
    session.track('fill_precision', { hits, misses, ratio: Math.round(ratio * 100) / 100 });
    session.track('drawing_done', { pictureId: pic.id, colors, durationSec: secs });
    // Creatividad: cuántos colores distintos usó, sin que haya una paleta "correcta".
    const variety = clamp((colors - 1) / Math.max(1, Math.min(6, regionTotal() - 1)), 0, 1);
    session.result({ task: 'palette', skills: ['creativity'], ok: true, attempts: 1, score: 0.35 + 0.65 * variety });
    session.report({ ok: true, score: clamp(ratio * 1.05, 0, 1) });
    await save(false);
    session.celebrate({ big: true });
    if (!rewarded) {
      rewarded = true;
      session.reward(1);
    }
    later(() => bNext.classList.add('pulse'), 2400);
  }

  // ---------- Deshacer y borrar ----------
  function doUndo() {
    const u = undo.pop();
    if (!u) {
      audio.tap();
      return;
    }
    audio.swoosh();
    if (u.k === 'fill') {
      if (u.prev) fills[u.id] = u.prev;
      else delete fills[u.id];
      paintAll();
    } else if (u.k === 'stamp') {
      stamps.pop();
      redrawInk();
    } else {
      strokes.pop();
      redrawInk();
    }
    finished = false;
    bNext.classList.remove('pulse');
    dirty = true;
  }

  let clearTimer = null;
  function askClear() {
    if (!bClear.classList.contains('sure')) {
      if (!undo.length) return audio.tap();
      bClear.classList.add('sure');
      bClear.replaceChildren(svgEl(icon('check', 40)));
      audio.oops();
      clearTimeout(clearTimer);
      clearTimer = setTimeout(resetClear, 3000);
      timers.add(clearTimer);
      return;
    }
    resetClear();
    clearAll();
  }
  function resetClear() {
    clearTimeout(clearTimer);
    bClear.classList.remove('sure');
    bClear.replaceChildren(svgEl(icon('trash', 40)));
  }
  function clearAll() {
    audio.swoosh();
    fills = {};
    strokes = [];
    stamps = [];
    undo = [];
    usedColors = new Set();
    hits = misses = 0;
    finished = false;
    picId = null;
    dirty = false;
    startedAt = performance.now();
    paintAll();
    redrawInk();
    bNext.classList.remove('pulse');
  }

  // ---------- Dibujo siguiente ----------
  function allowed() {
    const max = MAX_REGIONS[clamp(lvl(), 1, 5)];
    const ok = PICTURES.filter((p) => p.regions <= max);
    return ok.length ? ok : PICTURES;
  }
  async function nextPicture() {
    audio.swoosh();
    if (dirty && !finished) await save(false);
    seen.add(pic.id);
    const pool = allowed();
    let fresh = pool.filter((p) => !seen.has(p.id) && p.id !== pic.id);
    if (!fresh.length) {
      seen.clear();
      fresh = pool.filter((p) => p.id !== pic.id);
    }
    openPicture(fresh[Math.floor(Math.random() * fresh.length)] || pic);
  }

  function openPicture(p, saved = null) {
    pic = p;
    activeStamp = null;
    mode = pic.image ? 'free' : 'fill';
    bFill.disabled = !!pic.image;
    fills = saved ? { ...saved.fills } : {};
    strokes = saved ? saved.strokes.map((s) => ({ color: s.color, material: s.material || 'plumon', size: s.size, pts: s.pts.map((q) => [...q]) })) : [];
    stamps = saved?.stamps ? saved.stamps.map((s) => ({ ...s })) : [];
    undo = [];
    usedColors = new Set();
    rewarded = false;
    picId = saved ? saved.id : null;
    hits = misses = 0;
    finished = !!saved && Object.keys(fills).length >= pic.regions;
    dirty = false;
    startedAt = performance.now();
    bNext.classList.remove('pulse');
    resetClear();
    buildBoard();
    board.animate([{ transform: 'scale(0.9) rotate(-2deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  }

  // ---------- Guardar y galería ----------
  async function save(manual) {
    if (!Object.keys(fills).length && !strokes.length && !stamps.length) {
      if (manual) audio.tap();
      return;
    }
    const id = picId || 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    picId = id;
    try {
      const thumb = await makeThumb(pic, fills, strokes, stamps);
      await storage.drawings.put({ id, ts: Date.now(), pictureId: pic.id, fills: { ...fills }, stamps: stamps.map((s) => ({ ...s })), strokes: strokes.map((s) => ({ color: s.color, material: s.material || 'plumon', size: s.size, pts: s.pts.map((q) => q.map((n) => Math.round(n * 10) / 10)) })), thumb });
      dirty = false;
      await trimSaved();
    } catch (e) {
      console.warn('No se pudo guardar el dibujo', e);
      return;
    }
    if (manual) {
      audio.good();
      bSave.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 450 });
      flashSaved();
    }
  }
  async function trimSaved() {
    const all = await storage.drawings.all();
    for (const d of all.slice(MAX_SAVED)) await storage.drawings.del(d.id);
  }
  function flashSaved() {
    const ok = h('div', { class: 'co-saved', html: icon('check', 90) });
    board.append(ok);
    later(() => ok.remove(), 1100);
  }

  function openDesignPicker() {
    audio.tap();
    const grid = h('div', { class: 'co-grid co-design-grid' });
    const layer = h(
      'div',
      { class: 'co-gallery' },
      h('div', { class: 'co-gal-bar' },
        h('h2', { class: 'co-picker-title' }, t('Elige un dibujo')),
        h('button', { class: 'btn round', type: 'button', 'aria-label': t('Volver'), onClick: () => layer.remove() }, svgEl(icon('back', 44))),
      ),
      grid,
    );
    for (const p of PICTURES) {
      const src = p.image || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pictureMarkup(p))}`;
      grid.append(
        h(
          'button',
          {
            class: 'co-template-card',
            type: 'button',
            'aria-label': t('Elegir {name}', { name: p.name }),
            onClick: async () => {
              if (dirty && !finished) await save(false);
              seen.add(pic.id);
              layer.remove();
              audio.good();
              openPicture(p);
            },
          },
          h('img', { src, alt: '', draggable: 'false', loading: 'lazy' }),
          h('span', {}, t(p.name)),
        ),
      );
    }
    wrap.append(layer);
  }

  async function openGallery() {
    audio.tap();
    const all = await storage.drawings.all();
    const grid = h('div', { class: 'co-grid' });
    const layer = h(
      'div',
      { class: 'co-gallery' },
      h('div', { class: 'co-gal-bar' }, h('button', { class: 'btn round', type: 'button', 'aria-label': t('Volver'), onClick: () => layer.remove() }, svgEl(icon('back', 44)))),
      all.length ? grid : h('div', { class: 'co-empty' }, svgEl(icon('gallery', 120))),
    );
    for (const d of all) {
      grid.append(
        h(
          'button',
          {
            class: 'co-thumb',
            type: 'button',
            'aria-label': t('Abrir dibujo'),
            onClick: () => {
              layer.remove();
              audio.good();
              openPicture(pictureById(d.pictureId), d);
            },
          },
          h('img', { src: d.thumb, alt: '', draggable: 'false' }),
        ),
      );
    }
    wrap.append(layer);
  }

  // ---------- Arranque ----------
  buildBoard();
  setMode(pic.image ? 'free' : 'fill', true);
  const favorite = PENCILS.findIndex((p) => p.hex.toLowerCase() === String(session.accent || '').toLowerCase());
  pick(Math.max(0, favorite), true);
  wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });

  return {
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
      ro.disconnect();
      // Lo pintado no se pierde al salir.
      if (dirty && (Object.keys(fills).length || strokes.length || stamps.length)) {
        const snap = { pic, fills: { ...fills }, strokes: strokes.map((s) => ({ ...s })), stamps: stamps.map((s) => ({ ...s })), id: picId };
        const id = snap.id || 'd' + Date.now().toString(36);
        makeThumb(snap.pic, snap.fills, snap.strokes, snap.stamps)
          .then((thumb) => storage.drawings.put({ id, ts: Date.now(), pictureId: snap.pic.id, fills: snap.fills, stamps: snap.stamps, strokes: snap.strokes, thumb }))
          .catch(() => {});
      }
      wrap.remove();
    },
  };
}
