// Pruebas del motor de restricciones simulando distintos días y horas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, makeDay, DEFAULT_LIMITS, dateKey, createClock, createEngine, copyDay, WEEKEND, WORKDAYS } from '../js/core/limits.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
// Hora local a milisegundos: 2026-12-07 es lunes.
const at = (ymd, hm) => new Date(`${ymd}T${hm}:00`).getTime();
const LUN = '2026-12-07';
const SAB = '2026-12-12';
const DOM = '2026-12-13';

function plan() {
  // Entre semana: 30 min, sólo Colorear. Fin de semana: 60 min, todos los juegos.
  const l = clone(DEFAULT_LIMITS);
  for (const i of WORKDAYS) l.days[i] = makeDay({ maxMinutes: 30, to: '19:30', games: { burbujas: { enabled: false }, formas: { enabled: false }, cuenta: { enabled: false } } });
  for (const i of WEEKEND) l.days[i] = makeDay({ maxMinutes: 60, to: '19:30' });
  return l;
}

test('entre semana sólo Colorear; el fin de semana todos los juegos', () => {
  const l = plan();
  assert.equal(evaluate({ limits: l, nowMs: at(LUN, '10:00'), gameId: 'colorear' }).ok, true);
  const b = evaluate({ limits: l, nowMs: at(LUN, '10:00'), gameId: 'burbujas' });
  assert.equal(b.ok, false);
  assert.equal(b.reason, 'game-off');
  assert.equal(evaluate({ limits: l, nowMs: at(SAB, '10:00'), gameId: 'burbujas' }).ok, true);
  assert.equal(evaluate({ limits: l, nowMs: at(DOM, '10:00'), gameId: 'cuenta' }).ok, true);
});

test('el tope total del día bloquea la app y se reinicia al día siguiente', () => {
  const l = plan();
  const usage = { [LUN]: { total: 30 * 60, games: { colorear: 30 * 60 }, extra: 0 } };
  const r = evaluate({ limits: l, usage, nowMs: at(LUN, '16:00') });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'total-exhausted');
  assert.equal(evaluate({ limits: l, usage, nowMs: at('2026-12-08', '16:00') }).ok, true);
});

test('29 minutos gastados dejan 60 segundos', () => {
  const usage = { [LUN]: { total: 29 * 60, games: {}, extra: 0 } };
  const r = evaluate({ limits: plan(), usage, nowMs: at(LUN, '16:00') });
  assert.equal(r.ok, true);
  assert.equal(Math.round(r.secondsLeft), 60);
  assert.equal(r.limitedBy, 'total');
});

test('horario: antes de abrir y después de las 7:30 pm no se puede', () => {
  const l = plan();
  assert.equal(evaluate({ limits: l, nowMs: at(LUN, '06:59') }).reason, 'before-window');
  assert.equal(evaluate({ limits: l, nowMs: at(LUN, '19:30') }).reason, 'after-window');
  const ok = evaluate({ limits: l, nowMs: at(LUN, '19:00') });
  assert.equal(ok.ok, true);
  assert.equal(Math.round(ok.secondsLeft), 30 * 60); // faltan 30 min de horario y 30 de tope
});

test('el horario manda cuando queda menos que el tope', () => {
  const r = evaluate({ limits: plan(), nowMs: at(LUN, '19:20') });
  assert.equal(r.limitedBy, 'window');
  assert.equal(Math.round(r.secondsLeft), 10 * 60);
});

test('día bloqueado', () => {
  const l = plan();
  l.days[1].allowed = false;
  assert.equal(evaluate({ limits: l, nowMs: at(LUN, '10:00') }).reason, 'day-blocked');
  assert.equal(evaluate({ limits: l, nowMs: at('2026-12-08', '10:00') }).ok, true);
});

test('excepción para una fecha concreta (día de viaje)', () => {
  const l = plan();
  l.exceptions['2026-12-08'] = makeDay({ allowed: true, maxMinutes: 120, from: '06:00', to: '22:00' });
  const r = evaluate({ limits: l, nowMs: at('2026-12-08', '21:00'), gameId: 'burbujas' });
  assert.equal(r.ok, true);
  assert.equal(evaluate({ limits: l, nowMs: at('2026-12-15', '21:00') }).ok, false); // el martes siguiente sigue normal
});

