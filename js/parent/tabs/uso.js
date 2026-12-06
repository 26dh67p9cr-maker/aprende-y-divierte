// «Uso»: tiempo por día, por juego, horas de mayor uso, racha y exportación. Todo local.
import { h } from '../../core/ui.js';
import { download } from '../../core/ui.js';
import { storage } from '../../core/storage.js';
import { now } from '../../core/runtime.js';
import { allGames, getGame } from '../../core/games.js';
import { dateKey, weekdayOf } from '../../core/limits.js';
import { t } from '../../core/i18n.js';
import { fmtDuration } from '../../core/util.js';
import { card, button, chip, confirmBox, toast } from '../widgets.js';
import { barChart, hBars } from '../charts.js';
import { dailyTotals, totalsByGame, hourHistogram, streak, averageDaily, toCsv, sessionRows, eventRows } from '../analytics.js';
import { loadDemoData } from '../demo.js';

let range = 7;
const COLORS = { colorear: '#ff8a1f', burbujas: '#35a7ff', formas: '#8a5cff', cuenta: '#12c6b8' };
const nameOf = (id) => getGame(id)?.name || id;
const DAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export async function render(ctx) {
  const nowMs = now();
  const [sessions, events] = await Promise.all([storage.sessions.all(), storage.events.all()]);
  const out = h('div', { class: 'p-stack' });
  const hasDemo = sessions.some((s) => s.demo);

  out.append(
    h(
      'div',
      { class: 'p-line wrap' },
      [7, 30].map((n) => button(t('Últimos {n} días', { n }), () => { range = n; ctx.refresh(); }, { kind: range === n ? 'primary' : '' })),
      hasDemo ? chip(t('Hay datos de demostración'), 'info') : null,
    ),
  );

  const limits = storage.get('limits');
  const days = dailyTotals(sessions, range, nowMs).map((d) => ({
    label: range > 14 ? d.key.slice(8) : `${DAYS[weekdayOf(d.key)]} ${d.key.slice(8)}`,
    value: d.sec / 60,
    color: d.key === dateKey(nowMs) ? '#ff8a1f' : '#35a7ff',
  }));
  const total = days.reduce((a, d) => a + d.value, 0);
  const avgSec = averageDaily(sessions, range, nowMs);
  const dayLimit = limits.days[new Date(nowMs).getDay()].maxMinutes;

  out.append(
    card(
      t('Tiempo por día'),
      barChart({ data: days, limit: dayLimit, labelEvery: range > 14 ? 3 : 1, ariaLabel: t('Minutos jugados por día') }),
      h('div', { class: 'p-line wrap' }, chip(t('Total: {t}', { t: fmtDuration(total * 60) })), chip(t('Promedio diario: {t}', { t: fmtDuration(avgSec) })), chip(t('Racha: {n} día(s)', { n: streak(sessions, nowMs) }), 'good')),
      dayLimit != null ? h('p', { class: 'p-note' }, t('La línea roja es el límite de hoy ({n} min).', { n: dayLimit })) : null,
    ),
  );

  const byGame = totalsByGame(sessions, range, nowMs);
  out.append(
    card(
      t('Tiempo por juego'),
      byGame.length ? hBars(byGame.map((g) => ({ label: nameOf(g.gameId), value: g.sec / 60, color: COLORS[g.gameId] }))) : h('p', { class: 'p-note' }, t('Todavía no hay sesiones en este periodo.')),
    ),
  );

  const medals = ['🥇', '🥈', '🥉'];
  out.append(
    card(
      t('Juegos favoritos'),
      byGame.length
        ? h('ol', { class: 'p-fav' }, byGame.slice(0, 3).map((g, i) => h('li', {}, h('span', {}, medals[i]), h('strong', {}, nameOf(g.gameId)), h('small', {}, fmtDuration(g.sec)))))
        : h('p', { class: 'p-note' }, t('Aún no hay favoritos.')),
    ),
  );

  const hist = hourHistogram(sessions, range, nowMs);
  const peak = hist.indexOf(Math.max(...hist));
  out.append(
    card(
      t('Horas del día de mayor uso'),
      barChart({ data: hist.map((s, hr) => ({ label: String(hr), value: s / 60, color: hr === peak && s > 0 ? '#ff5fb7' : '#8a5cff' })), labelEvery: 3, height: 170, ariaLabel: t('Minutos por hora del día') }),
      Math.max(...hist) > 0 ? h('p', { class: 'p-note' }, t('Juega más hacia las {h}:00.', { h: peak })) : null,
    ),
  );

  // Datos: exportar, demostración y borrar
  const stamp = dateKey(nowMs);
  out.append(
    card(
      t('Tus datos'),
      h('p', { class: 'p-note' }, t('Todo vive sólo en esta tablet. Puedes llevártelo o borrarlo cuando quieras.')),
      h(
        'div',
        { class: 'p-line wrap' },
        button(t('Exportar JSON'), async () => download(`aprende-${stamp}.json`, JSON.stringify(await storage.exportAll(), null, 2), 'application/json')),
        button(t('CSV de sesiones'), () => download(`sesiones-${stamp}.csv`, toCsv(sessionRows(sessions), ['id', 'fecha', 'inicio', 'fin', 'duracion_s', 'juego', 'nivel', 'toques', 'toques_repetidos']), 'text/csv')),
        button(t('CSV de eventos'), () => download(`eventos-${stamp}.csv`, toCsv(eventRows(events), ['sesion', 'juego', 'momento', 'tipo', 'datos']), 'text/csv')),
      ),
      h(
        'div',
        { class: 'p-line wrap' },
        button(t('Cargar datos de demostración'), async () => {
          const r = await loadDemoData(nowMs);
          toast(t('Se cargaron {s} sesiones de ejemplo', { s: r.sessions }));
          ctx.refresh();
        }),
        hasDemo ? button(t('Quitar datos de demostración'), async () => { await storage.deleteDemo(); toast(t('Datos de demostración quitados')); ctx.refresh(); }) : null,
        button(t('Borrar todos los datos de uso'), async () => {
          if (await confirmBox(t('Se borrarán las sesiones, eventos, niveles y estrellas. Los ajustes y el PIN se conservan. ¿Continuar?'), { danger: true, yes: t('Sí, borrar') })) {
            await storage.clearUsage({ drawings: false });
            toast(t('Datos de uso borrados'));
            ctx.refresh();
          }
        }, { kind: 'danger' }),
      ),
    ),
  );
  return out;
}
