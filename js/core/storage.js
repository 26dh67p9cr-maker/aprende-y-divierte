// Persistencia local. Todo vive en el dispositivo (IndexedDB); nada se envía a internet.
//  - kv:        ajustes, perfil, límites, uso diario... (se lee en memoria, se escribe en disco)
//  - sessions:  una fila por sesión de juego
//  - events:    eventos estandarizados de cada juego
//  - drawings:  dibujos guardados de Colorear
// Los datos sobreviven a las actualizaciones de la app: si cambia la estructura, se migra
// con MIGRATIONS (no se borra nada).

import { DEFAULT_LIMITS } from './limits.js';
import { deepClone, deepMerge } from './util.js';

export const SCHEMA_VERSION = 1;
const DB_NAME = 'aprende-y-divierte';
const DB_VERSION = 1;

export const DEFAULTS = {
  profile: { name: '', birth: '', color: 'naranja', animal: 'gato', goals: [], setupDone: false },
  settings: { master: 0.8, music: 0.5, sfx: 0.9, musicOn: true, muted: false, voiceOn: true, hapticsOn: true, lang: 'es-MX' },
  limits: DEFAULT_LIMITS,
  games: { enabled: {}, installed: {} },
  creative: { guide: null },
  usage: {},
  clock: { floor: 0 },
  difficulty: {},
  rewards: { stars: 0, album: [] },
  updater: { lastCheck: 0, status: 'idle', catalog: null },
  lockout: { fails: 0, until: 0 },
  pin: null,
  meta: { schema: SCHEMA_VERSION, createdAt: 0 },
};

/**
 * Migraciones de esquema. Cada una recibe el kv completo (ya con valores por defecto
 * para llaves nuevas) y lo ajusta. Para el esquema 2 se añadiría { to: 2, up(kv) {...} }.
 */
export const MIGRATIONS = [
  { to: 1, up() {} },
];

export function migrate(kv, from, to = SCHEMA_VERSION) {
  for (const m of MIGRATIONS) if (m.to > from && m.to <= to) m.up(kv);
  kv.meta = { ...(kv.meta || {}), schema: to };
  return kv;
}

// ---------- IndexedDB ----------
let db = null;
let memory = false;
const kv = {};
const mem = { sessions: new Map(), events: [], drawings: new Map() };
let evSeq = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('sin IndexedDB'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv', { keyPath: 'k' });
      if (!d.objectStoreNames.contains('sessions')) d.createObjectStore('sessions', { keyPath: 'id' }).createIndex('start', 'start');
      if (!d.objectStoreNames.contains('events')) {
        const s = d.createObjectStore('events', { keyPath: 'n', autoIncrement: true });
        s.createIndex('t', 't');
        s.createIndex('sid', 'sid');
      }
      if (!d.objectStoreNames.contains('drawings')) d.createObjectStore('drawings', { keyPath: 'id' }).createIndex('ts', 'ts');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('bloqueada'));
  });
}

