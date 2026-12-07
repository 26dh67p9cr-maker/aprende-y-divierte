// Arranque y navegación: menú, juegos, pantalla de descanso, álbum de pegatinas y panel de papás.

import { h, svgEl, animateOnce } from './ui.js';
import { sleep } from './util.js';
import { icon } from './icons.js';
import { storage } from './storage.js';
import { loadLang, t } from './i18n.js';
import { audio } from './audio.js';
import { telemetry } from './telemetry.js';
import { rt, initRuntime, persistNow, profile, accent, age } from './runtime.js';
import { prioritizeGames, selectedLearningGoals } from './learning.js';
import { getGame, visibleGames, loadInstalled, gameIcon } from './games.js';
import { createMascot, mascotMood, nameLetters } from './mascot.js';
import { celebrate } from './celebrate.js';
import { addStars, progress, onRewards, stickerAt, TOTAL_STICKERS } from './rewards.js';
import { shapeSvg } from './shapes.js';
import * as updater from './updater.js';
import { lockButton } from '../parent/gate.js';

const app = document.getElementById('app');
const IDLE_MS = 120_000; // sin tocar la pantalla 2 minutos: deja de contar el tiempo
let welcomePlayed = false;

const ui = { mode: 'boot', screen: null, game: null, instance: null, cleanup: [], pre: [], banner: null, warnUntil: 0 };
let lastInput = performance.now();

// ---------- Utilidades de pantalla ----------
function setScreen(el, mode) {
  ui.cleanup.splice(0).forEach((fn) => fn());
  ui.cleanup.push(...ui.pre.splice(0)); // lo que se suscribió al armar esta pantalla vive hasta que se cambie
  ui.screen?.remove();
  ui.screen = el;
  ui.mode = mode;
  app.append(el);
}

function applyAudio() {
  const s = storage.get('settings');
  audio.set({ master: s.master, music: s.music, sfx: s.sfx, musicOn: s.musicOn, muted: s.muted, voiceOn: s.voiceOn, hapticsOn: s.hapticsOn });
}

function starsMeter({ compact = false } = {}) {
  const el = h('div', { class: 'stars-meter', 'aria-label': t('Estrellas') });
  const paint = () => {
    const p = progress();
    el.replaceChildren(
      svgEl(icon('star', 26)),
      ...(compact ? [] : Array.from({ length: p.perSticker }, (_, i) => h('span', { class: 'slot' + (i < p.inCycle ? ' on' : '') }))),
      h('span', { class: 'count' }, compact ? `${p.inCycle}/${p.perSticker}` : String(p.stickers)),
    );
  };
  paint();
  ui.pre.push(
    onRewards(() => {
      paint();
      animateOnce(el, 'pulse', 700);
    }),
  );
  return el;
}

