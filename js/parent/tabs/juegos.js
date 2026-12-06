// «Juegos»: activar o apagar cada juego, versiones, novedades del catálogo y actualizaciones.
import { h } from '../../core/ui.js';
import { storage } from '../../core/storage.js';
import { allGames, isEnabled, setEnabled, gameIcon, loadInstalled, unregister } from '../../core/games.js';
import { t } from '../../core/i18n.js';
import * as updater from '../../core/updater.js';
import { APP_BUILD, APP_VERSION } from '../../core/version.js';
import { card, chip, button, toggle, confirmBox, toast, row } from '../widgets.js';

const kb = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const when = (ms) => (ms ? new Date(ms).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : t('nunca'));

export async function render(ctx) {
  const s = updater.state;
  const out = h('div', { class: 'p-stack' });
  const statusChip = s.busy ? chip(t('Revisando…'), 'info') : s.appReady || s.appNew || s.news.length || s.status === 'news' ? chip(t('Hay novedades'), 'info') : s.status === 'offline' ? chip(t('Sin conexión'), 'warn') : s.status === 'uptodate' ? chip(t('Al día'), 'good') : chip(t('Sin revisar'), '');

  out.append(
    card(
      t('Actualizaciones'),
      h('div', { class: 'p-line wrap' }, statusChip, chip(`${t('Versión')} ${APP_VERSION}`), chip(`build ${APP_BUILD}`)),
      h('p', { class: 'p-note' }, `${t('Última revisión')}: ${when(s.lastCheck)}`),
      s.error && s.status === 'offline' ? h('p', { class: 'p-note' }, t('No hay conexión con el sitio. Todo sigue funcionando sin internet; se volverá a revisar cuando haya señal.')) : null,
      h(
        'div',
        { class: 'p-line wrap' },
        button(t('Buscar actualizaciones'), async () => { await updater.check({ manual: true }); ctx.refresh(); }, { disabled: s.busy }),
        s.appReady ? button(t('Actualizar ahora'), () => updater.applyAppUpdate(), { kind: 'primary' }) : null,
      ),
      s.appReady
        ? h('p', { class: 'p-note' }, t('Hay una versión nueva ya descargada. Se aplicará sola al cerrar la app, o ahora con el botón. No se pierde ningún dato.'))
        : s.appNew
        ? h('p', { class: 'p-note' }, t('Hay una versión nueva en el sitio: se está descargando en segundo plano.'))
        : null,
    ),
  );

  // Juegos instalados
  const list = allGames().map((g) => {
    const rec = storage.get('games').installed[g.id];
    const on = isEnabled(g.id);
    return h(
      'div',
      { class: 'p-game-card' },
      h(
        'div',
        { class: 'p-game-line' },
        h('div', { class: 'gi-sm' }, gameIcon(g)),
        h('div', { class: 'grow' }, h('strong', {}, g.name), h('small', {}, `${t('Versión')} ${g.version} · ${t('edad')} ${g.minAge}–${g.maxAge}`), g.bundled ? chip(t('Incluido'), '') : chip(t('Instalado'), 'info')),
        toggle(on, (v) => { setEnabled(g.id, v); toast(v ? t('{g} activado. Revisa sus límites en «Límites».', { g: g.name }) : t('{g} apagado', { g: g.name })); }, t('Mostrar {g}', { g: g.name })),
      ),
      !g.bundled && rec
        ? h(
            'div',
            { class: 'p-line wrap' },
            rec.prevVersion
              ? button(t('Volver a la versión {v}', { v: rec.prevVersion }), async () => {
                  if (!(await confirmBox(t('¿Volver a la versión {v}? Se aplica al reiniciar la app.', { v: rec.prevVersion })))) return;
                  try {
                    await updater.rollbackGame(g.id);
                    toast(t('Listo. Cierra y abre la app para usar la versión anterior.'));
                  } catch {
                    toast(t('No se pudo volver atrás'));
                  }
                  ctx.refresh();
                }, { small: true })
              : null,
            button(t('Quitar juego'), async () => {
              if (!(await confirmBox(t('¿Quitar «{g}» de la tablet? Podrás volver a instalarlo desde Novedades.', { g: g.name }), { danger: true, yes: t('Quitar') }))) return;
              await updater.removeGame(g.id);
              unregister(g.id);
              toast(t('Juego quitado'));
              ctx.refresh();
            }, { kind: 'danger', small: true }),
          )
        : null,
    );
  });
  out.append(card(t('Mis juegos'), h('p', { class: 'p-note' }, t('Sólo se muestran en el menú de la niña los juegos que estén activados aquí.')), h('div', { class: 'p-stack tight' }, list)));

  // Novedades
  const news = s.news;
  const novCard = card(
    t('Novedades'),
    news.length
      ? h('div', { class: 'p-stack tight' }, news.map((n) => newsItem(n, ctx)))
      : h('p', { class: 'p-note' }, s.lastCheck ? t('No hay juegos nuevos por ahora.') : t('Pulsa «Buscar actualizaciones» cuando haya internet para ver si hay juegos nuevos.')),
  );
  out.append(novCard);
  return out;
}

function newsItem(n, ctx) {
  const bar = h('div', { class: 'p-bar' }, h('i', { style: { width: '0%' } }));
  bar.hidden = true;
  const btn = button(n.kind === 'update' ? t('Actualizar a {v}', { v: n.version }) : t('Instalar'), async () => {
    btn.disabled = true;
    bar.hidden = false;
    try {
      await updater.installGame(n.id, { onProgress: (p) => (bar.firstChild.style.width = Math.round(p * 100) + '%') });
      const g = storage.get('games');
      loadInstalled();
      toast(n.kind === 'update' ? t('Actualizado. Se aplica al reiniciar la app.') : t('Instalado. Queda APAGADO: actívalo en «Mis juegos» y define sus límites.'));
      ctx.refresh();
      void g;
    } catch (e) {
      btn.disabled = false;
      bar.hidden = true;
      toast(t('No se pudo instalar: {m}', { m: String(e.message || e) }));
    }
  }, { kind: 'primary' });
  return h(
    'div',
    { class: 'p-game-card' },
    h('div', { class: 'p-game-line' }, h('div', { class: 'grow' }, h('strong', {}, n.name), h('small', {}, `${n.kind === 'update' ? t('Actualización') + ' ' + n.from + ' → ' : t('Juego nuevo') + ' '}${n.version} · ${kb(n.size)}`), n.description ? h('small', {}, n.description) : null), btn),
    bar,
  );
}
