// Cálculos del tablero para papás. Funciones puras: reciben sesiones y eventos, devuelven números.
// Es una herramienta de apoyo y orientativa: no es un diagnóstico del desarrollo infantil.

import { dateKey } from '../core/limits.js';

const DAY_MS = 86400000;

export const SKILL_INFO = {
  fine_motor: { label: 'Motricidad fina', icon: '✋', games: 'Burbujas y Colorear' },
  colors: { label: 'Reconocimiento de colores', icon: '🎨', games: 'Formas y colores' },
  shapes: { label: 'Formas', icon: '🔷', games: 'Formas y colores' },
  counting: { label: 'Conteo', icon: '🔢', games: 'Cuenta con el gato' },
  attention: { label: 'Atención sostenida', icon: '🎯', games: 'cualquier juego' },
  creativity: { label: 'Creatividad', icon: '🌈', games: 'Colorear' },
};

export function lastDays(n, nowMs) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(dateKey(nowMs - i * DAY_MS));
  return out;
}

const inDays = (s, keys) => keys.includes(dateKey(s.start));

export function dailyTotals(sessions, n, nowMs) {
  const keys = lastDays(n, nowMs);
  const map = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const s of sessions) {
    const k = dateKey(s.start);
    if (k in map) map[k] += s.activeSec || 0;
  }
  return keys.map((key) => ({ key, sec: map[key] }));
}

export function totalsByGame(sessions, n, nowMs) {
  const keys = lastDays(n, nowMs);
  const map = {};
  for (const s of sessions) if (inDays(s, keys)) map[s.gameId] = (map[s.gameId] || 0) + (s.activeSec || 0);
  return Object.entries(map)
    .map(([gameId, sec]) => ({ gameId, sec }))
    .sort((a, b) => b.sec - a.sec);
}

/** Segundos de juego por hora del día (24 valores). */
export function hourHistogram(sessions, n, nowMs) {
  const keys = lastDays(n, nowMs);
  const h = Array(24).fill(0);
  for (const s of sessions) {
    if (!inDays(s, keys)) continue;
    if (s.hours && Object.keys(s.hours).length) for (const [hr, sec] of Object.entries(s.hours)) h[+hr] += sec;
    else h[new Date(s.start).getHours()] += s.activeSec || 0;
  }
  return h;
}

/** Días seguidos con juego, contando hasta hoy (o hasta ayer si hoy todavía no hay). */
export function streak(sessions, nowMs) {
  const days = new Set(sessions.filter((s) => (s.activeSec || 0) >= 10).map((s) => dateKey(s.start)));
  let i = days.has(dateKey(nowMs)) ? 0 : 1;
  let n = 0;
  while (days.has(dateKey(nowMs - i * DAY_MS))) {
    n++;
    i++;
  }
  return n;
}

export function averageDaily(sessions, n, nowMs) {
  const total = dailyTotals(sessions, n, nowMs).reduce((a, d) => a + d.sec, 0);
  return total / n;
}

// ---------- Habilidades ----------

/** Puntaje 0..1 de un evento "result". */
export function taskScore(d) {
  if (typeof d.score === 'number') return Math.max(0, Math.min(1, d.score));
  if (!d.ok) return 0;
  const a = d.attempts || 1;
  return a <= 1 ? 1 : a === 2 ? 0.6 : 0.3;
}

export function levelOf(score, enough) {
  if (!enough || score == null || score < 45) return 'Iniciando';
  return score < 75 ? 'Practicando' : 'Dominando';
}

const MIN_TASKS = 5;

/** Puntaje por habilidad entre dos instantes. */
export function skillScores(events, sessions, fromMs, toMs) {
  const sums = {};
  for (const e of events) {
    if (e.type !== 'result' || e.t < fromMs || e.t >= toMs) continue;
    for (const sk of e.data?.skills || []) {
      const x = (sums[sk] ??= { sum: 0, n: 0 });
      x.sum += taskScore(e.data);
      x.n++;
    }
  }
  const out = {};
  for (const sk of Object.keys(SKILL_INFO)) {
    if (sk === 'attention') continue;
    const x = sums[sk];
    out[sk] = x ? { score: (x.sum / x.n) * 100, tasks: x.n } : { score: null, tasks: 0 };
  }
  // Atención sostenida: cuánto dura jugando de seguido y si hubo señales de frustración.
  const ss = sessions.filter((s) => s.start >= fromMs && s.start < toMs && (s.activeSec || 0) >= 30);
  if (ss.length) {
    const dur = ss.reduce((a, s) => a + Math.min(1, s.activeSec / 480), 0) / ss.length;
    const fr = events.filter((e) => e.type === 'frustration' && e.t >= fromMs && e.t < toMs).length;
    const frRate = Math.min(1, fr / ss.length / 2);
    out.attention = { score: (dur * 0.6 + (1 - frRate) * 0.4) * 100, tasks: ss.length };
  } else out.attention = { score: null, tasks: 0 };
  return out;
}

