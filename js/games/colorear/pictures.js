// Siluetas para colorear. Cada dibujo es una lista de REGIONES en orden de atrás hacia adelante
// (como en un dibujo vectorial: las de adelante tapan a las de atrás) y unas cuantas líneas
// de detalle que no se rellenan. Todo en una caja de 400 x 400.
//
//   fills: [{ id, d }]            regiones que se pintan al tocarlas
//          { d, fixed: '#color' } detalles que ya vienen pintados (ojos, nariz...)
//   lines: ['M...']               trazos de adorno (bigotes, boca...)

const f = (n) => Math.round(n * 10) / 10;

/** Elipse (con giro opcional en grados) como trazo cerrado. */
const ell = (cx, cy, rx, ry, rot = 0) => {
  const a = (rot * Math.PI) / 180;
  const dx = rx * Math.cos(a);
  const dy = rx * Math.sin(a);
  const [x1, y1, x2, y2] = [f(cx - dx), f(cy - dy), f(cx + dx), f(cy + dy)];
  return `M${x1} ${y1}A${rx} ${ry} ${rot} 1 0 ${x2} ${y2}A${rx} ${ry} ${rot} 1 0 ${x1} ${y1}Z`;
};
const circ = (cx, cy, r) => ell(cx, cy, r, r);
const poly = (...pts) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
const rrect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const INK = '#2b2350';
const fixed = (d, color = INK) => ({ d, fixed: color });
const mirrorX = (pts) => pts.map(([x, y]) => [400 - x, y]);

function gato() {
  return {
    id: 'gato',
    fills: [
      { d: 'M282 372C352 372 384 304 352 252C340 232 316 244 330 266C348 296 324 330 280 330Z' }, // cola
      { d: poly([106, 44], [198, 108], [104, 170]) },
      { d: poly([294, 44], [202, 108], [296, 170]) },
      { d: poly([124, 78], [170, 108], [122, 140]) },
      { d: poly(...mirrorX([[124, 78], [170, 108], [122, 140]])) },
      { d: 'M104 398C88 310 128 246 200 246C272 246 312 310 296 398Z' }, // cuerpo
      { d: ell(200, 332, 44, 58) }, // barriga
      { d: ell(152, 382, 34, 15) },
      { d: ell(248, 382, 34, 15) },
      { d: ell(200, 172, 96, 86) }, // cabeza
      { d: ell(200, 206, 40, 28) }, // hocico
      fixed(poly([188, 192], [212, 192], [200, 206])),
      fixed(ell(160, 160, 12, 17)),
      fixed(ell(240, 160, 12, 17)),
      fixed(circ(164, 153, 4.5), '#fff'),
      fixed(circ(244, 153, 4.5), '#fff'),
    ],
    lines: ['M200 206V218M200 218Q186 234 170 224M200 218Q214 234 230 224', 'M150 198L96 186M150 210L94 216M250 198L304 186M250 210L306 216'],
  };
}

function perro() {
  return {
    id: 'perro',
    fills: [
      { d: ell(318, 290, 16, 44, 28) }, // cola
      { d: ell(104, 170, 36, 68, 12) }, // orejas caídas
      { d: ell(296, 170, 36, 68, -12) },
      { d: 'M108 398C92 312 130 252 200 252C270 252 308 312 292 398Z' }, // cuerpo
      { d: ell(158, 382, 32, 15) },
      { d: ell(242, 382, 32, 15) },
      { d: 'M118 240Q200 278 282 240L286 262Q200 300 114 262Z' }, // collar
      { d: ell(200, 160, 92, 84) }, // cabeza
      { d: ell(242, 136, 34, 42, 15) }, // mancha
      { d: ell(200, 198, 44, 32) }, // hocico
      { d: 'M186 216Q200 256 214 216Z' }, // lengua
      fixed(ell(200, 182, 17, 12)),
      fixed(circ(160, 146, 11)),
      fixed(circ(242, 146, 11)),
      fixed(circ(163, 142, 4), '#fff'),
      fixed(circ(245, 142, 4), '#fff'),
    ],
    lines: ['M200 194V210M166 210Q184 230 200 216Q216 230 234 210', 'M118 120Q130 106 146 112M282 120Q270 106 254 112'],
  };
}

