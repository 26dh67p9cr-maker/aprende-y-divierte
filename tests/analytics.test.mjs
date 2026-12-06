import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyTotals, totalsByGame, hourHistogram, streak, averageDaily, skillReport, taskScore, levelOf, toCsv, sessionRows } from '../js/parent/analytics.js';
import { nextState, outcomeScore, initialLevel, createDifficulty, PARAMS } from '../js/core/difficulty.js';
import { dateKey } from '../js/core/limits.js';

const DAY = 86400000;
const NOW = new Date('2026-12-07T18:00:00').getTime();
const ses = (daysAgo, gameId, sec, hour = 10) => ({
  id: `${daysAgo}-${gameId}-${hour}`,
  gameId,
  start: new Date(new Date(NOW - daysAgo * DAY).setHours(hour, 0, 0, 0)).getTime(),
  activeSec: sec,
  hours: { [hour]: sec },
});

test('totales por día, con ceros en los días sin juego', () => {
  const d = dailyTotals([ses(0, 'colorear', 600), ses(0, 'burbujas', 300), ses(2, 'formas', 120)], 7, NOW);
  assert.equal(d.length, 7);
  assert.equal(d.at(-1).sec, 900);
  assert.equal(d.at(-3).sec, 120);
  assert.equal(d.at(-2).sec, 0);
  assert.equal(d[0].key, dateKey(NOW - 6 * DAY));
});

test('tiempo por juego, favoritos y promedio diario', () => {
  const ss = [ses(0, 'colorear', 600), ses(1, 'colorear', 600), ses(1, 'burbujas', 300), ses(40, 'cuenta', 9999)];
  const g = totalsByGame(ss, 30, NOW);
  assert.deepEqual(g.map((x) => x.gameId), ['colorear', 'burbujas']);
  assert.equal(g[0].sec, 1200);
  assert.equal(averageDaily(ss, 7, NOW), 1500 / 7);
});

test('horas de mayor uso', () => {
  const h = hourHistogram([ses(0, 'colorear', 600, 17), ses(1, 'formas', 300, 17), ses(1, 'formas', 100, 9)], 7, NOW);
  assert.equal(h[17], 900);
  assert.equal(h[9], 100);
  assert.equal(h.indexOf(Math.max(...h)), 17);
});

test('racha de días', () => {
  assert.equal(streak([ses(0, 'colorear', 100), ses(1, 'colorear', 100), ses(2, 'colorear', 100), ses(4, 'colorear', 100)], NOW), 3);
  assert.equal(streak([ses(1, 'colorear', 100), ses(2, 'colorear', 100)], NOW), 2); // hoy aún no juega
  assert.equal(streak([ses(3, 'colorear', 100)], NOW), 0);
});

function resultados(skill, n, ok, daysAgo, attempts = 1) {
  return Array.from({ length: n }, (_, i) => ({
    sid: 's',
    gameId: 'formas',
    t: NOW - daysAgo * DAY - i * 1000,
    type: 'result',
    data: { task: 'x', skills: [skill], ok, attempts },
  }));
}

test('nivel por habilidad: pocos datos = Iniciando; muchos aciertos = Dominando', () => {
  assert.equal(levelOf(90, false), 'Iniciando');
  assert.equal(levelOf(30, true), 'Iniciando');
  assert.equal(levelOf(60, true), 'Practicando');
  assert.equal(levelOf(80, true), 'Dominando');
  const ev = [...resultados('shapes', 12, true, 1), ...resultados('counting', 6, false, 2)];
  const r = skillReport(ev, [], NOW);
  assert.equal(r.shapes.level, 'Dominando');
  assert.equal(r.counting.level, 'Iniciando');
  assert.equal(r.colors.level, 'Iniciando');
  assert.equal(r.colors.enough, false);
});

test('tendencia semanal: sube y baja', () => {
  const sube = [...resultados('shapes', 6, false, 10), ...resultados('shapes', 6, true, 2)];
  assert.equal(skillReport(sube, [], NOW).shapes.trend, 'up');
  const baja = [...resultados('colors', 6, true, 10), ...resultados('colors', 6, false, 2)];
  const r = skillReport(baja, [], NOW);
  assert.equal(r.colors.trend, 'down');
  assert.match(r.colors.tip, /bajó/);
});

test('puntaje de una tarea: los reintentos valen menos y score pisa todo', () => {
  assert.equal(taskScore({ ok: true, attempts: 1 }), 1);
  assert.equal(taskScore({ ok: true, attempts: 2 }), 0.6);
  assert.equal(taskScore({ ok: false }), 0);
  assert.equal(taskScore({ ok: false, score: 0.7 }), 0.7);
});

test('CSV escapa comillas y evita fórmulas', () => {
  const csv = toCsv([{ a: 'hola, "mundo"', b: '=SUMA(1)' }], ['a', 'b']);
  assert.equal(csv.split('\n')[1], '"hola, ""mundo""",\'=SUMA(1)');
  assert.equal(sessionRows([ses(0, 'colorear', 90)])[0].duracion_s, 90);
});

// ---------- Dificultad adaptativa ----------

test('dificultad: sube tras varios aciertos al primer intento', () => {
  let st = { level: 1, win: [] };
  let change = null;
  for (let i = 0; i < PARAMS.default.min; i++) ({ state: st, change } = nextState(st, 1, PARAMS.default));
  assert.equal(change, 'up');
  assert.equal(st.level, 2);
  assert.deepEqual(st.win, []);
});

test('dificultad: baja con errores y nunca pasa de 1 a 5', () => {
  let st = { level: 3, win: [] };
  let change = null;
  for (let i = 0; i < 4; i++) ({ state: st, change } = nextState(st, 0, PARAMS.default));
  assert.equal(change, 'down');
  assert.equal(st.level, 2);
  let low = { level: 1, win: [] };
  for (let i = 0; i < 10; i++) low = nextState(low, 0, PARAMS.default).state;
  assert.equal(low.level, 1);
  let hi = { level: 5, win: [] };
  for (let i = 0; i < 10; i++) hi = nextState(hi, 1, PARAMS.default).state;
  assert.equal(hi.level, 5);
});

test('dificultad: la frustración baja un nivel de inmediato y avisa', () => {
  const all = {};
  const cambios = [];
  const d = createDifficulty({ load: () => all, save() {}, onChange: (c) => cambios.push(c), age: () => 5 });
  assert.equal(d.level('formas'), 3); // a los 5 años empieza en 3
  d.frustration('formas');
  assert.equal(d.level('formas'), 2);
  assert.equal(cambios[0].reason, 'frustración');
  d.reset('formas');
  assert.equal(d.level('formas'), 3);
});

test('dificultad: nivel inicial por edad y puntaje por intentos', () => {
  assert.equal(initialLevel(2), 1);
  assert.equal(initialLevel(4), 2);
  assert.equal(initialLevel(null), 1);
  assert.equal(outcomeScore({ ok: true, attempts: 3 }), 0.3);
});