// ---------- Menú ----------
function showHome() {
  const prof = profile();
  const acc = accent();
  const mascot = createMascot({ accent: acc, size: 124 });
  mascotMood(mascot, 'waving', 2600);
  const childAge = age();
  const selectedGoals = selectedLearningGoals(prof.goals);
  const games = prioritizeGames(visibleGames(childAge), prof.goals, childAge);
  const recommendedId = games.find((game) => rt.engine.status(game.id).ok)?.id || games[0]?.id;

  // Hasta cuatro juegos usan dos columnas; cinco o seis aprovechan tres en tablet.
  const grid = h('div', { class: 'home-grid', style: { '--cols': games.length <= 4 ? 2 : games.length <= 6 ? 3 : 4 } });
  const gameCopy = {
    colorear: t('Pinta, combina y crea'),
    burbujas: t('¡Tócalas y hazlas volar!'),
    formas: t('Encuentra dónde va cada forma'),
    cuenta: t('Cuenta con nuestro gatito'),
    'geometria-composicion': t('Construye un dibujo con formas'),
    'laboratorio-color': t('Mezcla y descubre colores'),
  };
  games.forEach((g, i) => {
    const status = rt.engine.status(g.id);
    const resting = !status.ok;
    const card = h(
      'button',
      { class: `game-card tint-${i % 5}` + (resting ? ' resting' : ''), type: 'button', style: { '--i': i }, 'aria-label': g.name, 'data-game': g.id },
      h('div', { class: 'gi' }, gameIcon(g)),
      h('span', { class: 'game-card-copy' }, g.id === recommendedId ? h('span', { class: 'game-plan-tag' }, t('Tu aventura recomendada')) : null, h('strong', {}, g.name), h('small', {}, resting ? t('Volvemos a jugar pronto') : (gameCopy[g.id] || t('¡Vamos a jugar!')))),
      h('span', { class: 'game-play', html: icon('play', 22), 'aria-hidden': 'true' }),
      resting ? h('span', { class: 'zz', html: icon('moon', 36) }) : null,
    );
    card.addEventListener('click', () => {
      if (resting) {
        audio.oops();
        animateOnce(card, 'shake', 500);
        return;
      }
      audio.note(i * 2);
      startGame(g.id);
    });
    grid.append(card);
  });

  const screen = h(
    'div',
    { class: 'screen home' },
    h('div', { class: 'home-head' },
      h('div', { class: 'hello' }, mascot, h('div', { class: 'home-greeting' }, h('span', {}, t('¡Hola!')), nameLetters(prof.name, { accent: acc }))),
      h('div', { class: 'home-copy' }, h('h1', {}, t('¿Qué aventura elegimos?')), h('p', {}, selectedGoals.length
        ? t('Hoy exploramos {goal}; el primer juego sigue sus metas.', { goal: t(selectedGoals[0].label) })
        : t('Juegos recomendados para su edad. Elige la aventura que más te llame.'))),
      starsMeter(),
    ),
    grid,
    h('button', { class: 'btn album-btn', type: 'button', 'aria-label': t('Mis pegatinas'), onClick: () => { audio.tap(); showAlbum(); } }, svgEl(icon('book', 34)), h('span', {}, t('Mis pegatinas'))),
    lockButton({ onOpen: openPanel }),
  );
  setScreen(screen, 'home');
  const welcomeOnFirstTouch = (e) => {
    if (welcomePlayed || e.target.closest?.('.corner-btn')) return;
    welcomePlayed = true;
    screen.removeEventListener('pointerdown', welcomeOnFirstTouch);
    if (prof.animal === 'gato') audio.meow({ when: 0.04 });
    audio.intro();
    audio.sayWelcome(prof.name);
  };
  screen.addEventListener('pointerdown', welcomeOnFirstTouch, { passive: true });
  rt.engine.setGame(null);
  // la mascota saluda de nuevo de vez en cuando
  const timer = setInterval(() => mascotMood(mascot, 'waving', 2200), 14000);
  ui.cleanup.push(() => clearInterval(timer));
}

// ---------- Juegos ----------
async function startGame(id) {
  const meta = getGame(id);
  if (!meta) return;
  const st = rt.engine.status(id);
  if (!st.ok) return;

  const stage = h('div', { class: 'game-stage' });
  const moon = h('div', { class: 'moon-ring', hidden: true, html: icon('moon', 38) });
  const muteBtn = h('button', { class: 'btn round', type: 'button', 'aria-label': t('Silencio'), onClick: () => {
    const muted = audio.toggleMute();
    storage.get('settings').muted = muted;
    storage.save('settings');
    paintMute();
    if (!muted) audio.tap();
  } });
  const paintMute = () => {
    muteBtn.replaceChildren(svgEl(icon(audio.muted ? 'soundOff' : 'soundOn', 42)));
    muteBtn.classList.toggle('on', audio.muted);
  };
  paintMute();
  const homeBtn = h('button', { class: 'btn round', type: 'button', 'aria-label': t('Inicio'), onClick: () => { audio.tap(); exitGame(); } }, svgEl(icon('home', 44)));
  const meter = starsMeter({ compact: true });
  const topbar = h('div', { class: 'topbar' }, homeBtn, h('div', { class: 'spacer' }), moon, meter, muteBtn);
  const screen = h('div', { class: 'screen game-screen', 'data-game': id }, topbar, stage);
  setScreen(screen, 'game');
  ui.game = meta;
  ui.moon = moon;

  const levelNow = () => rt.difficulty.level(id);
  telemetry.startSession(id, levelNow());
  rt.engine.setGame(id);
  stage.addEventListener('pointerdown', (e) => telemetry.touch(e.clientX, e.clientY), { capture: true, passive: true });

  const session = {
    game: meta,
    stage,
    profile: { ...profile() },
    accent: accent(),
    get level() {
      return levelNow();
    },
    audio,
    t,
    track: (type, data) => telemetry.track(type, data),
    result: (r) => telemetry.result(r),
    /** Informa un resultado a la dificultad adaptativa. Devuelve 'up' | 'down' | null. */
    report: (outcome) => rt.difficulty.report(id, outcome),
    reward: (n = 1) => reward(n, screen, meter),
    celebrate: (opts = {}) => celebrate(screen, { ...opts, profile: profile(), accent: accent() }),
    mascot: (opts) => createMascot({ accent: accent(), ...opts }),
    mood: mascotMood,
    nameLetters: (opts) => nameLetters(profile().name, { accent: accent(), ...opts }),
    exit: () => exitGame(),
  };
  try {
    const mod = await meta.load();
    ui.instance = await mod.start(stage, session);
  } catch (e) {
    console.error('No se pudo iniciar el juego', id, e); // la niña nunca ve un error
    exitGame();
  }
}

