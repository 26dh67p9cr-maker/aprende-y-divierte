// Motor de restricciones: tiempo por día, horario, juegos permitidos y límite por juego.
// Es lógica pura (sin DOM ni almacenamiento) para poder probarla simulando días y horas.
// Todo se calcula con el reloj del dispositivo, sin internet.

export const pad = (n) => String(n).padStart(2, '0');

/** Fecha local AAAA-MM-DD de un instante en milisegundos. */
export function dateKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function weekdayOf(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function minutesOfDay(ms) {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

export function parseHM(s) {
  const [h, m] = String(s || '0:0').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

// El índice es el de Date.getDay(): 0 = domingo.
export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const WEEKEND = [0, 6];
export const WORKDAYS = [1, 2, 3, 4, 5];

export function makeDay({ allowed = true, maxMinutes = 30, from = '07:00', to = '19:30', games = {} } = {}) {
  return { allowed, maxMinutes, from, to, games: JSON.parse(JSON.stringify(games)) };
}

export const DEFAULT_LIMITS = {
  enabled: true,
  warnMinutes: 5,
  days: Array.from({ length: 7 }, () => makeDay()),
  exceptions: {}, // { 'AAAA-MM-DD': día }
};

export function copyDay(limits, fromIndex, toIndexes) {
  const src = limits.days[fromIndex];
  for (const i of toIndexes) if (i !== fromIndex) limits.days[i] = JSON.parse(JSON.stringify(src));
  return limits;
}

/**
 * Decide si se puede usar la app (gameId = null) o un juego en un instante dado.
 *  - limits: configuración;  usage: { 'AAAA-MM-DD': { total, games:{id:seg}, extra:min } }
 * Devuelve { ok, reason, secondsLeft, limitedBy, ... }.
 *  reason: day-blocked | before-window | after-window | total-exhausted | game-off | game-exhausted
 */
export function evaluate({ limits, usage = {}, nowMs, gameId = null }) {
  const key = dateKey(nowMs);
  const day = limits.exceptions?.[key] ?? limits.days[new Date(nowMs).getDay()];
  const u = usage[key] ?? { total: 0, games: {}, extra: 0 };
  const extraMin = u.extra || 0;
  const extraSec = extraMin * 60;
  const res = {
    ok: true,
    reason: null,
    secondsLeft: Infinity,
    limitedBy: null,
    dayKey: key,
    day,
    usedTotal: u.total || 0,
    usedGame: gameId ? u.games?.[gameId] || 0 : 0,
    extraMin,
  };
  if (!limits.enabled) return res;
  const fail = (reason) => ({ ...res, ok: false, reason, secondsLeft: 0 });

  // El tiempo extra que dan los papás salta el bloqueo del día y el horario, no los juegos apagados.
  if (extraMin <= 0) {
    if (!day.allowed) return fail('day-blocked');
    const now = minutesOfDay(nowMs);
    const from = parseHM(day.from);
    const to = parseHM(day.to);
    if (from !== to) {
      const inside = from < to ? now >= from && now < to : now >= from || now < to;
      if (!inside) return fail(now < from ? 'before-window' : 'after-window');
      const untilEnd = now < to ? to - now : 24 * 60 - now + to;
      res.secondsLeft = untilEnd * 60;
      res.limitedBy = 'window';
    }
  }

  if (day.maxMinutes != null) {
    const left = day.maxMinutes * 60 + extraSec - res.usedTotal;
    if (left <= 0) return fail('total-exhausted');
    if (left < res.secondsLeft) {
      res.secondsLeft = left;
      res.limitedBy = 'total';
    }
  }

  if (gameId) {
    const g = day.games?.[gameId];
    if (g && g.enabled === false) return fail('game-off');
    if (g && g.maxMinutes != null) {
      const left = g.maxMinutes * 60 + extraSec - res.usedGame;
      if (left <= 0) return fail('game-exhausted');
      if (left < res.secondsLeft) {
        res.secondsLeft = left;
        res.limitedBy = 'game';
      }
    }
  }
  return res;
}

/**
 * Reloj de confianza. Usa la hora del dispositivo, pero si detecta que se atrasó
 * (a propósito, para saltarse un límite) sigue avanzando con el reloj monotónico
 * desde el punto más alto que ya había visto, hasta que la hora real lo alcance.
 *  - wall(): ms epoch del dispositivo     - mono(): ms monotónicos (performance.now)
 *  - state:  { floor } guardado entre ejecuciones
 */
export const CLOCK_TOLERANCE_MS = 90_000;

export function createClock({ wall = () => Date.now(), mono = () => performance.now(), state = {} } = {}) {
  let floor = state.floor || 0;
  let anchor = null; // { t, m }: hora de confianza y su instante monotónico
  let lastT;
  let lastM = mono();
  const w0 = wall();
  if (w0 < floor - CLOCK_TOLERANCE_MS) {
    anchor = { t: floor, m: lastM };
    lastT = floor;
  } else {
    lastT = w0;
    floor = Math.max(floor, w0);
  }

  function now() {
    const w = wall();
    const m = mono();
    let t = w;
    if (!anchor && w < lastT - CLOCK_TOLERANCE_MS) anchor = { t: lastT, m: lastM };
    if (anchor) {
      const a = anchor.t + (m - anchor.m);
      if (w >= a) anchor = null;
      else t = a;
    }
    lastT = t;
    lastM = m;
    if (t > floor) floor = t;
    return t;
  }
  return {
    now,
    state: () => ({ floor }),
    isRewound: () => !!anchor,
  };
}

/**
 * Contabilidad y avisos. Los avisos salen una sola vez por cada situación:
 *  handlers.onWarn(segundosRestantes, porQué) · onLock(razón) · onGameLimit(juego, razón)
 */
export function createEngine({ clock, getLimits, getUsage, onDirty = () => {}, handlers = {} }) {
  let game = null;
  let warnedKey = null;
  let lockedReason = null;
  let gameLimited = null;

  const status = (gameId = null) => evaluate({ limits: getLimits(), usage: getUsage(), nowMs: clock.now(), gameId });

  function check() {
    const warnSec = (getLimits().warnMinutes ?? 5) * 60;
    const app = status(null);
    if (!app.ok) {
      if (lockedReason !== app.reason) {
        lockedReason = app.reason;
        handlers.onLock?.(app.reason);
      }
      return app;
    }
    lockedReason = null;
    let left = app.secondsLeft;
    let by = app.limitedBy;
    if (game) {
      const g = status(game);
      if (!g.ok) {
        const k = game + g.reason;
        if (gameLimited !== k) {
          gameLimited = k;
          handlers.onGameLimit?.(game, g.reason);
        }
        return g;
      }
      gameLimited = null;
      if (g.secondsLeft < left) {
        left = g.secondsLeft;
        by = g.limitedBy;
      }
    }
    if (Number.isFinite(left) && left <= warnSec) {
      const k = `${app.dayKey}|${by}|${game || ''}`;
      if (warnedKey !== k) {
        warnedKey = k;
        handlers.onWarn?.(left, by);
      }
    } else if (left > warnSec + 30) {
      warnedKey = null;
    }
    return app;
  }

  function tick(dtSec) {
    const key = dateKey(clock.now());
    const usage = getUsage();
    const u = (usage[key] ??= { total: 0, games: {}, extra: 0 });
    u.total = (u.total || 0) + dtSec;
    if (game) u.games[game] = (u.games[game] || 0) + dtSec;
    onDirty();
    return check();
  }

  return {
    status,
    tick,
    check,
    setGame(id) {
      game = id;
      gameLimited = null;
      return check();
    },
    addExtra(minutes) {
      const key = dateKey(clock.now());
      const usage = getUsage();
      const u = (usage[key] ??= { total: 0, games: {}, extra: 0 });
      u.extra = (u.extra || 0) + minutes;
      lockedReason = null;
      gameLimited = null;
      warnedKey = null;
      onDirty();
    },
    get game() {
      return game;
    },
  };
}

/** Quita registros de uso de hace más de `keepDays` días. */
export function pruneUsage(usage, nowMs, keepDays = 400) {
  const limit = dateKey(nowMs - keepDays * 86400000);
  for (const k of Object.keys(usage)) if (k < limit) delete usage[k];
  return usage;
}
