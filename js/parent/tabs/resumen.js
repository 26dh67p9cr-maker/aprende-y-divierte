// «Hoy»: cuánto ha jugado frente a su límite, juego por juego, y tiempo extra con el PIN.
import { h, svgEl } from '../../core/ui.js';
import { storage } from '../../core/storage.js';
import { rt, now } from '../../core/runtime.js';
import { allGames, isEnabled, gameIcon } from '../../core/games.js';
import { WEEKDAYS } from '../../core/limits.js';
import { t } from '../../core/i18n.js';
import { fmtDuration } from '../../core/util.js';
import { card, chip, progress, button, toast } from '../widgets.js';
import { state as upd } from '../../core/updater.js';
import { APP_VERSION } from '../../core/version.js';

export const REASON_TEXT = {
  'day-blocked': 'Hoy la app está bloqueada',
  'before-window': 'Todavía no es la hora permitida',
  'after-window': 'Ya pasó el horario permitido',
  'total-exhausted': 'Se agotó el tiempo de hoy',
  'game-off': 'Apagado para hoy',
  'game-exhausted': 'Llegó a su límite de hoy',
};

const mins = (sec) => Math.round(sec / 60);

export async function render(ctx) {
  const nowMs = now();
  const status = rt.engine.status(null);
  const day = status.day;
  const u = storage.get('usage')[status.dayKey] || { total: 0, games: {}, extra: 0 };
  const cap = day.maxMinutes != null ? day.maxMinutes + (u.extra || 0) : null;
  const out = h('div', { class: 'p-stack' });

  out.append(
    card(
      t('Hoy, {dia}', { dia: WEEKDAYS[new Date(nowMs).getDay()].toLowerCase() }),
      h('div', { class: 'p-line' }, status.ok ? chip(t('Disponible'), 'good') : chip(t(REASON_TEXT[status.reason] || 'No disponible'), 'bad'), day.allowed || u.extra ? chip(`${day.from}–${day.to}`) : null, u.extra ? chip(t('+{n} min extra', { n: u.extra }), 'info') : null),
      h('div', { class: 'p-big' }, h('strong', {}, fmtDuration(u.total)), cap != null ? h('span', {}, ` ${t('de')} ${cap} min`) : h('span', {}, ` ${t('(sin límite diario)')}`)),
      cap != null ? progress(u.total, cap * 60, { label: t('Tiempo usado hoy') }) : null,
      status.ok && Number.isFinite(status.secondsLeft) ? h('p', { class: 'p-note' }, t('Le quedan {t}.', { t: fmtDuration(status.secondsLeft) })) : null,
      rt.clock.isRewound() ? h('p', { class: 'p-warn' }, t('Se detectó que la hora del dispositivo se atrasó. La app usa su reloj interno para respetar el límite de hoy.')) : null,
    ),
  );

  // Cada juego frente a su límite de hoy (bloquear uno no afecta a los demás).
  const rows = allGames().map((g) => {
    const s = rt.engine.status(g.id);
    const used = u.games?.[g.id] || 0;
    const gcfg = day.games?.[g.id];
    const gcap = gcfg?.maxMinutes != null ? gcfg.maxMinutes + (u.extra || 0) : null;
    const on = isEnabled(g.id);
    let state = chip(t('Disponible'), 'good');
    if (!on) state = chip(t('Apagado'), '');
    else if (!s.ok && s.reason !== 'day-blocked' && s.reason !== 'before-window' && s.reason !== 'after-window') state = chip(t(REASON_TEXT[s.reason]), 'bad');
    else if (!s.ok) state = chip(t('Bloqueado'), 'bad');
    return h(
      'div',
      { class: 'p-game-row' },
      h('div', { class: 'gi-sm' }, gameIcon(g)),
      h('div', { class: 'grow' }, h('div', { class: 'p-line' }, h('strong', {}, g.name), state), gcap != null ? progress(used, gcap * 60, { label: g.name }) : progress(0, 1), h('small', {}, `${fmtDuration(used)}${gcap != null ? ` ${t('de')} ${gcap} min` : ' · ' + t('sin límite propio')}`)),
    );
  });
  out.append(card(t('Juegos de hoy'), h('div', { class: 'p-stack tight' }, rows)));

  out.append(
    card(
      t('Tiempo extra'),
      h('p', { class: 'p-note' }, t('Suma minutos sólo por hoy y levanta el bloqueo del día o del horario. Un juego apagado sigue apagado.')),
      h('div', { class: 'p-line wrap' }, [10, 15, 30].map((m) =>
        button(`+${m} min`, () => {
          rt.engine.addExtra(m);
          toast(t('Se sumaron {m} minutos para hoy', { m }));
          ctx.refresh();
        }, { kind: 'primary' }),
      )),
    ),
  );

  out.append(
    card(
      t('Actualizaciones'),
      h('div', { class: 'p-line' }, upd.status === 'news' || upd.appReady ? chip(t('Hay novedades'), 'info') : upd.status === 'offline' ? chip(t('Sin conexión'), '') : chip(t('Al día'), 'good'), chip(`v${APP_VERSION}`)),
      h('div', { class: 'p-line wrap' }, button(t('Ver detalles'), () => ctx.go('juegos'))),
    ),
  );
  return out;
}
