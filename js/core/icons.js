// Íconos propios (SVG en línea). Los de interfaz heredan el color del texto (currentColor).

const P = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h5v-6h3v6h5V10"/>',
  next: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  back: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  undo: '<path d="m9 14-5-5 5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
  save: '<path d="M5 3h12l3 3v15H5z"/><path d="M8 3v6h8V3"/><path d="M8 21v-7h8v7"/>',
  soundOn: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 0 1 0 6"/><path d="M19 6.5a8 8 0 0 1 0 11"/>',
  soundOff: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="m17 9 5 6M22 9l-5 6"/>',
  gallery: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  brush: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="m14 6 4 4"/>',
  bucket: '<path d="m5 11 7-7 7 7-7 7z"/><path d="M19 15c1 1.5 2 2.7 2 4a2 2 0 0 1-4 0c0-1.3 1-2.5 2-4z"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
};
const FILLED = {
  star: '<path d="m12 2.5 2.9 6.2 6.6.8-4.9 4.6 1.3 6.6-5.9-3.3-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z"/>',
  play: '<path d="M7 4.5v15l13-7.5z"/>',
};

export function icon(name, size = 40) {
  const filled = name in FILLED;
  const body = filled ? FILLED[name] : P[name] || '';
  return (
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" ` +
    (filled
      ? 'fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">'
      : 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">') +
    body +
    '</svg>'
  );
}

// Ilustraciones de las tarjetas del menú (100 x 100, a todo color).
export const GAME_ICONS = {
  colorear:
    '<svg viewBox="0 0 100 100"><rect x="10" y="12" width="80" height="76" rx="20" fill="#fff" stroke="#2b2350" stroke-width="5"/>' +
    '<circle cx="34" cy="38" r="11" fill="#ff3b4e"/><circle cx="62" cy="34" r="11" fill="#ffd91a"/>' +
    '<circle cx="30" cy="66" r="11" fill="#35a7ff"/><circle cx="60" cy="64" r="11" fill="#3fcf4f"/>' +
    '<path d="M72 80 88 48l8 5-16 32z" fill="#ff8a1f" stroke="#2b2350" stroke-width="4" stroke-linejoin="round"/></svg>',
  burbujas:
    '<svg viewBox="0 0 100 100"><circle cx="36" cy="60" r="28" fill="#aee4ff" stroke="#2b2350" stroke-width="5"/>' +
    '<circle cx="70" cy="34" r="19" fill="#ffc6e8" stroke="#2b2350" stroke-width="5"/>' +
    '<circle cx="76" cy="76" r="12" fill="#fff0a0" stroke="#2b2350" stroke-width="5"/>' +
    '<path d="M24 50a14 14 0 0 1 10-10" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>',
  formas:
    '<svg viewBox="0 0 100 100"><path d="M30 12 52 50H8z" fill="#ff8a1f" stroke="#2b2350" stroke-width="5" stroke-linejoin="round"/>' +
    '<rect x="54" y="14" width="34" height="34" rx="6" fill="#35a7ff" stroke="#2b2350" stroke-width="5"/>' +
    '<circle cx="30" cy="74" r="19" fill="#3fcf4f" stroke="#2b2350" stroke-width="5"/>' +
    '<path d="m72 58 5.5 11.5 12.5 1.5-9 8.5 2.3 12.5L72 85.5 60.7 92l2.3-12.5-9-8.5 12.5-1.5z" fill="#ffd91a" stroke="#2b2350" stroke-width="4" stroke-linejoin="round"/></svg>',
  cuenta:
    '<svg viewBox="0 0 100 100"><path d="M18 40 14 12l22 14zM82 40 86 12 64 26z" fill="#fff" stroke="#2b2350" stroke-width="5" stroke-linejoin="round"/>' +
    '<ellipse cx="50" cy="50" rx="38" ry="32" fill="#fff" stroke="#2b2350" stroke-width="5"/>' +
    '<circle cx="36" cy="46" r="5" fill="#2b2350"/><circle cx="64" cy="46" r="5" fill="#2b2350"/>' +
    '<path d="m46 56h8l-4 5z" fill="#ff5fb7"/>' +
    '<circle cx="30" cy="86" r="7" fill="#ff3b4e"/><circle cx="50" cy="86" r="7" fill="#ffd91a"/><circle cx="70" cy="86" r="7" fill="#35a7ff"/></svg>',
  generico:
    '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="#ffd91a" stroke="#2b2350" stroke-width="5"/>' +
    '<path d="m50 28 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#ff8a1f" stroke="#2b2350" stroke-width="3" stroke-linejoin="round"/></svg>',
};
