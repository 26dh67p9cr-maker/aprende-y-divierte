# Cómo agregar un juego

Un juego es una carpeta con dos archivos. No hay que tocar el núcleo de la app.

```
js/games/mi-juego/
├── game.json     nombre, versión, edades y habilidades
└── index.js      exporta  start(contenedor, sesion)  y devuelve  { destroy() }
assets/games/mi-juego/   (opcional) imágenes o SVG propios del juego
```

Hay un juego de ejemplo completo y funcional en
[`tests/fixtures/juego-ejemplo/`](../tests/fixtures/juego-ejemplo). Cópialo y cámbiale el nombre.

## 1. `game.json`

```json
{
  "id": "mi-juego",
  "name": "Mi juego",
  "version": "1.0.0",
  "bundled": false,
  "description": "Una frase para los papás.",
  "minAge": 2,
  "maxAge": 5,
  "skills": ["fine_motor", "colors"]
}
```

| Campo | Qué es |
|---|---|
| `id` | Igual al nombre de la carpeta. Minúsculas, números y guiones (2 a 32). |
| `version` | `1.2.3`. Subirla es lo que hace que aparezca «Actualizar» en el panel. |
| `bundled` | `true`: viene dentro de la app y se guarda sin conexión con ella (los cuatro juegos originales). `false`: se instala desde «Novedades» en el panel de papás. |
| `minAge` / `maxAge` | Edad recomendada. Los juegos más adecuados salen primero en el menú. |
| `skills` | Habilidades que trabaja: `fine_motor`, `colors`, `shapes`, `counting`, `attention`, `creativity`. |
| `iconSvg` | (opcional) SVG de 100 × 100 para la tarjeta. Se muestra como imagen, nunca se ejecuta. |

## 2. `index.js`

```js
import { h } from '../../core/ui.js';

export async function start(root, session) {
  // root: el <div> donde dibujas (ocupa toda la pantalla bajo la barra superior)
  const boton = h('button', { class: 'btn', type: 'button', onClick: () => {
    session.audio.good();
    session.result({ task: 'tocar', skills: ['fine_motor'], ok: true, attempts: 1 });
    session.report({ ok: true });
  } }, 'Toca');
  root.append(boton);
  return { destroy: () => boton.remove() };   // limpia temporizadores y escuchas aquí
}
```

### La sesión (`session`)

| | |
|---|---|
| `session.stage` | El mismo contenedor que `root`. |
| `session.profile` | `{ name, birth, color, animal }`. Sólo datos generales. |
| `session.accent` | Color favorito (hex). |
| `session.level` | Nivel de dificultad actual del juego, de 1 a 5. Léelo cada vez que armes una ronda: puede cambiar. |
| `session.audio` | `note(i)` (nota 0–9 de la escala), `tap()`, `pop(0..1)`, `good()`, `oops()` (suave, nunca regaña), `star()`, `success()`, `celebrate()`, `swoosh()`, `music.poke()` (arranca y mantiene la música mientras haya actividad). |
| `session.result({task, skills, ok, attempts, reactionMs, score?})` | Registra una tarea terminada. Es lo que alimenta la evaluación de habilidades. |
| `session.report({ok, attempts, score?})` | Informa a la dificultad adaptativa. Devuelve `'up'`, `'down'` o `null`. |
| `session.track(tipo, datos)` | Cualquier otro evento (ver la lista de abajo). |
| `session.reward(n)` | Da `n` estrellas: la estrella vuela al medidor y cada 8 se gana una pegatina. |
| `session.celebrate({big})` | Confeti y melodía. `big: true` añade a la mascota y el nombre de la niña. |
| `session.mascot()`, `session.nameLetters()` | La mascota y el nombre en letras animadas, para saludarla sin voz. |
| `session.exit()` | Vuelve al menú. |

### Reglas de oro para esta edad

- **Nunca hay puntaje negativo, ni sonido de error, ni «perdiste».** Equivocarse regresa la pieza o
  repite la pregunta. Usa `audio.oops()`, que es un tropiezo suave.
- **Botones de 80 px o más** y sin texto obligatorio: se entiende con íconos, color y sonido.
- **Respuesta inmediata** a cada toque (sonido o animación), aunque sea un toque «equivocado».
- Admite **varios dedos** (`pointerdown`/`pointermove`/`pointerup` por `pointerId`).
- Ofrece una **ayuda automática** si falla dos veces (ver «Formas y colores»).
- Respeta `prefers-reduced-motion` con `import { reducedMotion } from '../../core/ui.js'`.
- **Sin red**: la política de seguridad (`index.html`) sólo permite archivos del propio sitio. No
  cargues fuentes, imágenes ni scripts de otro dominio.
- Limpia todo en `destroy()` (temporizadores, `requestAnimationFrame`, escuchas globales).

## 3. Eventos de telemetría

Todo se guarda **sólo en la tablet** y se ve en las pestañas «Uso» y «Desempeño».

| Evento | Datos | Para qué |
|---|---|---|
| `result` | `{ task, skills[], ok, attempts, reactionMs?, score?, level }` | Una tarea terminada. Habilidad = promedio de `score` (o de aciertos/intentos) de los últimos 14 días. Hacen falta al menos 5 para opinar. |
| `color_used` | `{ color }` | Qué colores usa. |
| `fill_precision` | `{ hits, misses, ratio }` | Puntería al rellenar. |
| `drawing_done` | `{ pictureId, colors, durationSec }` | Un dibujo terminado. |
| `level_change` | `{ game, from, to, reason }` | Lo escribe la app cuando cambia la dificultad. |
| `frustration` | `{ kind }` | Lo escribe la app al ver 5 o más toques en 70 px en 1.5 s; baja un nivel al instante. |
| `reward` | `{ stars }` | Lo escribe la app al dar estrellas. |

`score` (0 a 1) es opcional; sin él se calcula: acertar a la primera vale 1, al segundo intento 0.6,
después 0.3, y fallar 0. La atención sale de cuánto dura cada sesión y de las señales de frustración.

## 4. Publicar

**Un juego que viene con la app** (`bundled: true`): regístralo con una línea en
[`js/core/games.js`](../js/core/games.js) (`registerGame({... load: () => import('../games/mi-juego/index.js') })`),
corre `node tools/build.mjs` y publica.

**Un juego nuevo para una app ya instalada** (`bundled: false`): basta con la carpeta.

1. Pon la carpeta en `js/games/mi-juego/` y corre `node tools/build.mjs`. Eso calcula la huella
   SHA-256 de cada archivo y la anota en `catalog.json`.
2. Publica (`git push`). 
3. En la tablet, con internet, en el panel de papás → **Juegos → Buscar actualizaciones**: aparece en
   **Novedades**. Se instala descargando sólo del propio sitio y comprobando cada huella; si una
   no coincide **no se instala nada**.
4. El juego nuevo queda **apagado**. Papá o mamá lo activan en «Mis juegos» y, si quieren, le ponen
   límite por día. Desde ahí también se puede **volver a la versión anterior** o **quitarlo**.

## 5. Probarlo

```
node tools/build.mjs     # huellas y caché
npm test                 # lógica pura (límites, reloj, dificultad, actualizador, build)
npm run e2e              # navegador real: toques, límites con hora simulada, instalación, sin conexión
```

`tests/e2e/instalar.mjs` hace exactamente el recorrido del punto 4 con el juego de ejemplo,
incluido el caso de una huella alterada.
