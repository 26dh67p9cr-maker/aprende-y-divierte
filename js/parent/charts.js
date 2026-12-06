// Gráficas simples dibujadas con SVG propio, sin librerías.
import { h } from '../core/ui.js';

const NS = (tag, props, ...kids) => h('svg:' + tag, props, ...kids);

function niceMax(v) {
  if (v <= 0) return 10;
  const pow = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= v) return m * pow;
  return 10 * pow;
}

/**
 * Barras verticales.  data: [{ label, value, color? }]  (value en las mismas unidades que max)
 * limit: línea horizontal punteada (por ejemplo, el límite diario).
 */
export function barChart({ data, unit = 'min', color = '#35a7ff', limit = null, height = 200, labelEvery = 1, ariaLabel = '' }) {
  const n = data.length;
  const barW = n > 14 ? 14 : 26;
  const gap = n > 14 ? 5 : 14;
  const left = 44;
  const top = 14;
  const bottom = 30;
  const W = left + n * (barW + gap) + 6;
  const H = height;
  const peak = Math.max(...data.map((d) => d.value), limit ?? 0);
  const max = niceMax(peak);
  const plotH = H - top - bottom;
  const y = (v) => top + plotH - (v / max) * plotH;
  const svg = NS('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': ariaLabel, preserveAspectRatio: 'xMidYMid meet' });
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i;
    svg.append(
      NS('line', { x1: left, x2: W - 4, y1: y(v), y2: y(v), stroke: '#e3def5', 'stroke-width': 1 }),
      NS('text', { x: left - 6, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#6b6490' }, `${Math.round(v * 10) / 10}`),
    );
  }
  svg.append(NS('text', { x: 4, y: 10, 'font-size': 11, fill: '#6b6490' }, unit));
  data.forEach((d, i) => {
    const x = left + i * (barW + gap) + gap / 2;
    const hgt = Math.max(d.value > 0 ? 2 : 0, plotH - (y(d.value) - top));
    svg.append(
      NS('rect', { x, y: top + plotH - hgt, width: barW, height: hgt, rx: 5, fill: d.color || color }),
      i % labelEvery === 0 ? NS('text', { x: x + barW / 2, y: H - 10, 'text-anchor': 'middle', 'font-size': 11, fill: '#4b4570' }, d.label) : null,
    );
  });
  if (limit != null) {
    svg.append(
      NS('line', { x1: left, x2: W - 4, y1: y(limit), y2: y(limit), stroke: '#ff5a6a', 'stroke-width': 2, 'stroke-dasharray': '6 5' }),
      NS('text', { x: W - 6, y: y(limit) - 4, 'text-anchor': 'end', 'font-size': 11, fill: '#d63a4a', 'font-weight': 700 }, 'límite'),
    );
  }
  return h('div', { class: 'chart-wrap' }, svg);
}

/** Barras horizontales con etiqueta: tiempo por juego. */
export function hBars(items, { unit = 'min', color = '#8a5cff' } = {}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return h(
    'div',
    { class: 'hbars' },
    items.map((it) =>
      h(
        'div',
        { class: 'hbar' },
        h('span', { class: 'hb-label' }, it.label),
        h('span', { class: 'hb-track' }, h('i', { style: { width: (it.value / max) * 100 + '%', background: it.color || color } })),
        h('span', { class: 'hb-val' }, `${Math.round(it.value * 10) / 10} ${unit}`),
      ),
    ),
  );
}