function conejo() {
  return {
    id: 'conejo',
    fills: [
      { d: ell(158, 94, 32, 86, -8) },
      { d: ell(242, 94, 32, 86, 8) },
      { d: ell(158, 98, 15, 60, -8) },
      { d: ell(242, 98, 15, 60, 8) },
      { d: circ(300, 362, 22) }, // colita
      { d: 'M112 398C98 332 130 292 200 292C270 292 302 332 288 398Z' },
      { d: ell(200, 352, 42, 40) },
      { d: ell(152, 386, 32, 14) },
      { d: ell(248, 386, 32, 14) },
      { d: ell(200, 232, 86, 78) }, // cabeza
      { d: ell(142, 256, 18, 13) },
      { d: ell(258, 256, 18, 13) },
      fixed(circ(166, 218, 10)),
      fixed(circ(234, 218, 10)),
      fixed(circ(169, 214, 3.5), '#fff'),
      fixed(circ(237, 214, 3.5), '#fff'),
      fixed(ell(200, 242, 12, 8)),
      { d: rrect(187, 258, 26, 28, 7) }, // diente
    ],
    lines: ['M200 250V260M200 260Q188 272 176 264M200 260Q212 272 224 264', 'M150 248L100 238M150 258L98 264M250 248L300 238M250 258L302 264'],
  };
}

function pez() {
  return {
    id: 'pez',
    fills: [
      { d: 'M270 200L372 122Q346 200 372 278Z' }, // cola
      { d: 'M116 142Q140 66 200 72Q206 108 228 140Z' }, // aleta de arriba
      { d: 'M150 262Q170 320 216 314Q222 290 232 262Z' },
      { d: ell(170, 200, 118, 74) }, // cuerpo
      { d: ell(150, 200, 20, 56) },
      { d: ell(206, 200, 17, 50) },
      { d: ell(176, 238, 28, 13, 18) }, // aleta lateral
      { d: circ(46, 120, 12) },
      { d: circ(74, 84, 17) },
      { d: circ(32, 72, 9) },
      fixed(circ(104, 184, 11)),
      fixed(circ(108, 180, 4), '#fff'),
    ],
    lines: ['M58 206Q76 220 94 212', 'M124 150Q108 200 124 250'],
  };
}

function mariposa() {
  return {
    id: 'mariposa',
    fills: [
      { d: 'M188 188C130 40 30 56 44 140C52 184 130 204 188 196Z' },
      { d: 'M188 204C120 206 64 244 84 316C104 366 182 310 192 214Z' },
      { d: 'M212 188C270 40 370 56 356 140C348 184 270 204 212 196Z' },
      { d: 'M212 204C280 206 336 244 316 316C296 366 218 310 208 214Z' },
      { d: circ(100, 118, 22) },
      { d: circ(300, 118, 22) },
      { d: circ(124, 282, 17) },
      { d: circ(276, 282, 17) },
      { d: ell(200, 242, 15, 82) },
      { d: circ(200, 144, 19) },
      fixed(circ(148, 66, 6)),
      fixed(circ(252, 66, 6)),
      fixed(circ(194, 141, 3.5)),
      fixed(circ(206, 141, 3.5)),
    ],
    lines: ['M192 128Q176 86 148 66M208 128Q224 86 252 66', 'M193 151Q200 158 207 151'],
  };
}

function casa() {
  return {
    id: 'casa',
    fills: [
      { d: poly([0, 366], [400, 366], [400, 400], [0, 400]) }, // pasto
      { d: circ(70, 68, 32) }, // sol
      { d: poly([256, 138], [256, 70], [296, 70], [296, 172]) }, // chimenea
      { d: poly([88, 200], [312, 200], [312, 370], [88, 370]) }, // pared
      { d: poly([62, 206], [200, 92], [338, 206]) }, // techo
      { d: circ(200, 168, 18) },
      { d: 'M168 370V288Q200 258 232 288V370Z' }, // puerta
      { d: rrect(108, 228, 48, 48, 4) },
      { d: rrect(244, 228, 48, 48, 4) },
      fixed(circ(218, 330, 5)),
    ],
    lines: ['M132 228V276M108 252H156M268 228V276M244 252H292', 'M70 20V8M70 116V128M22 68H10M118 68H130M36 34L27 25M104 34L113 25M36 102L27 111M104 102L113 111'],
  };
}

