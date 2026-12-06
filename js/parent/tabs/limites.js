// «Límites»: tabla de lunes a domingo, juegos por día, copiar reglas y excepciones por fecha.
import { h } from '../../core/ui.js';
import { storage } from '../../core/storage.js';
import { rt, now } from '../../core/runtime.js';
import { allGames, gameIcon } from '../../core/games.js';
import { WEEKDAYS, WEEKEND, WORKDAYS, makeDay, copyDay, dateKey, weekdayOf } from '../../core/limits.js';
import { t } from '../../core/i18n.js';
import { card, row, toggle, stepper, field, button, chip, confirmBox, toast } from '../widgets.js';

const save = () => storage.save('limits');
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // la semana empieza en lunes

function summary(day) {
  if (!day.allowed) return t('Bloqueado');
  const off = allGames().filter((g) => day.games?.[g.id]?.enabled === false).length;
  return `${day.maxMinutes == null ? t('sin tope') : day.maxMinutes + ' min'} · ${day.from}–${day.to}${off ? ' · ' + t('{n} juego(s) apagado(s)', { n: off }) : ''}`;
}

/** Editor de un día (o de una excepción): permitido, tope, horario y juegos con su tope. */
function dayEditor(day, { onChange }) {
  const change = () => {
    save();
    onChange?.();
  };
  const games = allGames().map((g) => {
    const cfg = (day.games[g.id] ??= { enabled: true, maxMinutes: null });
    const globallyOff = storage.get('games').enabled[g.id] === false || (!g.bundled && !(g.id in storage.get('games').enabled));
    return h(
      'div',
      { class: 'p-game-line' },
      h('div', { class: 'gi-sm' }, gameIcon(g)),
      h('div', { class: 'grow' }, h('strong', {}, g.name), globallyOff ? h('small', {}, t('Apagado en «Juegos»')) : null),
      toggle(cfg.enabled !== false, (v) => {
        cfg.enabled = v;
        change();
      }, t('Permitir {g}', { g: g.name })),
      stepper({ value: cfg.maxMinutes, min: 5, max: 240, step: 5, nullable: true, nullText: t('sin tope'), onChange: (v) => { cfg.maxMinutes = v; change(); } }),
    );
  });
  return h(
    'div',
    { class: 'p-day-body' },
    row(t('App permitida'), toggle(day.allowed, (v) => { day.allowed = v; change(); }, t('App permitida'))),
    row(t('Tiempo máximo total'), stepper({ value: day.maxMinutes, min: 5, max: 480, step: 5, nullable: true, nullText: t('sin tope'), onChange: (v) => { day.maxMinutes = v; change(); } })),
    row(t('Franja permitida'), h('div', { class: 'p-line' }, field('time', day.from, (v) => { day.from = v || '00:00'; change(); }, { 'aria-label': t('Desde') }), h('span', {}, t('a')), field('time', day.to, (v) => { day.to = v || '23:59'; change(); }, { 'aria-label': t('Hasta') }))),
    h('div', { class: 'p-sub' }, t('Juegos y minutos máximos de este día')),
    h('div', { class: 'p-stack tight' }, games),
  );
}

export async function render(ctx) {
  const limits = storage.get('limits');
  const out = h('div', { class: 'p-stack' });

  out.append(
    card(
      t('Reglas generales'),
      row(t('Aplicar límites'), toggle(limits.enabled, (v) => { limits.enabled = v; save(); toast(v ? t('Límites activados') : t('Límites apagados: no se bloqueará nada')); }, t('Aplicar límites')), t('Si los apagas, la app no se bloquea nunca.')),
      row(t('Aviso suave antes del final'), stepper({ value: limits.warnMinutes, min: 1, max: 15, step: 1, onChange: (v) => { limits.warnMinutes = v; save(); } }), t('Suena una melodía de cuna y aparece la mascota con sueño.')),
      h('p', { class: 'p-note' }, t('Todo se aplica sin internet, con el reloj de la tablet. Si alguien atrasa la hora para saltarse el límite, la app lo detecta y respeta lo ya jugado.')),
    ),
  );

  const today = new Date(now()).getDay();
  const dayCards = ORDER.map((i) => {
    const day = limits.days[i];
    const sum = h('span', { class: 'p-sum' }, summary(day));
    const det = h(
      'details',
      { class: 'p-day', open: i === today || undefined },
      h('summary', {}, h('strong', {}, WEEKDAYS[i]), i === today ? chip(t('Hoy'), 'info') : null, sum),
      dayEditor(day, { onChange: () => (sum.textContent = summary(day)) }),
      h(
        'div',
        { class: 'p-line wrap p-copy' },
        h('span', { class: 'p-note' }, t('Copiar este día a:')),
        button(t('Todos los días'), () => { copyDay(limits, i, [0, 1, 2, 3, 4, 5, 6]); save(); toast(t('Copiado a todos los días')); ctx.refresh(); }, { small: true }),
        button(t('Fines de semana'), () => { copyDay(limits, i, WEEKEND); save(); toast(t('Copiado a sábado y domingo')); ctx.refresh(); }, { small: true }),
        button(t('Lunes a viernes'), () => { copyDay(limits, i, WORKDAYS); save(); toast(t('Copiado de lunes a viernes')); ctx.refresh(); }, { small: true }),
      ),
    );
    return det;
  });
  out.append(card(t('Reglas por día de la semana'), h('div', { class: 'p-stack tight' }, dayCards)));

  // Excepciones por fecha (un viaje, una fiesta...)
  const todayKey = dateKey(now());
  const ex = Object.entries(limits.exceptions).sort(([a], [b]) => a.localeCompare(b));
  let newDate = todayKey;
  const list = ex.map(([key, day]) => {
    const sum = h('span', { class: 'p-sum' }, summary(day));
    return h(
      'details',
      { class: 'p-day' },
      h('summary', {}, h('strong', {}, key), chip(WEEKDAYS[weekdayOf(key)], ''), sum),
      dayEditor(day, { onChange: () => (sum.textContent = summary(day)) }),
      h('div', { class: 'p-line wrap p-copy' }, button(t('Quitar excepción'), async () => {
        if (await confirmBox(t('¿Quitar la excepción del {d}?', { d: key }), { danger: true, yes: t('Quitar') })) {
          delete limits.exceptions[key];
          save();
          ctx.refresh();
        }
      }, { kind: 'danger', small: true })),
    );
  });
  out.append(
    card(
      t('Excepciones para una fecha'),
      h('p', { class: 'p-note' }, t('Para un viaje o un día especial. Esa fecha usa estas reglas en lugar de las del día de la semana.')),
      list.length ? h('div', { class: 'p-stack tight' }, list) : h('p', { class: 'p-note' }, t('Todavía no hay excepciones.')),
      h(
        'div',
        { class: 'p-line wrap' },
        field('date', newDate, (v) => (newDate = v), { min: todayKey, 'aria-label': t('Fecha') }),
        button(t('Agregar excepción'), () => {
          if (!newDate) return;
          if (limits.exceptions[newDate]) return toast(t('Esa fecha ya tiene una excepción'));
          limits.exceptions[newDate] = makeDay({ ...JSON.parse(JSON.stringify(limits.days[weekdayOf(newDate)])) });
          save();
          ctx.refresh();
        }, { kind: 'primary' }),
      ),
    ),
  );
  return out;
}
