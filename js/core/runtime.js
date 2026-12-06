// Objetos compartidos que se crean una vez al arrancar: reloj de confianza, motor de límites
// y dificultad adaptativa. Así las pantallas no tienen que pasárselos unas a otras.

import { storage } from './storage.js';
import { createClock, createEngine, pruneUsage } from './limits.js';
import { createDifficulty } from './difficulty.js';
import { telemetry } from './telemetry.js';
import { ageYears } from './util.js';
import { colorHex } from './palette.js';

export const rt = { clock: null, engine: null, difficulty: null };

let saveTimer = null;
export function persistSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistNow();
  }, 4000);
}
export function persistNow() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!rt.clock) return;
  storage.save('usage');
  storage.set('clock', rt.clock.state());
}

export function initRuntime(handlers = {}) {
  rt.clock = createClock({ state: storage.get('clock') });
  telemetry.setClock(() => rt.clock.now());
  pruneUsage(storage.get('usage'), rt.clock.now());
  rt.engine = createEngine({
    clock: rt.clock,
    getLimits: () => storage.get('limits'),
    getUsage: () => storage.get('usage'),
    onDirty: persistSoon,
    handlers,
  });
  rt.difficulty = createDifficulty({
    load: () => storage.get('difficulty'),
    save: () => storage.save('difficulty'),
    onChange: (c) => telemetry.track('level_change', { game: c.gameId, from: c.from, to: c.to, reason: c.reason }),
    age: () => age(),
  });
  telemetry.onFrustration((gameId) => rt.difficulty.frustration(gameId));
  return rt;
}

export const now = () => (rt.clock ? rt.clock.now() : Date.now());
export const profile = () => storage.get('profile');
export const accent = () => colorHex(profile().color);
export const age = () => ageYears(profile().birth, now());
