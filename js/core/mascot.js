// La mascota (una gatita) y el nombre de la niña con letras animadas.
// Le habla por su nombre sin voz: con letras que brincan, saludos y estrellas.
import { h, svgEl } from './ui.js';
import { icon } from './icons.js';
import { PENCILS, INK, colorHex } from './palette.js';

function catSvg(accent) {
  return (
    `<svg viewBox="0 0 200 220" aria-hidden="true">` +
    `<g class="m-tail"><path d="M148 192C192 192 196 140 170 126" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>` +
    `<path d="M148 192C192 192 196 140 170 126" fill="none" stroke="#f3f0ff" stroke-width="7" stroke-linecap="round"/></g>` +
    `<ellipse cx="100" cy="164" rx="52" ry="48" fill="#f3f0ff" stroke="${INK}" stroke-width="5"/>` +
    `<ellipse cx="72" cy="208" rx="19" ry="10" fill="#fff" stroke="${INK}" stroke-width="5"/>` +
    `<ellipse cx="128" cy="208" rx="19" ry="10" fill="#fff" stroke="${INK}" stroke-width="5"/>` +
    `<ellipse cx="48" cy="164" rx="11" ry="25" fill="#f3f0ff" stroke="${INK}" stroke-width="5" transform="rotate(14 48 164)"/>` +
    `<g class="m-arm"><ellipse cx="154" cy="152" rx="11" ry="25" fill="#f3f0ff" stroke="${INK}" stroke-width="5" transform="rotate(-22 154 152)"/></g>` +
    `<path d="M58 48 50 8l42 24z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M142 48 150 8l-42 24z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="m60 38-3-18 17 10zM140 38l3-18-17 10z" fill="#ffb3d4"/>` +
    `<ellipse cx="100" cy="88" rx="64" ry="54" fill="#fff" stroke="${INK}" stroke-width="5"/>` +
    `<path d="M62 122Q100 148 138 122L134 142Q100 164 66 142z" fill="${accent}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>` +
    `<g class="m-eyes"><ellipse cx="76" cy="86" rx="8" ry="11" fill="${INK}"/><ellipse cx="124" cy="86" rx="8" ry="11" fill="${INK}"/>` +
    `<circle cx="79" cy="81" r="3" fill="#fff"/><circle cx="127" cy="81" r="3" fill="#fff"/></g>` +
    `<circle cx="58" cy="106" r="9" fill="#ff8fbf" opacity=".55"/><circle cx="142" cy="106" r="9" fill="#ff8fbf" opacity=".55"/>` +
    `<path d="m93 100h14l-7 8z" fill="#ff5fb7" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M100 108v4M100 112q-7 8-15 3M100 112q7 8 15 3" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` +
    `<path d="M52 98 28 92M52 106 26 108M148 98l24-6M148 106l26 2" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
    `<g class="m-zzz"><text x="150" y="40" font-size="26" font-weight="800" fill="${INK}">z</text><text x="168" y="22" font-size="20" font-weight="800" fill="${INK}">z</text></g>` +
    `</svg>`
  );
}

/** Crea la mascota. Se anima con mascotMood(el, 'waving' | 'jump' | 'cheer' | 'sleepy' | 'nod', ms). */
export function createMascot({ accent = '#ff8a1f', size = 140 } = {}) {
  const el = h('div', { class: 'mascot', style: { '--m': size + 'px' } });
  el.append(svgEl(catSvg(accent)));
  return el;
}

export function mascotMood(el, mood, ms = 1600) {
  if (!el) return;
  el.classList.remove('waving', 'jump', 'cheer', 'nod');
  void el.offsetWidth;
  if (mood === 'sleepy') {
    el.classList.add('sleepy');
    return;
  }
  el.classList.remove('sleepy');
  if (!mood || mood === 'idle') return;
  el.classList.add(mood);
  if (ms) setTimeout(() => el.classList.remove(mood), ms);
}

/**
 * El nombre en letras grandes de colores que brincan una tras otra. Sin nombre,
 * se muestran tres estrellas. Es la forma de "hablarle" sin usar voz.
 */
export function nameLetters(name, { accent = '#ff8a1f', cls = '' } = {}) {
  const clean = (name || '').trim().slice(0, 14);
  if (!clean) {
    return h(
      'div',
      { class: 'name-letters ' + cls, style: { '--n': 3 } },
      [0, 1, 2].map((i) => h('span', { class: 'nl nl-star', style: { '--i': i, color: PENCILS[(i * 3 + 2) % PENCILS.length].hex }, html: icon('star', 56) })),
    );
  }
  const palette = [accent, ...PENCILS.map((p) => p.hex).filter((c) => c !== accent && c !== '#4b4a6b')];
  const letters = [...clean];
  let k = 0;
  return h(
    'div',
    { class: 'name-letters ' + cls, role: 'img', 'aria-label': clean, style: { '--n': letters.length } },
    letters.map((ch, i) =>
      ch === ' '
        ? h('span', { class: 'nl-gap' })
        : h('span', { class: 'nl', style: { '--i': i, '--c': palette[k++ % palette.length] } }, ch.toLocaleUpperCase('es-MX')),
    ),
  );
}

export { colorHex };