function run(store, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    try {
      out = fn(s);
    } catch (e) {
      reject(e);
      return;
    }
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const getAll = (store) => (memory ? Promise.resolve(memGet(store)) : run(store, 'readonly', (s) => s.getAll()));

function memGet(store) {
  if (store === 'sessions') return [...mem.sessions.values()];
  if (store === 'events') return mem.events.slice();
  if (store === 'drawings') return [...mem.drawings.values()];
  return [];
}

function writeKv(k, v) {
  if (memory) {
    try {
      localStorage.setItem('ayd:' + k, JSON.stringify(v));
    } catch {}
    return Promise.resolve();
  }
  return run('kv', 'readwrite', (s) => s.put({ k, v })).catch(() => {});
}

export const storage = {
  persistent: false,

  async init() {
    let rows = [];
    try {
      db = await openDb();
      rows = await getAll('kv');
    } catch {
      memory = true; // el modo privado puede no tener IndexedDB: la app sigue funcionando
      for (const k of Object.keys(DEFAULTS)) {
        try {
          const raw = localStorage.getItem('ayd:' + k);
          if (raw) rows.push({ k, v: JSON.parse(raw) });
        } catch {}
      }
    }
    const saved = Object.fromEntries(rows.map((r) => [r.k, r.v]));
    for (const [k, def] of Object.entries(DEFAULTS)) {
      kv[k] = k in saved ? (saved[k] && typeof saved[k] === 'object' && !Array.isArray(saved[k]) ? deepMerge(def, saved[k]) : saved[k]) : deepClone(def);
    }
    const from = saved.meta?.schema ?? 0;
    if (from < SCHEMA_VERSION) {
      migrate(kv, from);
      await Promise.all(Object.keys(kv).map((k) => writeKv(k, kv[k])));
    }
    if (!kv.meta.createdAt) {
      kv.meta.createdAt = Date.now();
      writeKv('meta', kv.meta);
    }
    try {
      this.persistent = !!(navigator.storage?.persist && (await navigator.storage.persist()));
    } catch {}
    return this;
  },

  get(k) {
    return kv[k];
  },
  set(k, v) {
    kv[k] = v;
    return writeKv(k, v);
  },
  /** Mezcla parcialmente un objeto (primer nivel). */
  patch(k, partial) {
    kv[k] = { ...kv[k], ...partial };
    return writeKv(k, kv[k]);
  },
  save(k) {
    return writeKv(k, kv[k]);
  },

  sessions: {
    put(s) {
      if (memory) {
        mem.sessions.set(s.id, s);
        return Promise.resolve();
      }
      return run('sessions', 'readwrite', (st) => st.put(s)).catch(() => {});
    },
    all: () => getAll('sessions'),
  },

  events: {
    add(e) {
      if (memory) {
        mem.events.push({ ...e, n: evSeq++ });
        return Promise.resolve();
      }
      return run('events', 'readwrite', (st) => st.add(e)).catch(() => {});
    },
    all: () => getAll('events'),
  },

  drawings: {
    put(d) {
      if (memory) {
        mem.drawings.set(d.id, d);
        return Promise.resolve();
      }
      return run('drawings', 'readwrite', (st) => st.put(d));
    },
    all: async () => (await getAll('drawings')).sort((a, b) => b.ts - a.ts),
    async get(id) {
      if (memory) return mem.drawings.get(id);
      return run('drawings', 'readonly', (st) => st.get(id));
    },
    del(id) {
      if (memory) {
        mem.drawings.delete(id);
        return Promise.resolve();
      }
      return run('drawings', 'readwrite', (st) => st.delete(id));
    },
    async clear() {
      if (memory) return mem.drawings.clear();
      return run('drawings', 'readwrite', (st) => st.clear());
    },
  },

  /** Quita sesiones y eventos marcados como demostración. */
  async deleteDemo() {
    const ss = (await this.sessions.all()).filter((s) => s.demo);
    const es = (await this.events.all()).filter((e) => e.demo);
    if (memory) {
      ss.forEach((s) => mem.sessions.delete(s.id));
      mem.events = mem.events.filter((e) => !e.demo);
      return;
    }
    await run('sessions', 'readwrite', (st) => ss.forEach((s) => st.delete(s.id)));
    await run('events', 'readwrite', (st) => es.forEach((e) => st.delete(e.n)));
  },

  /** Borra sesiones y eventos (y opcionalmente dibujos). No toca ajustes, PIN ni límites. */
  async clearUsage({ drawings = false } = {}) {
    if (memory) {
      mem.sessions.clear();
      mem.events = [];
      if (drawings) mem.drawings.clear();
    } else {
      await run('sessions', 'readwrite', (st) => st.clear());
      await run('events', 'readwrite', (st) => st.clear());
      if (drawings) await run('drawings', 'readwrite', (st) => st.clear());
    }
    kv.usage = {};
    kv.difficulty = {};
    kv.rewards = deepClone(DEFAULTS.rewards);
    await Promise.all(['usage', 'difficulty', 'rewards'].map((k) => writeKv(k, kv[k])));
  },

  /** Quita eventos con más de `days` días para que la base no crezca sin fin. */
  async pruneOld(days = 400, nowMs = Date.now()) {
    const limit = nowMs - days * 86400000;
    const old = (await this.events.all()).filter((e) => e.t < limit);
    if (!old.length || memory) return;
    await run('events', 'readwrite', (st) => old.forEach((e) => st.delete(e.n)));
  },

  async exportAll() {
    const strip = ({ pin, lockout, ...rest }) => rest;
    return {
      app: 'aprende-y-divierte',
      schema: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      settings: strip(deepClone(kv)),
      sessions: await this.sessions.all(),
      events: await this.events.all(),
    };
  },
};