function flor() {
  const petals = [0, 60, 120, 180, 240, 300].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return { d: ell(200 + Math.cos(a) * 74, 160 + Math.sin(a) * 74, 54, 30, deg) };
  });
  return {
    id: 'flor',
    fills: [
      { d: poly([0, 376], [400, 376], [400, 400], [0, 400]) }, // pasto
      { d: circ(338, 66, 28) }, // sol
      { d: 'M190 200Q182 300 192 380H208Q218 300 210 200Z' }, // tallo
      { d: ell(163, 322, 40, 15, -32) }, // hojas
      { d: ell(238, 292, 40, 15, 32) },
      ...petals,
      { d: circ(200, 160, 38) },
    ],
    lines: ['M338 20V10M338 112V122M292 66H282M384 66H394'],
  };
}

function estrella() {
  const C = [200, 215];
  const R = 170;
  const r = 68;
  const P = (rad, deg) => [C[0] + rad * Math.cos((deg * Math.PI) / 180), C[1] + rad * Math.sin((deg * Math.PI) / 180)];
  const O = (k) => P(R, -90 + 72 * k);
  const I = (k) => P(r, -54 + 72 * k);
  const tips = [0, 1, 2, 3, 4].map((k) => ({ d: poly(I(k - 1 < 0 ? 4 : k - 1), O(k), I(k)) }));
  return {
    id: 'estrella',
    fills: [
      ...tips,
      { d: poly(I(0), I(1), I(2), I(3), I(4)) },
      { d: circ(54, 70, 14) },
      { d: circ(348, 88, 10) },
      { d: circ(346, 332, 16) },
      { d: circ(48, 324, 11) },
      fixed(circ(180, 202, 7)),
      fixed(circ(220, 202, 7)),
    ],
    lines: ['M176 228Q200 252 224 228'],
  };
}

function carro() {
  return {
    id: 'carro',
    fills: [
      { d: poly([0, 344], [400, 344], [400, 400], [0, 400]) }, // camino
      { d: circ(60, 64, 26) }, // sol
      { d: poly([120, 210], [160, 136], [272, 136], [318, 210]) }, // cabina
      { d: poly([138, 204], [170, 150], [200, 150], [200, 204]) },
      { d: poly([214, 204], [214, 150], [258, 150], [298, 204]) },
      { d: rrect(28, 206, 344, 96, 28) }, // carrocería
      { d: circ(108, 304, 40) },
      { d: circ(108, 304, 16) },
      { d: circ(292, 304, 40) },
      { d: circ(292, 304, 16) },
      { d: circ(350, 240, 13) }, // faro
      { d: rrect(30, 228, 12, 26, 4) },
    ],
    lines: ['M206 214V292M224 240H250', 'M60 20V8M60 112V124M12 64H0M108 64H120'],
  };
}

const ORIGINAL_PICTURES = [gato(), perro(), conejo(), pez(), mariposa(), casa(), flor(), carro(), estrella()].map((p) => {
  let n = 0;
  return { ...p, fills: p.fills.map((fl) => (fl.fixed ? fl : { ...fl, id: `${p.id}-${n++}` })), regions: p.fills.filter((fl) => !fl.fixed).length };
});

const NEW_DRAWINGS = [
  ['amigo-azul-helado', 'Amigo azul con helado'], ['perrito-regalo', 'Perrito entre regalos'], ['hada-flores', 'Hada de flores'],
  ['princesa-fantasia', 'Princesa fantástica'], ['grupo-aventura', 'Amigas de aventura'], ['heroina-fantasia', 'Heroína fantástica'],
  ['heroina-estrellas', 'Heroína de estrellas'], ['amigo-azul-espacio', 'Amigo azul en el espacio'], ['ratoncita-flores', 'Ratoncita de flores'],
  ['unicornio-luna', 'Unicornio bajo la luna'], ['mariposa-jardin', 'Mariposa en el jardín'], ['helados-felices', 'Helados felices'],
  ['gatitos-apilados', 'Torre de gatitos'], ['unicornio-flores', 'Unicornio de flores'], ['gatita-flores', 'Gatita entre flores'],
  ['amigos-hawai', 'Amigos de la isla'],
].map(([id, name]) => ({ id, name, image: new URL(`../../../assets/games/colorear/nuevos/${id}.jpg`, import.meta.url).href, fills: [], lines: [], regions: 0 }));

export const PICTURES = [...ORIGINAL_PICTURES, ...NEW_DRAWINGS];
export const pictureById = (id) => PICTURES.find((p) => p.id === id) || PICTURES[0];
