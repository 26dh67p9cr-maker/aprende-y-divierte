// Registro de juegos. Para añadir un juego: crear su carpeta en js/games/<id>/ y registrarlo
// con una línea aquí (ver docs/AGREGAR_JUEGO.md). Los juegos instalados desde «Novedades»
// se registran solos al arrancar (loadInstalled).
//
// Cada juego define:  id · nombre · ícono · edad recomendada · habilidades · start(container, session)

import { storage } from './storage.js';
import { GAME_ICONS } from './icons.js';
import { APP_VERSION } from './version.js';
import { svgEl, safeImg } from './ui.js';

const registry = new Map();

export function registerGame(meta) {
  registry.set(meta.id, { bundled: false, version: APP_VERSION, minAge: 2, maxAge: 5, skills: [], icon: 'generico', ...meta });
}

// ---- Juegos que vienen con la app ----
registerGame({
  id: 'colorear',
  name: 'Colorear',
  icon: 'colorear',
  minAge: 2,
  maxAge: 6,
  skills: ['creativity', 'colors', 'fine_motor'],
  bundled: true,
  load: () => import('../games/colorear/index.js'),
});
registerGame({
  id: 'burbujas',
  name: 'Burbujas',
  icon: 'burbujas',
  minAge: 2,
  maxAge: 4,
  skills: ['fine_motor', 'attention'],
  bundled: true,
  load: () => import('../games/burbujas/index.js'),
});
registerGame({
  id: 'formas',
  name: 'Formas y colores',
  icon: 'formas',
  minAge: 2,
  maxAge: 5,
  skills: ['shapes', 'colors', 'fine_motor'],
  bundled: true,
  load: () => import('../games/formas/index.js'),
});
registerGame({
  id: 'cuenta',
  name: 'Cuenta con el gato',
  icon: 'cuenta',
  minAge: 3,
  maxAge: 5,
  skills: ['counting', 'attention'],
  bundled: true,
  load: () => import('../games/cuenta/index.js'),
});
registerGame({
  id: 'geometria-composicion',
  name: 'Taller de formas',
  icon: 'geometria',
  minAge: 3,
  maxAge: 5,
  skills: ['shapes', 'creativity', 'fine_motor'],
  bundled: true,
  load: () => import('../games/geometria-composicion/index.js'),
});
registerGame({
  id: 'laboratorio-color',
  name: 'Laboratorio de color',
  icon: 'laboratorio',
  minAge: 3,
  maxAge: 5,
  skills: ['colors', 'attention', 'creativity'],
  bundled: true,
  load: () => import('../games/laboratorio-color/index.js'),
});

export const getGame = (id) => registry.get(id);
export const allGames = () => [...registry.values()];

export function isEnabled(id) {
  const e = storage.get('games').enabled;
  if (id in e) return !!e[id];
  return !!registry.get(id)?.bundled; // los juegos instalados nacen apagados
}

export function setEnabled(id, value) {
  const g = storage.get('games');
  g.enabled[id] = !!value;
  storage.save('games');
}

/** Registra los juegos instalados desde «Novedades» (sus archivos viven en la caché del juego). */
export function loadInstalled() {
  for (const [id, rec] of Object.entries(storage.get('games').installed)) {
    registerGame({
      id,
      name: rec.name,
      iconSvg: rec.iconSvg,
      minAge: rec.minAge,
      maxAge: rec.maxAge,
      skills: rec.skills,
      version: rec.version,
      bundled: false,
      load: () => import(new URL(`../games/${id}/index.js`, import.meta.url).href),
    });
  }
}

export function unregister(id) {
  registry.delete(id);
}

/** Distancia entre la edad de la niña y la recomendada del juego (0 = justo para ella). */
export function ageFit(meta, age) {
  if (age == null) return 0;
  if (age < meta.minAge) return meta.minAge - age;
  if (age > meta.maxAge) return age - meta.maxAge;
  return 0;
}

/** Juegos que se muestran en el menú: sólo los que los papás activaron, los más adecuados primero. */
export function visibleGames(age) {
  return allGames()
    .filter((g) => isEnabled(g.id))
    .sort((a, b) => ageFit(a, age) - ageFit(b, age));
}

export function gameIcon(meta, cls = '') {
  if (meta.iconSvg) return safeImg(meta.iconSvg, cls);
  return svgEl(GAME_ICONS[meta.icon] || GAME_ICONS.generico);
}
