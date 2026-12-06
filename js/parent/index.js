// Panel para papás. Se abre desde el candado (mantener 3 s + PIN).
import { h, svgEl } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { t } from '../core/i18n.js';
import { storage } from '../core/storage.js';
import * as updater from '../core/updater.js';

const TABS = [
  { id: 'resumen', label: 'Hoy', glyph: '📊', load: () => import('./tabs/resumen.js') },
  { id: 'limites', label: 'Límites', glyph: '⏱️', load: () => import('./tabs/limites.js') },
  { id: 'uso', label: 'Uso', glyph: '📈', load: () => import('./tabs/uso.js') },
  { id: 'desempeno', label: 'Desempeño', glyph: '🌱', load: () => import('./tabs/desempeno.js') },
  { id: 'juegos', label: 'Juegos', glyph: '🎮', load: () => import('./tabs/juegos.js') },
  { id: 'ajustes', label: 'Ajustes', glyph: '⚙️', load: () => import('./tabs/ajustes.js') },
  { id: 'privacidad', label: 'Privacidad', glyph: '🔒', load: () => import('./tabs/privacidad.js') },
];

let lastTab = 'resumen';

/** Abre el panel. Devuelve una promesa que se cumple al cerrarlo. */
export function openParentPanel() {
  return new Promise((resolve) => {
    const host = document.getElementById('app');
    const content = h('main', { class: 'p-content', id: 'p-content', tabindex: '-1' });
    const nav = h('nav', { class: 'p-tabs', role: 'tablist' });
    let current = lastTab;
    let token = 0;

    const ctx = {
      go: (id) => show(id),
      refresh: () => show(current, true),
      close: () => close(),
    };

    function paintNav() {
      nav.replaceChildren(
        ...TABS.map((tab) =>
          h(
            'button',
            { class: 'p-tab' + (tab.id === current ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(tab.id === current), onClick: () => show(tab.id) },
            h('span', { class: 'p-tab-ico', 'aria-hidden': 'true' }, tab.glyph),
            h('span', {}, t(tab.label)),
            tab.id === 'juegos' && (updater.state.news.length || updater.state.appReady) ? h('i', { class: 'p-dot', 'aria-label': t('Hay novedades') }) : null,
          ),
        ),
      );
    }

    async function show(id, keepScroll = false) {
      const my = ++token;
      current = lastTab = id;
      paintNav();
      const scroll = keepScroll ? content.scrollTop : 0;
      try {
        const mod = await TABS.find((x) => x.id === id).load();
        const node = await mod.render(ctx);
        if (my !== token) return;
        content.replaceChildren(node);
        content.scrollTop = scroll;
      } catch (e) {
        console.error(e);
        if (my === token) content.replaceChildren(h('p', { class: 'p-warn' }, t('No se pudo mostrar esta sección.')));
      }
    }

    const screen = h(
      'div',
      { class: 'screen parent-ui panel' },
      h(
        'header',
        { class: 'p-head' },
        h('div', { class: 'grow' }, h('h1', {}, t('Panel para papás')), h('small', {}, t('Herramienta de apoyo · todo se guarda sólo en esta tablet'))),
        h('button', { class: 'p-btn primary close', type: 'button', onClick: () => close(), 'aria-label': t('Cerrar panel') }, svgEl(icon('close', 24)), t('Salir')),
      ),
      nav,
      content,
    );
    const unsub = updater.onUpdate(() => paintNav());
    function close() {
      unsub();
      screen.remove();
      storage.save('settings');
      resolve();
    }
    host.append(screen);
    show(current);
  });
}