test('límite por juego: se agota uno y los demás siguen disponibles', () => {
  const l = plan();
  l.days[6] = makeDay({ maxMinutes: 60, games: { burbujas: { enabled: true, maxMinutes: 10 } } });
  const usage = { [SAB]: { total: 600, games: { burbujas: 600 }, extra: 0 } };
  const b = evaluate({ limits: l, usage, nowMs: at(SAB, '11:00'), gameId: 'burbujas' });
  assert.equal(b.ok, false);
  assert.equal(b.reason, 'game-exhausted');
  assert.equal(evaluate({ limits: l, usage, nowMs: at(SAB, '11:00'), gameId: 'formas' }).ok, true);
  assert.equal(evaluate({ limits: l, usage, nowMs: at(SAB, '11:00') }).ok, true); // la app sigue abierta
});

test('tiempo extra con PIN: levanta el bloqueo del día y suma minutos', () => {
  const l = plan();
  const usage = { [LUN]: { total: 30 * 60, games: { colorear: 1800 }, extra: 0 } };
  assert.equal(evaluate({ limits: l, usage, nowMs: at(LUN, '19:45') }).ok, false);
  usage[LUN].extra = 15;
  const r = evaluate({ limits: l, usage, nowMs: at(LUN, '19:45'), gameId: 'colorear' });
  assert.equal(r.ok, true);
  assert.equal(Math.round(r.secondsLeft), 15 * 60);
  // pero un juego apagado ese día sigue apagado
  assert.equal(evaluate({ limits: l, usage, nowMs: at(LUN, '19:45'), gameId: 'burbujas' }).reason, 'game-off');
});

test('límites desactivados: todo permitido', () => {
  const l = plan();
  l.enabled = false;
  const usage = { [LUN]: { total: 99999, games: {}, extra: 0 } };
  assert.equal(evaluate({ limits: l, usage, nowMs: at(LUN, '23:00'), gameId: 'burbujas' }).ok, true);
});

