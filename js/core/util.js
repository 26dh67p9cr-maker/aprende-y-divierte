// Utilidades puras (sin DOM): se pueden importar también desde las pruebas en Node.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function shuffle(arr) {
  const r = arr.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

let counter = 0;
export function uid() {
  counter = (counter + 1) % 1e6;
  return Date.now().toString(36) + counter.toString(36) + Math.random().toString(36).slice(2, 6);
}

export const deepClone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function isPlain(o) {
  return o !== null && typeof o === 'object' && !Array.isArray(o);
}

/** Mezcla `over` sobre `base` (objetos simples en profundidad; arreglos y valores se reemplazan). */
export function deepMerge(base, over) {
  if (!isPlain(base) || !isPlain(over)) return over === undefined ? deepClone(base) : deepClone(over);
  const out = deepClone(base);
  for (const [k, v] of Object.entries(over)) {
    out[k] = isPlain(v) && isPlain(out[k]) ? deepMerge(out[k], v) : deepClone(v);
  }
  return out;
}

/** 95 -> "1 min 35 s" / 3900 -> "1 h 05 min" */
export function fmtDuration(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return s && m < 5 ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
}

export function ageYears(birth, nowMs = Date.now()) {
  if (!birth) return null;
  const b = new Date(birth + 'T00:00:00');
  if (Number.isNaN(b.getTime())) return null;
  const n = new Date(nowMs);
  let age = n.getFullYear() - b.getFullYear();
  const m = n.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < b.getDate())) age--;
  return age < 0 ? null : age;
}

/** Compara versiones tipo 1.2.10. Devuelve -1, 0 o 1. */
export function cmpVersion(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}
