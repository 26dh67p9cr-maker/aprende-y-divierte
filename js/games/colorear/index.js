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
import { MATERIALS, PAPER_TYPES } from './materiales.js';
import { COLORS, COLOR_GROUPS, mixHex } from './palette.js';
import { paperTexture } from './textures.js';
import { drawInkStroke, drawStamps, drawGuide, guideMarkup } from './render.js';
import { ART_TIPS } from './mentor.js';

const BOARD = 400; // las coordenadas de los dibujos y de los trazos van en 0..400
const MAX_SAVED = 60;
const MAX_STROKES = 400;
const STAMPS = [['🌳', 'Árbol'], ['🌲', 'Pino'], ['🌻', 'Girasol'], ['🌼', 'Flor'], ['☀️', 'Sol'], ['☁️', 'Nube'], ['🌈', 'Arcoíris'], ['🦋', 'Mariposa'], ['🐞', 'Mariquita'], ['⭐', 'Estrella'], ['🍄', 'Hongo'], ['🏠', 'Casita']];

// Según el nivel se permiten dibujos con más partes y se perdona más al tocar fuera.
const MAX_REGIONS = { 1: 10, 2: 11, 3: 12, 4: 13, 5: 99 };
const SNAP_PX = { 1: 46, 2: 32, 3: 18, 4: 8, 5: 0 };

