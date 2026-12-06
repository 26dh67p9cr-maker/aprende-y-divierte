// Registro local de sesiones y eventos. Nada sale del dispositivo.
//
// Sesión:  { id, gameId, start, end, activeSec, touches, repeat, hours:{h:seg}, level, demo? }
// Evento:  { sid, gameId, t, type, data, demo? }
//
// Tipos de evento estandarizados (ver docs/AGREGAR_JUEGO.md):
//   result       una tarea terminada: { task, skills[], ok, attempts, reactionMs, score?, level }
//   color_used   { color }             fill_precision  { hits, misses, ratio }
//   drawing_done { pictureId, colors, durationSec }
//   level_change { from, to, reason }  frustration     { kind }
//   reward       { stars }

import { storage } from './storage.js';
import { uid } from './util.js';

export const SKILLS = ['fine_motor', 'colors', 'shapes', 'counting', 'attention', 'creativity'];

let clockFn = () => Date.now();
let cur = null;
let dirty = false;
let lastFlush = 0;
let taps = [];
let lastFrustration = 0;
let onFrustration = () => {};

function hourOf(ms) {
  return new Date(ms).getHours();
}

export const telemetry = {
  setClock(fn) {
    clockFn = fn;
  },
  onFrustration(fn) {
    onFrustration = fn;
  },
  get current() {
    return cur;
  },

  startSession(gameId, level = null) {
    if (cur) this.endSession();
    const now = clockFn();
    cur = { id: uid(), gameId, start: now, end: now, activeSec: 0, touches: 0, repeat: 0, hours: {}, level };
    taps = [];
    dirty = true;
    this.flush(true);
    return cur;
  },

  /** Suma segundos de juego activo (lo llama el motor de límites cada segundo). */
  addActive(sec) {
    if (!cur) return;
    const now = clockFn();
    cur.activeSec += sec;
    cur.end = now;
    const h = hourOf(now);
    cur.hours[h] = (cur.hours[h] || 0) + sec;
    dirty = true;
    this.flush(false);
  },

  flush(force) {
    if (!cur || !dirty) return;
    const t = performance.now();
    if (!force && t - lastFlush < 10000) return;
    lastFlush = t;
    dirty = false;
    storage.sessions.put({ ...cur, hours: { ...cur.hours } });
  },

  endSession() {
    if (!cur) return null;
    cur.end = clockFn();
    dirty = true;
    this.flush(true);
    const s = cur;
    cur = null;
    return s;
  },

  track(type, data = {}) {
    storage.events.add({ sid: cur?.id ?? null, gameId: cur?.gameId ?? null, t: clockFn(), type, data });
  },

  /** Una tarea terminada. `score` (0..1) opcional pisa el cálculo por aciertos/intentos. */
  result({ task, skills, ok = true, attempts = 1, reactionMs = null, score, ...extra }) {
    this.track('result', { task, skills, ok, attempts, reactionMs, level: cur?.level ?? null, ...(score != null ? { score } : {}), ...extra });
  },

  /** Cada toque en pantalla. Detecta toques repetidos en el mismo sitio (señal de frustración). */
  touch(x, y) {
    if (!cur) return;
    cur.touches++;
    dirty = true;
    const now = performance.now();
    taps.push({ t: now, x, y });
    taps = taps.filter((p) => now - p.t < 1500);
    const near = taps.filter((p) => Math.hypot(p.x - x, p.y - y) < 70).length;
    if (near >= 5) {
      cur.repeat++;
      taps = [];
      if (now - lastFrustration > 8000) {
        lastFrustration = now;
        this.track('frustration', { kind: 'toques_repetidos' });
        onFrustration(cur.gameId);
      }
    }
  },
};
