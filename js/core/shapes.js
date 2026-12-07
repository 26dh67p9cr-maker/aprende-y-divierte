// Figuras geométricas dibujadas en una caja de 100 x 100. Las usan "Formas y colores"
// y el álbum de pegatinas.

function starPath() {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 46 : 20;
    const a = (-90 + i * 36) * (Math.PI / 180);
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)} ${(52 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

export const SHAPE_PATHS = {
  circulo: 'M6 50a44 44 0 1 0 88 0a44 44 0 1 0 -88 0Z',
  cuadrado: 'M18 8H82Q92 8 92 18V82Q92 92 82 92H18Q8 92 8 82V18Q8 8 18 8Z',
  triangulo: 'M50 8L94 88H6Z',
  estrella: starPath(),
  corazon: 'M50 90C8 60 4 28 26 17C40 11 50 22 50 30C50 22 60 11 74 17C96 28 92 60 50 90Z',
  rombo: 'M50 5L95 50L50 95L5 50Z',
  rectangulo: 'M12 22H88V78H12Z',
  trapecio: 'M30 15H70L94 86H6Z',
  ovalo: 'M50 12C73 12 91 29 91 50S73 88 50 88 9 71 9 50 27 12 50 12Z',
};

export const SHAPE_KINDS = Object.keys(SHAPE_PATHS);

/** Devuelve un <svg> como texto. */
export function shapeSvg(kind, { fill = '#ccc', stroke = '#2b2350', strokeWidth = 4, dash = false, size = 100, opacity = 1 } = {}) {
  const d = SHAPE_PATHS[kind] || SHAPE_PATHS.circulo;
  return (
    `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">` +
    `<path d="${d}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${strokeWidth}" ` +
    `stroke-linejoin="round" ${dash ? 'stroke-dasharray="7 7"' : ''}/></svg>`
  );
}
