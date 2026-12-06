// Estrellas y pegatinas. Sólo se suma: nunca hay puntajes negativos ni se pierde nada.
import { storage } from './storage.js';
import { telemetry } from './telemetry.js';
import { SHAPE_KINDS } from './shapes.js';
import { PENCILS } from './palette.js';

export const STARS_PER_STICKER = 8;
export const TOTAL_STICKERS = 30;

const listeners = new Set();
export const onRewards = (fn) => (listeners.add(fn), () => listeners.delete(fn));

/** La pegatina número i: una figura de un color. */
export function stickerAt(i) {
  return { shape: SHAPE_KINDS[i % SHAPE_KINDS.length], color: PENCILS[(i * 3 + 2) % PENCILS.length].hex };
}

export function progress() {
  const stars = storage.get('rewards').stars;
  return {
    stars,
    inCycle: stars % STARS_PER_STICKER,
    perSticker: STARS_PER_STICKER,
    stickers: Math.min(TOTAL_STICKERS, Math.floor(stars / STARS_PER_STICKER)),
  };
}

export function addStars(n = 1) {
  const r = storage.get('rewards');
  const before = Math.floor(r.stars / STARS_PER_STICKER);
  r.stars += n;
  const after = Math.floor(r.stars / STARS_PER_STICKER);
  storage.save('rewards');
  telemetry.track('reward', { stars: n });
  const newStickers = [];
  for (let i = before; i < after && i < TOTAL_STICKERS; i++) newStickers.push(i);
  const p = progress();
  listeners.forEach((fn) => fn({ ...p, newStickers }));
  return { ...p, newStickers };
}
