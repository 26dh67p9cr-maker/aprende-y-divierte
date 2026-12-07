import { MATERIALS } from './materiales.js';
import { SHAPE_PATHS } from '../../core/shapes.js';
import { drawMaterialTexture } from './textures.js';

export function drawInkStroke(ctx, stroke, scale) {
  const pts = stroke.pts;
  if (!pts?.length) return;
  const material = MATERIALS.find((m) => m.id === stroke.material) || MATERIALS[0];
  const width = Number.isFinite(stroke.size) ? stroke.size : material.width;
  const erase = material.id === 'borrador';
  ctx.save();
  ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
  ctx.globalAlpha = erase ? 1 : material.alpha;
  if (stroke.color === 'rainbow' && pts.length > 1) {
    const last = pts[pts.length - 1];
    const gradient = ctx.createLinearGradient(pts[0][0] * scale, pts[0][1] * scale, last[0] * scale, last[1] * scale);
    ['#ff4d6d', '#ff922b', '#ffd43b', '#51cf66', '#22b8cf', '#4dabf7', '#9775fa', '#f06595'].forEach((c, i) => gradient.addColorStop(i / 7, c));
    ctx.strokeStyle = gradient;
    ctx.fillStyle = '#f06595';
  } else {
    ctx.strokeStyle = stroke.color || '#343a40';
    ctx.fillStyle = stroke.color || '#343a40';
  }
  ctx.lineWidth = width * scale;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(material.dash ? material.dash.map((n) => n * scale) : []);
  if (material.texture === 'water') ctx.shadowBlur = 2.5 * scale;
  if (material.texture === 'pastel') ctx.shadowBlur = 4 * scale;
  if (pts.length === 1) {
    ctx.beginPath(); ctx.arc(pts[0][0] * scale, pts[0][1] * scale, (width * scale) / 2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(pts[0][0] * scale, pts[0][1] * scale);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * scale, pts[i][1] * scale);
    ctx.stroke();
    if (!erase) drawMaterialTexture(ctx, material, pts, scale, stroke.color || '#343a40', width);
    if (material.texture === 'sparkle') {
      ctx.setLineDash([]); ctx.globalAlpha = 0.9;
      for (let i = 0; i < pts.length; i += 3) { ctx.beginPath(); ctx.arc(pts[i][0] * scale, pts[i][1] * scale, Math.max(1.5, 2.4 * scale), 0, Math.PI * 2); ctx.fill(); }
    }
  }
  ctx.restore();
}

export function drawStamps(ctx, stamps, scale) {
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const stamp of stamps || []) {
    ctx.font = `${stamp.size * scale}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.fillText(stamp.glyph, stamp.x * scale, stamp.y * scale);
  }
  ctx.restore();
}

export function drawGuide(ctx, guide, scale, alpha = 0.3) {
  if (!guide?.parts || typeof Path2D === 'undefined') return;
  ctx.save(); ctx.globalAlpha = alpha;
  for (const part of guide.parts) {
    const path = SHAPE_PATHS[part.shape];
    if (!path) continue;
    ctx.save(); ctx.translate(part.x * scale, part.y * scale); ctx.rotate((part.rotation || 0) * Math.PI / 180);
    const size = (part.size || 70) * scale / 100; ctx.scale(size, size);
    const p = new Path2D(path); ctx.fillStyle = part.color || '#8fa2bb'; ctx.strokeStyle = '#7487a1'; ctx.lineWidth = 2.5; ctx.fill(p); ctx.stroke(p); ctx.restore();
  }
  ctx.restore();
}

export function guideMarkup(guide, opacity = 0.24) {
  if (!guide?.parts?.length) return '';
  const paths = guide.parts.map((part) => {
    const path = SHAPE_PATHS[part.shape]; if (!path) return '';
    const size = Math.max(12, Math.min(180, Number(part.size) || 60));
    const x = Number(part.x) || 0; const y = Number(part.y) || 0; const rotation = Number(part.rotation) || 0;
    const color = /^#[0-9a-f]{6}$/i.test(part.color || '') ? part.color : '#91a3bd';
    return `<path d="${path}" transform="translate(${x} ${y}) rotate(${rotation}) scale(${size / 100}) translate(-50 -50)" fill="${color}" fill-opacity="${opacity}" stroke="#7487a1" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" class="co-guide-svg" aria-hidden="true">${paths}</svg>`;
}
