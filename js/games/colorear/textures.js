import { PAPER_TYPES } from './materiales.js';

const paperCache = new Map();
const PAPER_SIZE = 192;
const paperById = (id) => PAPER_TYPES.find((paper) => paper.id === id) || PAPER_TYPES[0];

function random(seed) {
  let state = seed >>> 0;
  return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function makeCanvas(size) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(size, size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

function dataUrl(canvas) {
  if (canvas.toDataURL) return Promise.resolve(canvas.toDataURL('image/png'));
  return canvas.convertToBlob({ type: 'image/png' }).then((blob) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  }));
}

/** Baldosa procedural pequeña; se genera una vez y se reutiliza en el lienzo y miniaturas. */
export function paperTexture(id) {
  if (paperCache.has(id)) return paperCache.get(id);
  const task = (async () => {
    const paper = paperById(id);
    const canvas = makeCanvas(PAPER_SIZE);
    const ctx = canvas.getContext('2d');
    const rnd = random(PAPER_TYPES.indexOf(paper) + 19);
    ctx.clearRect(0, 0, PAPER_SIZE, PAPER_SIZE);
    if (paper.grain === 'woven') {
      ctx.strokeStyle = 'rgba(115,94,65,.07)';
      ctx.lineWidth = 1;
      for (let i = 0; i < PAPER_SIZE; i += 5) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, PAPER_SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(PAPER_SIZE, i); ctx.stroke();
      }
    } else {
      const count = paper.grain === 'rough' ? 850 : paper.grain === 'fiber' ? 340 : paper.grain === 'speckle' ? 170 : 240;
      for (let i = 0; i < count; i++) {
        const x = rnd() * PAPER_SIZE;
        const y = rnd() * PAPER_SIZE;
        const dark = rnd() > 0.5;
        ctx.fillStyle = dark ? 'rgba(96,78,54,.09)' : 'rgba(255,255,255,.52)';
        if (paper.grain === 'fiber') {
          ctx.fillRect(x, y, 1 + rnd() * 22, 0.5 + rnd());
        } else if (paper.grain === 'rough') {
          ctx.beginPath(); ctx.ellipse(x, y, 0.7 + rnd() * 2.5, 0.7 + rnd() * 1.8, rnd() * 3, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillRect(x, y, 0.7 + rnd() * 1.3, 0.7 + rnd() * 1.3);
        }
      }
    }
    return dataUrl(canvas);
  })();
  paperCache.set(id, task);
  return task;
}

/** Añade la textura física de cada punta sin imágenes ni servicios externos. */
export function drawMaterialTexture(ctx, material, pts, k, color, width) {
  if (pts.length < 2 || !['graphite', 'wax', 'water', 'pastel', 'sponge', 'hatch'].includes(material.texture)) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  if (material.texture === 'graphite') {
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = Math.max(0.7, width * k * 0.16);
    ctx.setLineDash([1.5 * k, 3 * k]);
    trace(ctx, pts, k); ctx.stroke();
  } else if (material.texture === 'wax') {
    ctx.globalAlpha = 0.15;
    ctx.lineWidth = Math.max(0.8, width * k * 0.22);
    ctx.setLineDash([3 * k, 4 * k]);
    trace(ctx, pts, k); ctx.stroke();
  } else if (material.texture === 'water') {
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = width * k * 0.74;
    trace(ctx, pts, k); ctx.stroke();
  } else if (material.texture === 'pastel') {
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = width * k * 0.62;
    ctx.setLineDash([2 * k, 3.5 * k]);
    trace(ctx, pts, k); ctx.stroke();
  } else if (material.texture === 'sponge') {
    ctx.globalAlpha = 0.36;
    const gap = Math.max(4, width * 0.23);
    for (let i = 0; i < pts.length; i++) {
      for (let n = 0; n < 3; n++) {
        const a = ((i * 13 + n * 17) % 61) * Math.PI / 30;
        const r = ((i * 7 + n * 11) % 29) / 29 * width * 0.36;
        ctx.beginPath(); ctx.arc((pts[i][0] + Math.cos(a) * r) * k, (pts[i][1] + Math.sin(a) * r) * k, gap * k * 0.14, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else {
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(0.8, k * 1.4);
    const gap = Math.max(5, width * 0.42);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i];
      const dx = x1 - x0; const dy = y1 - y0; const len = Math.hypot(dx, dy);
      if (len < 0.1) continue;
      const nx = -dy / len; const ny = dx / len;
      const count = Math.max(1, Math.floor(len / gap));
      for (let j = 0; j <= count; j++) {
        const t = j / count; const x = (x0 + dx * t) * k; const y = (y0 + dy * t) * k;
        const span = width * k * 0.38;
        ctx.beginPath(); ctx.moveTo(x - nx * span, y - ny * span); ctx.lineTo(x + nx * span, y + ny * span); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function trace(ctx, pts, k) {
  ctx.beginPath(); ctx.moveTo(pts[0][0] * k, pts[0][1] * k);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * k, pts[i][1] * k);
}
