// «Desempeño»: nivel por habilidad (Iniciando / Practicando / Dominando), tendencia semanal,
// consejos y dificultad adaptativa de cada juego. Es orientativo, no un diagnóstico.
import { h } from '../../core/ui.js';
import { storage } from '../../core/storage.js';
import { rt, now } from '../../core/runtime.js';
import { allGames } from '../../core/games.js';
import { t } from '../../core/i18n.js';
import { card, chip, button, toast } from '../widgets.js';
import { skillReport } from '../analytics.js';
import { MAX_LEVEL } from '../../core/difficulty.js';

const LEVEL_KIND = { Iniciando: 'warn', Practicando: 'info', Dominando: 'good' };
const TREND = { up: ['▲', t('Mejorando esta semana'), 'good'], down: ['▼', t('Bajó un poco esta semana'), 'warn'], flat: ['＝', t('Estable'), ''] };

export async function render(ctx) {
  const [sessions, events] = await Promise.all([storage.sessions.all(), storage.events.all()]);
  const report = skillReport(events, sessions, now());
  const out = h('div', { class: 'p-stack' });

  out.append(
    h(
      'div',
      { class: 'p-disclaimer', role: 'note' },
      h('strong', {}, t('Importante: ')),
      t('Esta información es una herramienta de apoyo para acompañar el juego. No es un diagnóstico ni una evaluación del desarrollo infantil. Si tienes dudas sobre su desarrollo, consulta a su pediatra o a una especialista.'),
    ),
  );

  const cards = Object.entries(report).map(([id, r]) => {
    const tr = r.trend ? TREND[r.trend] : null;
    return h(
      'section',
      { class: 'p-skill' },
      h('div', { class: 'p-skill-head' }, h('span', { class: 'p-skill-ico' }, r.icon), h('div', { class: 'grow' }, h('strong', {}, t(r.label)), h('small', {}, t('Se trabaja en: {g}', { g: r.games }))), chip(t(r.level), LEVEL_KIND[r.level])),
      h('div', { class: 'p-line wrap' }, tr ? chip(`${tr[0]} ${tr[1]}`, tr[2]) : chip(t('Sin tendencia aún')), h('small', { class: 'p-note' }, r.enough ? t('Basado en {n} actividades de los últimos 14 días', { n: r.tasks }) : t('Todavía hay pocos datos ({n}). Mientras más juegue, más claro se ve.', { n: r.tasks }))),
      r.score != null ? h('div', { class: 'p-bar skill' }, h('i', { style: { width: Math.round(r.score) + '%' } })) : null,
      h('p', { class: 'p-tip' }, '💡 ' + t(r.tip)),
    );
  });
  out.append(card(t('Habilidades'), h('div', { class: 'p-skills' }, cards)));

  // Dificultad adaptativa
  const rows = allGames().map((g) => {
    const lvl = rt.difficulty.level(g.id);
    return h(
      'div',
      { class: 'p-game-line' },
      h('div', { class: 'grow' }, h('strong', {}, g.name), h('div', { class: 'p-dots' }, Array.from({ length: MAX_LEVEL }, (_, i) => h('i', { class: i < lvl ? 'on' : '' })))),
      h('small', {}, t('Nivel {n} de {m}', { n: lvl, m: MAX_LEVEL })),
      button(t('Reiniciar'), () => { rt.difficulty.reset(g.id); toast(t('Nivel reiniciado')); ctx.refresh(); }, { small: true }),
    );
  });
  out.append(
    card(
      t('Dificultad adaptativa'),
      h('p', { class: 'p-note' }, t('Si le va bien, cada juego sube un poco el reto (más objetos, burbujas más pequeñas). Si hay frustración —muchos errores o toques repetidos— lo baja enseguida.')),
      h('div', { class: 'p-stack tight' }, rows),
    ),
  );
  return out;
}
