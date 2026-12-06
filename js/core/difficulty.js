// Dificultad adaptativa: cada juego tiene un nivel de 1 a 5 que sube poco a poco si a la
// niña le sale bien, y baja pronto si se frustra. Nunca hay castigos: sólo cambia el reto.

import { clamp } from './util.js';

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;

// Ventana de resultados recientes y umbrales para subir o bajar. Los juegos con muchas
// acciones pequeñas (burbujas) necesitan una ventana más larga.
export const PARAMS = {
  default: { window: 6, min: 4, up: 0.85, down: 0.45 },
  burbujas: { window: 14, min: 12, up: 0.88, down: 0.5 },
};
const paramsOf = (gameId) => PARAMS[gameId] || PARAMS.default;

/** Puntaje 0..1 de una tarea: acertar al primer intento vale 1; cada reintento vale menos. */
export function outcomeScore({ ok = true, attempts = 1, score } = {}) {
  if (typeof score === 'number') return clamp(score, 0, 1);
  if (!ok) return 0;
  return attempts <= 1 ? 1 : attempts === 2 ? 0.6 : 0.3;
}

/** Nivel inicial según la edad (sólo orienta; después manda el desempeño). */
export function initialLevel(age) {
  if (age == null || age <= 3) return 1;
  return age === 4 ? 2 : 3;
}

export function nextState(state, outcome, params) {
  let level = state?.level ?? 1;
  let win = [...(state?.win ?? []), outcome].slice(-params.window);
  let change = null;
  if (win.length >= params.min) {
    const mean = win.reduce((a, b) => a + b, 0) / win.length;
    if (mean >= params.up && level < MAX_LEVEL) {
      level++;
      change = 'up';
    } else if (mean <= params.down && level > MIN_LEVEL) {
      level--;
      change = 'down';
    }
  }
  if (change) win = [];
  return { state: { level, win }, change };
}

/**
 * load(): objeto { [juego]: { level, win } } · save(): lo guarda · onChange({gameId, from, to, reason})
 */
export function createDifficulty({ load, save, onChange = () => {}, age = () => null }) {
  const entry = (gameId) => {
    const all = load();
    if (!all[gameId]) all[gameId] = { level: initialLevel(age()), win: [] };
    return all;
  };
  return {
    level(gameId) {
      return entry(gameId)[gameId].level;
    },
    report(gameId, outcome) {
      const all = entry(gameId);
      const from = all[gameId].level;
      const { state, change } = nextState(all[gameId], outcomeScore(outcome), paramsOf(gameId));
      all[gameId] = state;
      save();
      if (change) onChange({ gameId, from, to: state.level, reason: change === 'up' ? 'desempeño' : 'dificultad' });
      return change;
    },
    /** Muchos toques repetidos o errores seguidos: se baja un nivel de inmediato. */
    frustration(gameId) {
      const all = entry(gameId);
      const from = all[gameId].level;
      if (from <= MIN_LEVEL) {
        all[gameId].win = [];
        save();
        return null;
      }
      all[gameId] = { level: from - 1, win: [] };
      save();
      onChange({ gameId, from, to: from - 1, reason: 'frustración' });
      return 'down';
    },
    reset(gameId) {
      const all = load();
      delete all[gameId];
      save();
    },
  };
}
