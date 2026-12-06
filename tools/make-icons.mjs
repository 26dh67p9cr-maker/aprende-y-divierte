// Genera los íconos PNG de la app (192, 512 y "maskable") sin ninguna dependencia:
// dibuja la gatita con formas simples, suaviza los bordes y escribe el PNG a mano.
// Uso: node tools/make-icons.mjs

import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const OUT = join(fileURLToPath(new URL('..', import.meta.url)), 'assets/icons');
mkdirSync(OUT, { recursive: true });

const hex = (h, a = 1) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];
const INK = hex('#2b2350');
const WHITE = hex('#ffffff');
const PINK = hex('#ff8fbf');
const NOSE = hex('#ff5fb7');

const distSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};
const inTri = (px, py, [a, b, c]) => {
  const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const d1 = s([px, py], a, b);
  const d2 = s([px, py], b, c);
  const d3 = s([px, py], c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const tri = (pts, color, grow = 0) => ({
  color,
  test: (x, y) => inTri(x, y, pts) || (grow > 0 && pts.some((p, i) => distSeg(x, y, p[0], p[1], pts[(i + 1) % 3][0], pts[(i + 1) % 3][1]) < grow)),
});
const ell = (cx, cy, rx, ry, color, grow = 0) => ({ color, test: (x, y) => ((x - cx) / (rx + grow)) ** 2 + ((y - cy) / (ry + grow)) ** 2 <= 1 });
const line = (ax, ay, bx, by, w, color) => ({ color, test: (x, y) => distSeg(x, y, ax, ay, bx, by) < w / 2 });
const mirror = (pts) => pts.map(([x, y]) => [1 - x, y]);

function scene() {
  const earL = [[0.22, 0.2], [0.45, 0.35], [0.19, 0.5]];
  const innerL = [[0.255, 0.28], [0.385, 0.36], [0.245, 0.43]];
  const star = (cx, cy, r) => ({ color: hex('#fff3a8'), test: (x, y) => Math.hypot(x - cx, y - cy) < r });
  return [
    star(0.14, 0.14, 0.022),
    star(0.88, 0.2, 0.03),
    star(0.1, 0.8, 0.026),
    star(0.9, 0.78, 0.02),
    tri(earL, INK, 0.022),
    tri(mirror(earL), INK, 0.022),
    ell(0.5, 0.58, 0.31, 0.27, INK, 0.022),
    tri(earL, WHITE),
    tri(mirror(earL), WHITE),
    ell(0.5, 0.58, 0.31, 0.27, WHITE),
    tri(innerL, PINK),
    tri(mirror(innerL), PINK),
    ell(0.31, 0.65, 0.05, 0.04, hex('#ff8fbf', 0.7)),
    ell(0.69, 0.65, 0.05, 0.04, hex('#ff8fbf', 0.7)),
    ell(0.385, 0.56, 0.036, 0.052, INK),
    ell(0.615, 0.56, 0.036, 0.052, INK),
    ell(0.395, 0.54, 0.012, 0.016, WHITE),
    ell(0.625, 0.54, 0.012, 0.016, WHITE),
    tri([[0.465, 0.625], [0.535, 0.625], [0.5, 0.662]], NOSE),
    line(0.5, 0.662, 0.5, 0.69, 0.014, INK),
    line(0.5, 0.69, 0.478, 0.713, 0.014, INK),
    line(0.478, 0.713, 0.45, 0.702, 0.014, INK),
    line(0.5, 0.69, 0.522, 0.713, 0.014, INK),
    line(0.522, 0.713, 0.55, 0.702, 0.014, INK),
    line(0.27, 0.62, 0.15, 0.6, 0.012, INK),
    line(0.27, 0.65, 0.14, 0.66, 0.012, INK),
    line(0.73, 0.62, 0.85, 0.6, 0.012, INK),
    line(0.73, 0.65, 0.86, 0.66, 0.012, INK),
  ];
}

function render(size, { maskable }) {
  const shapes = scene();
  const SS = 3;
  const scale = maskable ? 0.74 : 0.96;
  const data = Buffer.alloc(size * size * 4);
  const corner = 0.2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const ux = (px + (sx + 0.5) / SS) / size;
          const uy = (py + (sy + 0.5) / SS) / size;
          // fondo: cuadrado redondeado (o completo si es maskable) con degradado
          let inside = true;
          if (!maskable) {
            const qx = Math.max(Math.abs(ux - 0.5) - (0.5 - corner), 0);
            const qy = Math.max(Math.abs(uy - 0.5) - (0.5 - corner), 0);
            inside = Math.hypot(qx, qy) <= corner;
          }
          if (!inside) continue;
          const t = uy;
          let col = [255 - 0 * t, 210 - 72 * t, 63 - 32 * t, 1];
          const cx = (ux - 0.5) / scale + 0.5;
          const cy = (uy - 0.5) / scale + 0.5;
          for (const s of shapes) {
            if (s.test(cx, cy)) {
              const al = s.color[3];
              col = [col[0] * (1 - al) + s.color[0] * al, col[1] * (1 - al) + s.color[1] * al, col[2] * (1 - al) + s.color[2] * al, 1];
            }
          }
          r += col[0];
          g += col[1];
          b += col[2];
          a += 1;
        }
      }
      const n = SS * SS;
      const o = (py * size + px) * 4;
      data[o] = a ? Math.round(r / a) : 0;
      data[o + 1] = a ? Math.round(g / a) : 0;
      data[o + 2] = a ? Math.round(b / a) : 0;
      data[o + 3] = Math.round((a / n) * 255);
    }
  }
  return data;
}

// ---------- PNG ----------
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true]]) {
  writeFileSync(join(OUT, name), png(size, render(size, { maskable })));
  console.log('listo', name);
}
