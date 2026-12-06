// Datos de demostración (solo desde el panel de papás): 30 días de sesiones y eventos
// verosímiles para ver las gráficas llenas. Van marcados con demo:true para poder quitarlos.

import { storage } from '../core/storage.js';
import { uid, rand, randInt, pick } from '../core/util.js';
import { PENCILS } from '../core/palette.js';

const DAY = 86400000;
const GAMES = ['colorear', 'burbujas', 'formas', 'cuenta'];
const HOURS = [9, 10, 11, 16, 17, 18];

export async function loadDemoData(nowMs = Date.now()) {
  const sessions = [];
  const events = [];
  // La "niña de demostración" mejora con los días: más aciertos y más tiempo hacia el final.
  for (let back = 29; back >= 0; back--) {
    if (Math.random() < 0.15) continue; // algún día sin jugar
    const progress = 1 - back / 30;
    const n = randInt(1, 3);
    for (let k = 0; k < n; k++) {
      const gameId = pick(GAMES);
      const hour = pick(HOURS);
      const start = new Date(nowMs - back * DAY).setHours(hour, randInt(0, 50), 0, 0);
      const activeSec = Math.round(rand(150, 780) * (0.7 + progress * 0.5));
      const id = uid();
      sessions.push({ id, gameId, start, end: start + activeSec * 1000, activeSec, touches: randInt(40, 220), repeat: randInt(0, 2), hours: { [hour]: activeSec }, level: 1 + Math.floor(progress * 3), demo: true });
      const tasks = Math.max(3, Math.round(activeSec / 35));
      for (let i = 0; i < tasks; i++) {
        const t = start + i * 30000;
        const p = 0.45 + progress * 0.45; // probabilidad de acertar al primer intento
        const ok = Math.random() < 0.95;
        const attempts = Math.random() < p ? 1 : randInt(2, 3);
        const ev = (type, data) => events.push({ sid: id, gameId, t, type, data, demo: true });
        if (gameId === 'burbujas') ev('result', { task: 'pop', skills: ['fine_motor'], ok: true, attempts: 1, reactionMs: randInt(500, 1800) });
        if (gameId === 'formas') ev('result', { task: i % 2 ? 'match_color' : 'match_shape', skills: [i % 2 ? 'colors' : 'shapes', 'fine_motor'], ok, attempts, reactionMs: randInt(1500, 6000) });
        if (gameId === 'cuenta') ev('result', { task: 'count', skills: ['counting'], ok, attempts, reactionMs: randInt(3000, 9000), n: randInt(1, 5) });
        if (gameId === 'colorear') {
          ev('result', { task: 'fill', skills: ['fine_motor'], ok: Math.random() < 0.6 + progress * 0.3, attempts: 1 });
          ev('color_used', { color: pick(PENCILS).id });
          if (i % 6 === 5) ev('result', { task: 'palette', skills: ['creativity'], ok: true, attempts: 1, score: Math.min(1, 0.35 + progress * 0.5 + rand(0, 0.15)) });
        }
      }
      if (gameId === 'colorear') events.push({ sid: id, gameId, t: start + activeSec * 1000, type: 'drawing_done', data: { pictureId: pick(['gato', 'perro', 'flor', 'casa']), colors: randInt(2, 7), durationSec: activeSec }, demo: true });
      if (Math.random() < 0.12) events.push({ sid: id, gameId, t: start + 60000, type: 'frustration', data: { kind: 'toques_repetidos' }, demo: true });
    }
  }
  for (const s of sessions) await storage.sessions.put(s);
  for (const e of events) await storage.events.add(e);
  return { sessions: sessions.length, events: events.length };
}
