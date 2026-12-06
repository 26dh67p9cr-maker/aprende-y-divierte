// Ayudantes mínimos para construir pantallas sin frameworks.
import { clamp } from './util.js';

const SVGNS = 'http://www.w3.org/2000/svg';

function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

/**
 * h('div', { class: 'x', onClick: fn, style: { '--c': 'red' } }, hijos...)
 * Para SVG: h('svg:path', { d: '...' }). `html` sólo se usa con texto propio de la app.
 */
export function h(tag, props = {}, ...kids) {
  const isSvg = tag.startsWith('svg:');
  const el = isSvg ? document.createElementNS(SVGNS, tag.slice(4)) : document.createElement(tag);
  const late = {};
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'style') {
      if (typeof v === 'string') el.setAttribute('style', v);
      else for (const [p, val] of Object.entries(v)) (p.startsWith('--') ? el.style.setProperty(p, val) : (el.style[p] = val));
    } else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled') late[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  for (const [k, v] of Object.entries(late)) el[k] = v; // después de crear <option>
  return el;
}

export const clear = (el) => {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
};

/** Convierte un texto SVG propio de la app en un elemento. */
export function svgEl(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

/** Ícono de un SVG de terceros (catálogo) sin ejecutar nada: va como imagen, no como marcado. */
export function safeImg(svgMarkup, cls = '') {
  const img = new Image();
  img.alt = '';
  img.className = cls;
  img.draggable = false;
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup);
  return img;
}

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Botón que hay que mantener presionado `ms` milisegundos. Una niña de 3 años no lo
 * abre por accidente. onProgress(0..1) pinta el anillo; onDone() al completar.
 */
export function holdPress(el, { ms = 3000, onProgress = () => {}, onDone = () => {} } = {}) {
  let raf = 0;
  let start = 0;
  let pid = null;
  const stop = (reset = true) => {
    cancelAnimationFrame(raf);
    pid = null;
    if (reset) onProgress(0);
  };
  const step = (t) => {
    const p = clamp((t - start) / ms, 0, 1);
    onProgress(p);
    if (p >= 1) {
      stop(false);
      onProgress(0);
      onDone();
    } else raf = requestAnimationFrame(step);
  };
  el.addEventListener('pointerdown', (e) => {
    if (pid !== null) return;
    pid = e.pointerId;
    start = performance.now();
    raf = requestAnimationFrame(step);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
    el.addEventListener(ev, (e) => {
      if (e.pointerId === pid) stop();
    });
  }
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Tamaño actual de un contenedor (para canvas). */
export function sizeOf(el) {
  const r = el.getBoundingClientRect();
  return { w: Math.max(1, Math.round(r.width)), h: Math.max(1, Math.round(r.height)) };
}

export function download(filename, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function animateOnce(el, cls, ms = 700) {
  el.classList.remove(cls);
  void el.offsetWidth; // reinicia la animación
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}
