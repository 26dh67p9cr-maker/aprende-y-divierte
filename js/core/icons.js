// Íconos propios (SVG en línea). Los de interfaz heredan el color del texto (currentColor).

const P = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h5v-6h3v6h5V10"/>',
  next: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  back: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  undo: '<path d="m9 14-5-5 5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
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
    '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M21 18q0-7 7-7h44l14 14v55q0 7-7 7H28q-7 0-7-7z" fill="#fff" stroke="#424477" stroke-width="3.5" stroke-linejoin="round"/><path d="M71 11v17h15" fill="#e8edff" stroke="#424477" stroke-width="3.5" stroke-linejoin="round"/><circle cx="39" cy="43" r="9" fill="#ff6b70"/><circle cx="65" cy="43" r="9" fill="#ffc84a"/><circle cx="39" cy="66" r="9" fill="#53b8f5"/><circle cx="65" cy="66" r="9" fill="#50c997"/><path d="m70 83 17-35q2-4 5-2l4 2q3 2 1 5L79 88l-10 5z" fill="#ff906e" stroke="#424477" stroke-width="3.5" stroke-linejoin="round"/><path d="m70 83 9 5-10 5z" fill="#f5d1a7"/></svg>',
  burbujas:
    '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="39" cy="58" r="28" fill="#8edcff" stroke="#fff" stroke-width="5"/><circle cx="39" cy="58" r="28" fill="none" stroke="#489fcf" stroke-width="2.5"/><path d="M23 48q4-10 14-11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="69" cy="31" r="17" fill="#ffb8dc" stroke="#fff" stroke-width="4"/><circle cx="69" cy="31" r="17" fill="none" stroke="#dc81b2" stroke-width="2.5"/><path d="M61 24q3-5 8-5" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><circle cx="76" cy="74" r="12" fill="#ffe18b" stroke="#fff" stroke-width="4"/><path d="m17 22 3-7 3 7 7 3-7 3-3 7-3-7-7-3zM84 48l2-5 2 5 5 2-5 2-2 5-2-5-5-2z" fill="#fff"/></svg>',
  formas:
    '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="m28 13 23 39H5z" fill="#ff956f" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="m28 13 23 39H5z" fill="none" stroke="#e8785b" stroke-width="2.5" stroke-linejoin="round"/><rect x="55" y="13" width="34" height="34" rx="10" fill="#72c7f5" stroke="#fff" stroke-width="4"/><rect x="55" y="13" width="34" height="34" rx="10" fill="none" stroke="#499bcc" stroke-width="2.5"/><circle cx="29" cy="76" r="18" fill="#68d0a1" stroke="#fff" stroke-width="4"/><circle cx="29" cy="76" r="18" fill="none" stroke="#42ae7e" stroke-width="2.5"/><path d="m72 58 5 10 11 1.5-8 7.5 2 11-10-5.5-10 5.5 2-11-8-7.5 11-1.5z" fill="#ffd15c" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/></svg>',
  cuenta:
    '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M23 39 18 12l25 20M77 39l5-27-25 20" fill="#f9d8b8" stroke="#424477" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 28 24 18l11 9M73 28l3-10-11 9" fill="#f5a6a6"/><path d="M50 22c-20 0-34 14-34 34 0 20 14 31 34 31s34-11 34-31c0-20-14-34-34-34" fill="#fff4df" stroke="#424477" stroke-width="3.5"/><path d="M23 48q3-17 18-21M77 48Q74 31 59 27" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><ellipse cx="39" cy="53" rx="4" ry="5.5" fill="#424477"/><ellipse cx="61" cy="53" rx="4" ry="5.5" fill="#424477"/><circle cx="40" cy="51" r="1.5" fill="#fff"/><circle cx="62" cy="51" r="1.5" fill="#fff"/><path d="m46 61 4-3 4 3-4 4z" fill="#f07e9e"/><path d="M50 65q-5 7-10 2M50 65q5 7 10 2" fill="none" stroke="#424477" stroke-width="2.5" stroke-linecap="round"/><circle cx="29" cy="64" r="5" fill="#ffb0ad" opacity=".7"/><circle cx="71" cy="64" r="5" fill="#ffb0ad" opacity=".7"/><circle cx="37" cy="91" r="6" fill="#ff777d"/><circle cx="50" cy="93" r="6" fill="#ffc84a"/><circle cx="63" cy="91" r="6" fill="#56baf0"/></svg>',
  geometria:
    '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="29" cy="66" r="22" fill="#57c99a" stroke="#fff" stroke-width="4"/><path d="m51 16 27 45H24z" fill="#ff986d" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><rect x="57" y="58" width="30" height="27" rx="7" fill="#72baf1" stroke="#fff" stroke-width="4"/><path d="m13 15 4-8 4 8 8 4-8 4-4 8-4-8-8-4z" fill="#ffd15c"/></svg>',
  laboratorio:
    '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M40 12h20v7l-5 8v18l24 34q7 11-7 11H28q-14 0-7-11l24-34V27l-5-8z" fill="#fff" stroke="#424477" stroke-width="4" stroke-linejoin="round"/><path d="M31 68h38l11 15q4 7-8 7H28q-12 0-8-7z" fill="#7dcdf4"/><circle cx="38" cy="70" r="5" fill="#ff6b70"/><circle cx="53" cy="76" r="6" fill="#ffd15c"/><circle cx="64" cy="68" r="4" fill="#50c997"/><path d="M40 39h20" stroke="#7562d6" stroke-width="5" stroke-linecap="round"/></svg>',
  generico:
    '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="39" fill="#ffe08a"/><path d="m50 25 8 17 19 3-14 13 3 19-16-9-17 9 4-19-14-13 19-3z" fill="#ff956f" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>',
};