function endGameSession() {
  try {
    ui.instance?.destroy?.();
  } catch (e) {
    console.error(e);
  }
  ui.instance = null;
  ui.game = null;
  ui.moon = null;
  telemetry.endSession();
  audio.music.stop(0.6);
  persistNow();
}

function exitGame() {
  if (ui.mode !== 'game') return;
  endGameSession();
  showHome();
}

/** Una estrella: vuela hasta el medidor y, cada cierto número, gana una pegatina. */
async function reward(n, screen, meter) {
  const r = addStars(n);
  audio.star();
  try {
    const from = screen.getBoundingClientRect();
    const to = meter.getBoundingClientRect();
    const fly = h('div', { class: 'fly-star', html: icon('star', 64) });
    screen.append(fly);
    const x0 = from.width / 2 - 32;
    const y0 = from.height / 2 - 32;
    await fly.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(0.3)`, opacity: 0 },
        { transform: `translate(${x0}px, ${y0}px) scale(1.4)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(0.6)`, opacity: 1 },
      ],
      { duration: 900, easing: 'ease-in-out' },
    ).finished;
    fly.remove();
  } catch {}
  if (r.newStickers.length) await showNewSticker(r.newStickers[0], screen);
  return r;
}

async function showNewSticker(i, host) {
  const s = stickerAt(i);
  audio.celebrate();
  const m = createMascot({ accent: accent(), size: 150 });
  mascotMood(m, 'cheer', 2600);
  const card = h('div', { class: 'celebrate-card' }, m, h('div', { class: 'sticker-big', html: shapeSvg(s.shape, { fill: s.color, size: 150, strokeWidth: 5 }) }), nameLetters(profile().name, { accent: accent() }));
  const layer = h('div', { class: 'celebrate' }, card);
  host.append(layer);
  await sleep(3200);
  layer.remove();
}

// ---------- Álbum ----------
function showAlbum() {
  const p = progress();
  const slots = Array.from({ length: TOTAL_STICKERS }, (_, i) => {
    if (i < p.stickers) {
      const s = stickerAt(i);
      return h('div', { class: 'sticker-slot got', html: shapeSvg(s.shape, { fill: s.color, size: 80, strokeWidth: 5 }) });
    }
    return h('div', { class: 'sticker-slot' });
  });
  const screen = h(
    'div',
    { class: 'screen' },
    h('div', { class: 'topbar' }, h('button', { class: 'btn round', type: 'button', 'aria-label': t('Inicio'), onClick: () => { audio.tap(); showHome(); } }, svgEl(icon('home', 44))), h('div', { class: 'spacer' }), starsMeter()),
    h('div', { class: 'album-grid' }, slots),
  );
  setScreen(screen, 'album');
}

// ---------- Descanso (límite alcanzado) ----------
function showLock(reason) {
  if (ui.mode === 'game') endGameSession();
  if (ui.mode === 'lock') return;
  const prof = profile();
  const acc = accent();
  const morning = reason === 'before-window';
  const m = createMascot({ accent: acc, size: 190 });
  mascotMood(m, morning ? 'sleepy' : 'waving', 4000);
  if (!morning) setTimeout(() => mascotMood(m, 'sleepy'), 4200);
  const stars = Array.from({ length: 9 }, (_, i) => h('span', { class: 'twinkle', style: { left: `${8 + ((i * 37) % 84)}%`, top: `${6 + ((i * 53) % 70)}%`, '--d': (i % 5) * 0.5 }, html: icon('star', 22 + (i % 3) * 8) }));
  const screen = h(
    'div',
    { class: 'screen lock-screen' },
    ...stars,
    h('div', { class: 'moon', html: icon('moon', 96) }),
    m,
    nameLetters(prof.name, { accent: acc, cls: 'big' }),
    lockButton({ onOpen: openPanel }),
  );
  setScreen(screen, 'lock');
  if (!morning) audio.bye();
  // se desbloquea sola cuando llega el momento (hora permitida o día siguiente)
  const poll = setInterval(() => {
    if (rt.engine.status(null).ok) {
      clearInterval(poll);
      rt.engine.check();
      showHome();
    }
  }, 10_000);
  ui.cleanup.push(() => clearInterval(poll));
}

// ---------- Aviso suave de poco tiempo ----------
function showSleepyBanner() {
  ui.banner?.remove();
  const m = createMascot({ accent: accent(), size: 64 });
  mascotMood(m, 'sleepy');
  const el = h('div', { class: 'sleepy-banner', role: 'status' }, m, h('span', { html: icon('moon', 44) }));
  app.append(el);
  ui.banner = el;
  ui.warnUntil = performance.now() + 60_000;
  if (ui.moon) ui.moon.hidden = false;
  setTimeout(() => el.remove(), 6300);
}

// ---------- Panel de papás ----------
async function openPanel() {
  const previous = ui.mode;
  if (ui.mode === 'game') return;
  ui.mode = 'panel';
  persistNow();
  const { openParentPanel } = await import('../parent/index.js');
  await openParentPanel();
  applyAudio();
  persistNow();
  // al cerrar, se vuelve a decidir qué pantalla toca (por si cambiaron límites o dieron tiempo extra)
  ui.mode = previous;
  const st = rt.engine.check();
  if (st && st.ok === false && st.reason && ['day-blocked', 'before-window', 'after-window', 'total-exhausted'].includes(st.reason)) {
    ui.mode = 'home';
    showLock(st.reason);
  } else if (previous === 'lock') {
    showHome();
  } else {
    showHome();
  }
}

// ---------- Cronómetro de uso ----------
let lastMono = performance.now();
function loop() {
  const m = performance.now();
  const dt = Math.min(2, (m - lastMono) / 1000);
  lastMono = m;
  const visible = !document.hidden;
  const counting = visible && (ui.mode === 'home' || ui.mode === 'game' || ui.mode === 'album') && m - lastInput < IDLE_MS;
  if (counting) {
    rt.engine.tick(dt);
    if (ui.mode === 'game') telemetry.addActive(dt);
    if (ui.moon && ui.warnUntil && m > ui.warnUntil) ui.moon.hidden = true;
  }
}

// ---------- Arranque ----------
function bindGlobal() {
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('selectstart', (e) => {
    if (!e.target.parentElement?.closest?.('.parent-ui')) e.preventDefault();
  });
  document.addEventListener('dragstart', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  for (const ev of ['pointerdown', 'keydown']) {
    document.addEventListener(ev, () => {
      lastInput = performance.now();
      audio.unlock();
    }, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      telemetry.flush(true);
      persistNow();
    }
    lastMono = performance.now();
  });
  addEventListener('pagehide', () => {
    telemetry.flush(true);
    persistNow();
  });
}

async function boot() {
  await storage.init();
  await loadLang(storage.get('settings').lang);
  applyAudio();
  await audio.loadAssets();
  initRuntime({
    onWarn: () => {
      audio.warn();
      showSleepyBanner();
    },
    onLock: (reason) => showLock(reason),
    onGameLimit: (gameId) => {
      if (ui.mode === 'game' && ui.game?.id === gameId) {
        audio.bye();
        exitGame();
      }
    },
  });
  loadInstalled();
  bindGlobal();

  if (!profile().setupDone || !storage.get('pin')) {
    document.getElementById('boot')?.remove();
    ui.mode = 'setup';
    const { runSetup } = await import('../parent/setup.js');
    await runSetup();
  }
  document.getElementById('boot')?.remove();

  ui.mode = 'home';
  const st = rt.engine.check();
  if (ui.mode !== 'lock') {
    if (st && st.ok === false) showLock(st.reason);
    else showHome();
  }
  setInterval(loop, 1000);

  await updater.init({ canCheck: () => ui.mode === 'home' || ui.mode === 'lock' });
  // Busca novedades con calma y sólo en el menú: nunca durante una sesión de juego.
  setTimeout(() => {
    const stale = Date.now() - (updater.state.lastCheck || 0) > 6 * 3600 * 1000;
    if (stale) updater.check();
  }, 8000);
  addEventListener('online', () => setTimeout(() => updater.check(), 3000));
  storage.pruneOld(400);
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('boot')?.replaceChildren(h('p', { style: { color: '#2b2350', fontFamily: 'sans-serif', textAlign: 'center', padding: '20px' } }, 'No se pudo iniciar. Cierra y vuelve a abrir la app.'));
});

// Para pruebas: permite a los scripts de verificación mirar el estado.
window.__ayd = { ui, rt, storage };