// ---------- Dibujo en marcado SVG (sirve para la pantalla y para la miniatura) ----------
export function pictureMarkup(pic, fills = {}, { size = BOARD, bg = '#ffffff', paper = '#ffffff' } = {}) {
  if (pic.image) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOARD} ${BOARD}" width="${size}" height="${size}"><image href="${pic.image}" width="${BOARD}" height="${BOARD}" preserveAspectRatio="xMidYMid meet"/></svg>`;
  const regions = pic.fills
    .map((f) => {
      if (f.fixed) return `<path d="${f.d}" fill="${f.fixed}" class="fx"/>`;
      return `<path d="${f.d}" fill="${fills[f.id] || paper}" data-r="${f.id}" class="rg"/>`;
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

/** Miniatura PNG (data URL) de un dibujo, pintado desde los datos y no desde la pantalla. */
async function makeThumb(pic, fills, strokes, stamps = [], options = {}) {
  const { paper = PAPER_TYPES[0], guide = null, px = 300 } = options;
  const url = URL.createObjectURL(new Blob([pictureMarkup(pic, fills, { size: px, bg: paper.base, paper: paper.base })], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = px;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, px, px);
    const textureUrl = await paperTexture(paper.id);
    if (textureUrl) { const texture = new Image(); texture.src = textureUrl; await texture.decode(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.34; const pattern = ctx.createPattern(texture, 'repeat'); if (pattern) { ctx.fillStyle = pattern; ctx.fillRect(0, 0, px, px); } ctx.globalAlpha = 1; }
    drawGuide(ctx, guide, px / BOARD, 0.26);
    const ink = document.createElement('canvas'); ink.width = ink.height = px;
    const ictx = ink.getContext('2d');
    for (const s of strokes) drawInkStroke(ictx, s, px / BOARD);
    drawStamps(ictx, stamps, px / BOARD);
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(ink, 0, 0);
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
  let paperId = PAPER_TYPES[0].id;
  let guide = storage.get('creative')?.guide || null;
  if (guide) storage.patch('creative', { guide: null });
  let colorGroup = COLOR_GROUPS[0].id;
  let mixA = COLORS[0].hex;
  let mixB = COLORS[1].hex;
  let mixSlot = 0;
  let mixedColors = [];
  let fills = {}; // regionId -> color hex
  let strokes = [];
  let stamps = [];
  let undo = []; // { k:'fill', id, prev } | { k:'stroke' }
  let redo = [];
  let picId = null; // id del dibujo guardado que se está editando
  let hits = 0;
  let misses = 0;
  let startedAt = performance.now();
  let usedColors = new Set();
  let announced = new Set();
  let finished = false;
  let rewarded = false;
  let dirty = !!guide;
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
  const colorsNow = () => [...COLORS, ...mixedColors];

  // ---------- Elementos ----------
  const board = h('div', { class: 'co-board' });
  const guideLayer = h('div', { class: 'co-guide' });
  const paperLayer = h('div', { class: 'co-paper-layer', 'aria-hidden': 'true' });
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
  const bRedo = mkBtn('redo', t('Rehacer'), () => doRedo());
  const bClear = mkBtn('trash', t('Borrar todo'), () => askClear(), 'danger');
  const bNext = mkBtn('next', t('Otro dibujo'), () => nextPicture(), 'good');
  const bDesigns = mkBtn('book', t('Elegir dibujo'), () => openDesignPicker());
  const bSave = mkBtn('save', t('Guardar'), () => save(true));
  const bGal = mkBtn('gallery', t('Mis dibujos'), () => openGallery());
  const colorPreview = h('i', { class: 'co-color-preview' });
  const bColors = h('button', { class: 'btn co-tool co-extra-tool', type: 'button', 'aria-label': t('Más colores'), onClick: () => openStudioPanel('colors') }, '🎨', colorPreview, h('small', {}, t('Colores')));
  const bSize = h('button', { class: 'btn co-tool co-extra-tool', type: 'button', 'aria-label': t('Tamaño de herramienta'), onClick: () => openStudioPanel('size') }, '↕', h('small', {}, t('Tamaño')));
  const bStamps = h('button', { class: 'btn co-tool co-extra-tool', type: 'button', 'aria-label': t('Estudio creativo'), onClick: () => openStudioPanel('studio') }, '🌳', h('small', {}, t('Estudio')));
  const materialIcon = h('strong', { class: 'co-material-icon' }, MATERIALS[0].icon);
  const materialName = h('small', { class: 'co-material-name' }, t(MATERIALS[0].name));
  const bMaterial = h('button', { class: 'btn co-tool co-material', type: 'button', 'aria-label': t('Material: {name}', { name: MATERIALS[0].name }), onClick: cycleMaterial }, materialIcon, materialName);
  const tools = h('div', { class: 'co-tools' }, bFill, bFree, bMaterial, bColors, bSize, bStamps, bDesigns, bUndo, bRedo, bClear, bSave, bGal, bNext);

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
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = canvas.height = Math.round(side * dpr);
    canvas.style.width = canvas.style.height = side + 'px';
    k = canvas.width / BOARD;
    redrawInk();
  }
  function redrawInk() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of strokes) drawInkStroke(ctx, s, k);
    drawStamps(ctx, stamps, k);
  }
  function paperCurrent() { return PAPER_TYPES.find((p) => p.id === paperId) || PAPER_TYPES[0]; }
  function applyPaper() {
    const id = paperId;
    const paper = paperCurrent();
    board.style.backgroundColor = paper.base;
    paperLayer.style.backgroundColor = paper.base;
    paperLayer.style.backgroundImage = '';
    paperTexture(id).then((url) => { if (!destroyed && paperId === id && url) paperLayer.style.backgroundImage = `url("${url}")`; }).catch(() => {});
  }
  const ro = new ResizeObserver(() => fit());
  ro.observe(picBox);

  function buildBoard() {
    board.replaceChildren();
    if (pic.image) {
      svg = h('img', { class: 'co-svg co-template', src: pic.image, alt: t(pic.name), draggable: 'false' });
      bFill.disabled = true;
    } else {
      const paper = paperCurrent();
      svg = svgEl(pictureMarkup(pic, fills, { size: BOARD, bg: paper.base, paper: paper.base }));
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.setAttribute('class', 'co-svg');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', t('Dibujo para colorear'));
      bFill.disabled = false;
    }
    guideLayer.innerHTML = guideMarkup(guide);
    board.append(svg, guideLayer, paperLayer, canvas);
    applyPaper();
    board.classList.toggle('free', mode === 'free');
    fit();
  }

  function paintAll() {
    if (!svg) return;
    const bg = paperCurrent().base;
    for (const p of svg.querySelectorAll('[data-r]')) p.setAttribute('fill', fills[p.dataset.r] || bg);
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
    const id = colorsNow()[i]?.id || 'arcoiris';
    if (!announced.has(id) && !quiet) {
      announced.add(id);
      session.track('color_used', { color: id });
    }
  }

  function refreshColorPreview() {
    const colors = colorsNow();
    colorPreview.classList.toggle('rainbow', color === colors.length);
    colorPreview.style.background = color === colors.length ? '' : (colors[color] || colors[0]).hex;
  }

  function openStudioPanel(kind) {
    wrap.querySelector('.co-studio-panel')?.remove();
    activeStamp = ['studio', 'stamps'].includes(kind) ? activeStamp : null;
    const title = kind === 'colors' ? 'Paleta y mezclas' : kind === 'size' ? `Tamaño · ${MATERIALS[materialIndex].name}` : 'Estudio creativo';
    const panel = h('div', { class: 'co-gallery co-studio-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    const close = h('button', { class: 'btn round', type: 'button', 'aria-label': t('Cerrar'), onClick: () => panel.remove() }, svgEl(icon('back', 44)));
    panel.append(h('div', { class: 'co-gal-bar' }, h('h2', { class: 'co-picker-title' }, title), close));
    if (kind === 'colors') {
      const body = h('div', { class: 'co-color-workspace' }); panel.append(body); renderColorPanel(body, panel);
    } else if (kind === 'size') {
      const material = MATERIALS[materialIndex];
      const min = Math.max(3, Math.round(material.width * 0.25));
      const max = Math.round(material.width * 2.2);
      const preview = h('i', { class: `co-tip-preview texture-${material.texture}` });
      const value = h('strong', { class: 'co-size-value' });
      const current = materialSizes[material.id] || material.width;
      const range = h('input', { class: 'co-size-range', type: 'range', min, max, step: 1, value: current, 'aria-label': t('Ajuste fino del tamaño'), onInput: (e) => setSize(+e.target.value) });
      const quick = h('div', { class: 'co-size-grid' });
      const presets = [0.45, 0.85, 1.3, 1.85].map((factor, i) => ({ label: ['Fino', 'Medio', 'Grueso', 'Extra grueso'][i], size: clamp(Math.round(material.width * factor), min, max) }));
      presets.forEach((preset) => quick.append(h('button', { class: 'btn co-size-choice', type: 'button', onClick: () => { range.value = preset.size; setSize(preset.size); } }, h('i', { style: { width: `${clamp(preset.size, 8, 58)}px`, height: `${clamp(preset.size, 8, 58)}px` } }), h('span', {}, preset.label))));
      function setSize(next) { materialSizes[material.id] = next; preview.style.width = preview.style.height = `${clamp(next * 1.25, 18, 230)}px`; value.textContent = `${next} px`; }
      setSize(current);
      panel.append(h('div', { class: 'co-size-preview-card' }, preview, value), quick, h('label', { class: 'co-size-adjust' }, h('span', {}, 'Ajuste fino'), range), h('p', { class: 'co-panel-hint' }, 'El grosor queda guardado por herramienta; la muestra usa su textura.'));
    } else {
      const tabs = h('div', { class: 'co-studio-tabs' });
      const body = h('div', { class: 'co-studio-content' });
      const sections = [['stamps', 'Sellos'], ['paper', 'Papeles'], ['mentor', 'Ideas']];
      function tab(section) {
        tabs.replaceChildren(...sections.map(([id, label]) => h('button', { class: 'btn co-studio-tab' + (id === section ? ' on' : ''), type: 'button', 'aria-pressed': String(id === section), onClick: () => { renderStudioContent(body, id, panel); tab(id); } }, label)));
      }
      panel.append(tabs, body); renderStudioContent(body, 'stamps', panel); tab('stamps');
    }
    wrap.append(panel);
    close.focus();
  }

  function renderColorPanel(body, panel) {
    const groupTabs = h('div', { class: 'co-color-groups' });
    const grid = h('div', { class: 'co-studio-colors' });
    const mixPanel = h('div', { class: 'co-mix-panel' });
    const rainbow = h('button', { class: 'co-studio-swatch co-rainbow', type: 'button', 'aria-label': 'Arcoíris', onClick: () => { color = colorsNow().length; refreshColorPreview(); pencilBtns.forEach((b) => b.classList.remove('on')); activeStamp = null; panel.remove(); } }, h('span', {}, 'Arcoíris'));
    function showGroup(id) {
      colorGroup = id;
      const group = COLOR_GROUPS.find((g) => g.id === id) || COLOR_GROUPS[0];
      groupTabs.replaceChildren(...COLOR_GROUPS.map((g) => h('button', { class: 'btn co-color-tab' + (g.id === id ? ' on' : ''), type: 'button', 'aria-pressed': String(g.id === id), onClick: () => showGroup(g.id) }, g.name)));
      const colors = colorsNow();
      const items = colors.map((c, i) => ({ ...c, i })).filter((c) => group.colors.includes(c.id) || c.mixed);
      grid.replaceChildren(...items.map((c) => h('button', { class: 'co-studio-swatch', type: 'button', style: { '--swatch': c.hex }, 'aria-label': c.id, 'aria-pressed': String(color === c.i), onClick: () => { pick(c.i); panel.remove(); } }, h('span', {}, c.id))));
      grid.append(rainbow);
    }
    let mixAButton, mixBButton, mixPreview;
    function showMix() {
      const groups = h('div', { class: 'co-mix-slots' });
      mixAButton = h('button', { class: 'btn co-mix-slot' + (mixSlot === 0 ? ' on' : ''), type: 'button', onClick: () => { mixSlot = 0; showGroup(colorGroup); showMix(); } }, 'A', h('i', { style: { '--swatch': mixA } }));
      mixBButton = h('button', { class: 'btn co-mix-slot' + (mixSlot === 1 ? ' on' : ''), type: 'button', onClick: () => { mixSlot = 1; showGroup(colorGroup); showMix(); } }, 'B', h('i', { style: { '--swatch': mixB } }));
      mixPreview = h('div', { class: 'co-mixture', style: { '--mix-a': mixA, '--mix-b': mixB } });
      groups.append(mixAButton, h('span', {}, '+'), mixBButton, mixPreview);
      const explain = h('p', { class: 'co-panel-hint' }, `Toca un color para ponerlo en el cuenco ${mixSlot === 0 ? 'A' : 'B'}.`);
      const create = h('button', { class: 'btn co-mix-button', type: 'button', onClick: () => {
        const hex = mixHex(mixA, mixB); mixedColors = [...mixedColors.slice(-7), { id: `mezcla ${mixedColors.length + 1}`, hex, mixed: true }];
        color = colorsNow().length - 1; refreshColorPreview(); pencilBtns.forEach((b) => b.classList.remove('on')); mixPreview.style.setProperty('--mix-result', hex); mixPreview.classList.add('mixed'); audio.tool('mix'); audio.note(5); showGroup(colorGroup);
      } }, 'Mezclar pinturas');
      mixPanel.replaceChildren(groups, explain, create);
    }
    body.replaceChildren(groupTabs, grid, mixPanel);
    showGroup(colorGroup); showMix();
  }

  function renderStudioContent(body, section, panel) {
    if (section === 'stamps') {
      const grid = h('div', { class: 'co-stamp-grid' });
      STAMPS.forEach(([glyph, label]) => grid.append(h('button', { class: 'btn co-stamp-choice', type: 'button', 'aria-label': label, onClick: () => { activeStamp = { glyph, label }; setMode('free', true); panel.remove(); audio.pop(0.35); } }, h('span', {}, glyph), h('small', {}, label))));
      body.replaceChildren(h('p', { class: 'co-panel-hint' }, 'Elige un sello y toca el lienzo para colocarlo.'), grid);
    } else if (section === 'paper') {
      const grid = h('div', { class: 'co-paper-grid' });
      PAPER_TYPES.forEach((paper) => grid.append(h('button', { class: 'btn co-paper-choice' + (paper.id === paperId ? ' on' : ''), type: 'button', style: { '--paper': paper.base }, 'aria-pressed': String(paper.id === paperId), onClick: () => { paperId = paper.id; applyPaper(); paintAll(); dirty = true; panel.remove(); audio.tool('paper'); } }, h('i', { class: `paper-${paper.grain}` }), h('span', {}, paper.name))));
      body.replaceChildren(h('p', { class: 'co-panel-hint' }, 'Cada soporte cambia el color base y su grano.'), grid);
    } else {
      const mentor = session.mascot({ size: 74 });
      const cards = h('div', { class: 'co-tip-grid' });
      for (const tip of ART_TIPS) cards.append(h('article', { class: 'co-tip-card' }, h('span', { class: 'co-tip-glyph' }, tip.glyph), h('div', {}, h('strong', {}, tip.title), h('p', {}, tip.text), h('small', {}, tip.action)), h('button', { class: 'btn co-tip-try', type: 'button', 'aria-label': `Probar: ${tip.title}`, onClick: () => { panel.remove(); tryArtTip(tip.id); } }, 'Probar ahora')));
      body.replaceChildren(h('div', { class: 'co-mentor-intro' }, mentor, h('p', {}, '¡Hola! Vamos a probar ideas de artistas.'), h('span', {}, 'Puedes cambiar de idea cuando quieras.')), cards);
    }
  }

  function tryArtTip(id) {
    session.track('art_tip', { tip: id });
    if (id === 'shapes') {
      guide = { name: 'Formas base', parts: [{ shape: 'circulo', x: 200, y: 140, size: 105, rotation: 0, color: '#ffcf64' }, { shape: 'triangulo', x: 200, y: 225, size: 130, rotation: 0, color: '#f47fa3' }, { shape: 'ovalo', x: 275, y: 265, size: 100, rotation: 20, color: '#71bce8' }] };
      guideLayer.innerHTML = guideMarkup(guide); dirty = true; audio.good();
    } else if (id === 'warm-cool') {
      pick(COLORS.findIndex((c) => c.id === 'coral')); colorGroup = 'warm'; audio.note(0);
    } else if (id === 'shadow') {
      setMaterial(MATERIALS.findIndex((m) => m.id === 'lapiz')); materialSizes.lapiz = MATERIALS.find((m) => m.id === 'lapiz').width * 0.55;
      audio.tool('pencil');
    } else if (id === 'line-value') {
      setMaterial(MATERIALS.findIndex((m) => m.id === 'pluma')); openStudioPanel('size');
    }
  }

  function setMaterial(index) {
    activeStamp = null;
    materialIndex = (index + MATERIALS.length) % MATERIALS.length;
    const material = MATERIALS[materialIndex];
    setMode('free', true);
    materialIcon.textContent = material.icon;
    materialName.textContent = t(material.name);
    bMaterial.setAttribute('aria-label', t('Material: {name}', { name: material.name }));
    audio.tool(material.sound);
    audio.haptic(material.id);
  }
  function cycleMaterial() { setMaterial(materialIndex + 1); }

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
    const colors = colorsNow();
    const activeColor = colors[color] || colors[0];
    const hex = color === colors.length ? '#ff4d6d' : activeColor.hex;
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
    undo.push({ k: 'fill', id, prev, value: hex });
    redo = [];
    updateHistoryButtons();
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
      const stamp = { glyph: activeStamp.glyph, x: p[0], y: p[1], size: 52 };
      stamps.push(stamp);
      undo.push({ k: 'stamp', item: stamp });
      redo = [];
      updateHistoryButtons();
      dirty = true;
      setMode('free', true);
      redrawInk();
      audio.pop(0.35);
      audio.haptic('fill');
      return;
    }
    const colors = colorsNow();
    const currentColor = colors[color] || colors[0];
    const s = { color: color === colors.length ? 'rainbow' : currentColor.hex, material: MATERIALS[materialIndex].id, size: materialSizes[MATERIALS[materialIndex].id], pts: [p] };
    live.set(e.pointerId, s);
    strokes.push(s);
    undo.push({ k: 'stroke', item: s });
    redo = [];
    updateHistoryButtons();
    if (s.material !== 'borrador') usedColors.add(currentColor.id);
    dirty = true;
    const id = currentColor.id;
    if (s.material !== 'borrador' && !announced.has(id)) {
      announced.add(id);
      session.track('color_used', { color: id });
    }
    drawInkStroke(canvas.getContext('2d'), s, k);
    audio.tool(MATERIALS[materialIndex].sound);
    audio.haptic(MATERIALS[materialIndex].id);
    audio.foleyStart(e.pointerId, MATERIALS[materialIndex].id, s.size);
    audio.music.poke();
    if (s.material !== 'borrador') audio.note(color % PENCILS.length, { gain: 0.18, dur: 0.5 });
    if (strokes.length > MAX_STROKES) {
      strokes.shift();
      undo = undo.filter((u) => u.k !== 'stroke').concat(undo.filter((u) => u.k === 'stroke').slice(-MAX_STROKES));
      updateHistoryButtons();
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
    drawInkStroke(ctx, { color: s.color, material: s.material, size: s.size, pts: [last, p] }, k);
    const elapsed = Math.max(1, performance.now() - (s.lastAt || performance.now()));
    audio.foleyMove(e.pointerId, Math.hypot(p[0] - last[0], p[1] - last[1]) / elapsed);
    s.lastAt = performance.now();
    audio.music.poke();
  });
  const endStroke = (e) => {
    audio.foleyStop(e.pointerId);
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
  function updateHistoryButtons() {
    bUndo.disabled = !undo.length;
    bRedo.disabled = !redo.length;
    bUndo.setAttribute('aria-disabled', String(!undo.length));
    bRedo.setAttribute('aria-disabled', String(!redo.length));
  }
  function doUndo() {
    const u = undo.pop();
    if (!u) {
      audio.tap();
      return;
    }
    audio.swoosh();
    if (u.k === 'fill') {
      u.value = fills[u.id] || u.value;
      if (u.prev) fills[u.id] = u.prev;
      else delete fills[u.id];
      paintAll();
    } else if (u.k === 'stamp') {
      const index = stamps.lastIndexOf(u.item); if (index >= 0) stamps.splice(index, 1);
      redrawInk();
    } else {
      const index = strokes.lastIndexOf(u.item); if (index >= 0) strokes.splice(index, 1);
      redrawInk();
    }
    redo.push(u);
    updateHistoryButtons();
    finished = false;
    bNext.classList.remove('pulse');
    dirty = true;
  }
  function doRedo() {
    const action = redo.pop();
    if (!action) return audio.tap();
    if (action.k === 'fill') { fills[action.id] = action.value; paintAll(); }
    else if (action.k === 'stamp') stamps.push(action.item);
    else strokes.push(action.item);
    if (action.k !== 'fill') redrawInk();
    undo.push(action); updateHistoryButtons();
    finished = false; dirty = true; bNext.classList.remove('pulse'); audio.good();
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
    guide = null;
    guideLayer.replaceChildren();
    undo = [];
    redo = [];
    updateHistoryButtons();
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
    guide = saved?.guide || null;
    paperId = saved?.paperId || PAPER_TYPES[0].id;
    mode = pic.image ? 'free' : 'fill';
    bFill.disabled = !!pic.image;
    fills = saved ? { ...saved.fills } : {};
    strokes = saved ? saved.strokes.map((s) => ({ color: s.color, material: s.material || 'plumon', size: s.size, pts: s.pts.map((q) => [...q]) })) : [];
    stamps = saved?.stamps ? saved.stamps.map((s) => ({ ...s })) : [];
    undo = [];
    redo = [];
    updateHistoryButtons();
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
    if (!Object.keys(fills).length && !strokes.length && !stamps.length && !guide) {
      if (manual) audio.tap();
      return;
    }
    const id = picId || 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    picId = id;
    try {
      const paper = paperCurrent();
      const thumb = await makeThumb(pic, fills, strokes, stamps, { paper, guide });
      const savedGuide = guide ? { name: guide.name, parts: guide.parts.map((part) => ({ ...part })) } : null;
      await storage.drawings.put({ id, ts: Date.now(), pictureId: pic.id, paperId, guide: savedGuide, fills: { ...fills }, stamps: stamps.map((s) => ({ ...s })), strokes: strokes.map((s) => ({ color: s.color, material: s.material || 'plumon', size: s.size, pts: s.pts.map((q) => q.map((n) => Math.round(n * 10) / 10)) })), thumb });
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
  updateHistoryButtons();
  setMode(pic.image ? 'free' : 'fill', true);
  const favorite = PENCILS.findIndex((p) => p.hex.toLowerCase() === String(session.accent || '').toLowerCase());
  pick(Math.max(0, favorite), true);
  wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });

  return {
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
      ro.disconnect();
      for (const id of live.keys()) audio.foleyStop(id);
      live.clear();
      // Lo pintado no se pierde al salir.
      if (dirty && (Object.keys(fills).length || strokes.length || stamps.length || guide)) {
        const snap = { pic, fills: { ...fills }, strokes: strokes.map((s) => ({ ...s })), stamps: stamps.map((s) => ({ ...s })), guide: guide ? { name: guide.name, parts: guide.parts.map((part) => ({ ...part })) } : null, paper: paperCurrent(), paperId, id: picId };
        const id = snap.id || 'd' + Date.now().toString(36);
        makeThumb(snap.pic, snap.fills, snap.strokes, snap.stamps, { paper: snap.paper, guide: snap.guide })
          .then((thumb) => storage.drawings.put({ id, ts: Date.now(), pictureId: snap.pic.id, paperId: snap.paperId, guide: snap.guide, fills: snap.fills, stamps: snap.stamps, strokes: snap.strokes, thumb }))
          .catch(() => {});
      }
      wrap.remove();
    },
  };
}