test('copiar un día a fines de semana y a todos', () => {
  const l = plan();
  l.days[1] = makeDay({ maxMinutes: 45 });
  copyDay(l, 1, WEEKEND);
  assert.equal(l.days[0].maxMinutes, 45);
  assert.equal(l.days[6].maxMinutes, 45);
  assert.equal(l.days[3].maxMinutes, 30);
  copyDay(l, 1, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(l.days[4].maxMinutes, 45);
  l.days[4].maxMinutes = 10; // son copias, no la misma referencia
  assert.equal(l.days[1].maxMinutes, 45);
});

// ---------- Reloj de confianza ----------

function fakeTime(startWall) {
  let wall = startWall;
  let mono = 1000;
  return {
    wall: () => wall,
    mono: () => mono,
    advance(ms) {
      wall += ms;
      mono += ms;
    },
    setWall(w) {
      wall = w;
    },
    reboot() {
      mono = 50; // el reloj monotónico empieza de nuevo al abrir la app
    },
  };
}

test('reloj: avanza normal con la hora del dispositivo', () => {
  const f = fakeTime(at(LUN, '10:00'));
  const c = createClock({ wall: f.wall, mono: f.mono });
  f.advance(60_000);
  assert.equal(c.now(), at(LUN, '10:01'));
  assert.equal(c.isRewound(), false);
});

test('reloj: si atrasan la hora durante el uso, la hora de confianza no retrocede', () => {
  const f = fakeTime(at(LUN, '19:00'));
  const c = createClock({ wall: f.wall, mono: f.mono });
  c.now();
  f.advance(20 * 60_000); // 19:20
  c.now();
  f.setWall(at(LUN, '12:00')); // la niña (o alguien) pone el reloj a las 12:00
  f.advance(5_000);
  const t = c.now();
  assert.ok(t >= at(LUN, '19:20'), 'no debe volver al pasado');
  assert.equal(c.isRewound(), true);
  assert.equal(dateKey(t), LUN);
  f.advance(15 * 60_000); // sigue corriendo con el reloj monotónico: 19:35
  assert.ok(c.now() >= at(LUN, '19:35'));
  // con esa hora de confianza el horario sigue vencido
  const r = evaluate({ limits: plan(), nowMs: c.now() });
  assert.equal(r.reason, 'after-window');
});

test('reloj: atrasar a un día anterior no da un día nuevo de tiempo', () => {
  const f = fakeTime(at(LUN, '10:00'));
  const c = createClock({ wall: f.wall, mono: f.mono });
  const usage = { [LUN]: { total: 30 * 60, games: {}, extra: 0 } };
  c.now();
  f.setWall(at('2026-12-06', '10:00')); // domingo, con su cuota intacta
  f.advance(1000);
  const nowMs = c.now();
  assert.equal(dateKey(nowMs), LUN);
  assert.equal(evaluate({ limits: plan(), usage, nowMs }).ok, false);
});

test('reloj: reiniciar la app con la hora atrasada también se respeta', () => {
  const f1 = fakeTime(at(LUN, '19:00'));
  const c1 = createClock({ wall: f1.wall, mono: f1.mono });
  f1.advance(10 * 60_000);
  c1.now();
  const saved = c1.state(); // se guarda en disco
  const f2 = fakeTime(at(LUN, '08:00')); // al reabrir, la hora del dispositivo está atrasada
  f2.reboot();
  const c2 = createClock({ wall: f2.wall, mono: f2.mono, state: saved });
  assert.ok(c2.now() >= at(LUN, '19:10'));
  assert.equal(c2.isRewound(), true);
});

test('reloj: al restaurar la hora real se vuelve a usar sin saltos', () => {
  const f = fakeTime(at(LUN, '19:00'));
  const c = createClock({ wall: f.wall, mono: f.mono });
  c.now();
  f.setWall(at(LUN, '12:00'));
  f.advance(1000);
  c.now();
  assert.equal(c.isRewound(), true);
  f.setWall(at(LUN, '19:30')); // vuelve la hora buena
  f.advance(1000);
  assert.equal(c.now(), at(LUN, '19:30') + 1000); // la hora real, sin brincos
  assert.equal(c.isRewound(), false);
});

test('reloj: un ajuste pequeño (menos de 90 s) se tolera', () => {
  const f = fakeTime(at(LUN, '10:00'));
  const c = createClock({ wall: f.wall, mono: f.mono });
  c.now();
  f.setWall(at(LUN, '10:00') - 30_000);
  f.advance(10);
  assert.equal(c.isRewound(), false);
  c.now();
  assert.equal(c.isRewound(), false);
});

// ---------- Motor: contabilidad y avisos ----------

function motor(limits, startWall = at(LUN, '16:00')) {
  const f = fakeTime(startWall);
  const clock = createClock({ wall: f.wall, mono: f.mono });
  const usage = {};
  const log = [];
  const eng = createEngine({
    clock,
    getLimits: () => limits,
    getUsage: () => usage,
    handlers: {
      onWarn: (s, by) => log.push(['warn', Math.round(s), by]),
      onLock: (r) => log.push(['lock', r]),
      onGameLimit: (g, r) => log.push(['game', g, r]),
    },
  });
  const run = (sec) => {
    for (let i = 0; i < sec; i++) {
      f.advance(1000);
      eng.tick(1);
    }
  };
  return { eng, usage, log, run, f };
}

test('motor: avisa a los 5 minutos y bloquea al llegar al límite, una sola vez', () => {
  const { eng, usage, log, run } = motor(plan());
  eng.setGame('colorear');
  run(30 * 60);
  assert.deepEqual(log.filter((x) => x[0] === 'warn').length, 1);
  assert.equal(log.find((x) => x[0] === 'warn')[1], 300);
  assert.equal(log.filter((x) => x[0] === 'lock').length, 1);
  assert.equal(log.at(-1)[1], 'total-exhausted');
  assert.equal(Math.round(usage[LUN].total), 1800);
  assert.equal(Math.round(usage[LUN].games.colorear), 1800);
});

test('motor: el tiempo en el menú cuenta para el total pero no para ningún juego', () => {
  const { eng, usage, run } = motor(plan());
  eng.setGame(null);
  run(120);
  eng.setGame('colorear');
  run(60);
  assert.equal(Math.round(usage[LUN].total), 180);
  assert.equal(Math.round(usage[LUN].games.colorear), 60);
});

test('motor: al agotar un juego avisa sólo de ese juego; la app sigue abierta', () => {
  const l = plan();
  l.days[1] = makeDay({ maxMinutes: 60, games: { burbujas: { enabled: true, maxMinutes: 2 } } });
  const { eng, log, run, usage } = motor(l);
  eng.setGame('burbujas');
  run(130);
  assert.ok(log.some((x) => x[0] === 'game' && x[1] === 'burbujas' && x[2] === 'game-exhausted'));
  assert.ok(!log.some((x) => x[0] === 'lock'));
  eng.setGame('formas');
  assert.equal(eng.status('formas').ok, true);
  assert.equal(Math.round(usage[LUN].games.burbujas), 130);
});

test('motor: tiempo extra desbloquea y vuelve a avisar', () => {
  const { eng, log, run } = motor(plan());
  eng.setGame('colorear');
  run(30 * 60);
  assert.equal(eng.status().ok, false);
  eng.addExtra(10);
  assert.equal(eng.status().ok, true);
  eng.check();
  run(10 * 60 - 1);
  assert.equal(log.filter((x) => x[0] === 'warn').length, 2);
});