const TIPS = {
  fine_motor: {
    Iniciando: 'Jueguen juntos a Burbujas unos 10 minutos: tocar burbujas grandes ayuda a afinar el pulso.',
    Practicando: 'Va mejorando. Pídanle que toque primero las burbujas de su color favorito.',
    Dominando: 'Tiene muy buena puntería. Pueden probar a dibujar libremente con el dedo en Colorear.',
  },
  colors: {
    Iniciando: 'Nombren los colores en voz alta mientras ella arrastra las piezas en Formas y colores.',
    Practicando: 'Pídanle que busque cosas de su casa del mismo color de la pieza.',
    Dominando: 'Reconoce muy bien los colores. Pueden mezclar colores al pintar para que descubra nuevos.',
  },
  shapes: {
    Iniciando: 'Prueben juntos el juego de formas 10 minutos y busquen círculos y cuadrados en casa.',
    Practicando: 'Está aprendiendo a distinguirlas. Dibujen figuras con el dedo en la mesa o en la arena.',
    Dominando: 'Reconoce las formas con soltura. Pueden jugar a armar dibujos usando figuras.',
  },
  counting: {
    Iniciando: 'Cuenten juntos con los dedos y en voz alta: 1, 2, 3... mientras toca cada objeto.',
    Practicando: 'Cuenten cosas reales: galletas, juguetes, escalones. Que ella los señale uno por uno.',
    Dominando: 'Cuenta muy bien hasta 5. Pueden empezar a sumar: «tengo 2 y te doy 1 más».',
  },
  attention: {
    Iniciando: 'Las sesiones son cortas. Está bien: jueguen acompañados y terminen con algo que le guste.',
    Practicando: 'Aguanta más tiempo. Apaguen otras distracciones (tele, ruido) cuando juegue.',
    Dominando: 'Se concentra bien. Recuerden alternar con juego sin pantalla, al aire libre.',
  },
  creativity: {
    Iniciando: 'Anímenla a probar muchos colores en un mismo dibujo, aunque no «combinen».',
    Practicando: 'Pregúntenle qué dibujó y por qué eligió esos colores: así cuenta su historia.',
    Dominando: 'Es muy creativa. Pueden imprimir sus dibujos o enseñárselos a la familia.',
  },
};

export function tipFor(skill, level, trend) {
  const base = TIPS[skill]?.[level] || '';
  if (trend === 'down') return base + ' Esta semana bajó un poco: puede ser cansancio, no se preocupen.';
  return base;
}

/** Informe por habilidad: nivel (últimos 14 días), tendencia (7 días vs 7 anteriores) y consejo. */
export function skillReport(events, sessions, nowMs) {
  const end = nowMs + 1;
  const cur14 = skillScores(events, sessions, nowMs - 14 * DAY_MS, end);
  const w1 = skillScores(events, sessions, nowMs - 7 * DAY_MS, end);
  const w0 = skillScores(events, sessions, nowMs - 14 * DAY_MS, nowMs - 7 * DAY_MS);
  const out = {};
  for (const sk of Object.keys(SKILL_INFO)) {
    const c = cur14[sk];
    const enough = c.tasks >= MIN_TASKS;
    const level = levelOf(c.score, enough);
    let trend = null;
    const a = w1[sk];
    const b = w0[sk];
    if (a.score != null && b.score != null && a.tasks >= 3 && b.tasks >= 3) {
      const d = a.score - b.score;
      trend = d > 5 ? 'up' : d < -5 ? 'down' : 'flat';
    }
    out[sk] = { ...SKILL_INFO[sk], score: c.score, tasks: c.tasks, enough, level, trend, tip: tipFor(sk, level, trend) };
  }
  return out;
}

// ---------- Exportar ----------

/** Evita que Excel interprete una celda como fórmula. */
function cell(v) {
  let s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows, columns) {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\n');
}

export function sessionRows(sessions) {
  return sessions
    .slice()
    .sort((a, b) => a.start - b.start)
    .map((s) => ({
      id: s.id,
      fecha: dateKey(s.start),
      inicio: new Date(s.start).toISOString(),
      fin: new Date(s.end || s.start).toISOString(),
      duracion_s: Math.round(s.activeSec || 0),
      juego: s.gameId,
      nivel: s.level ?? '',
      toques: s.touches || 0,
      toques_repetidos: s.repeat || 0,
    }));
}

export function eventRows(events) {
  return events
    .slice()
    .sort((a, b) => a.t - b.t)
    .map((e) => ({ sesion: e.sid, juego: e.gameId, momento: new Date(e.t).toISOString(), tipo: e.type, datos: e.data }));
}
