# Instrucciones para agentes (Codex, Claude Code u otros)

Proyecto: **Aprende y Diviértete**, una PWA de juegos para niñas y niños de 2 a 5 años.
Léelo completo antes de tocar nada, y después lee `PENDIENTES.md` (lo que falta y lo que se puede mejorar).

## Reglas que no se negocian

1. **Este proyecto está separado de cualquier otro.** Trabaja sólo dentro de esta carpeta
   (`C:\dev\aprende-y-divierte`). No leas ni modifiques otros repositorios o carpetas del equipo.
2. **Cero datos personales en el repositorio** (será público en GitHub Pages): ningún nombre real,
   correo, teléfono, ruta de usuario, dato de la niña ni de ningún negocio. La identidad de git es
   local y neutra (`Aprende y Divierte`, correo `noreply`). No la cambies ni uses la global.
3. **No hay dependencias ni paso de compilación.** HTML/CSS/JS con módulos ES. No instales paquetes,
   no agregues frameworks, CDN, fuentes ni scripts externos. La política de seguridad de `index.html`
   sólo permite archivos del propio sitio (`default-src 'self'`).
4. **Sin red salvo `catalog.json` y los archivos de juegos del propio sitio**, y nunca durante una
   sesión de juego. Sin cuentas, anuncios, compras, rastreadores, cámara, micrófono ni ubicación.
5. **Para la niña: nunca puntaje negativo, ni sonido de error, ni texto obligatorio.** Botones de
   80 px o más. Respuesta inmediata a cada toque. Soporte multitáctil. Respeta
   `prefers-reduced-motion`.
6. **Nada de publicar, hacer `git push` ni crear remotos** sin que el dueño lo pida. Tampoco
   cuentas ni servicios externos.
7. **Las huellas dependen de saltos de línea LF** (`.gitattributes`). No lo cambies.
8. **Antes de cada commit: `node tools/build.mjs`.** Reescribe `js/core/version.js`, `catalog.json` y la
   lista de `sw.js`. Si olvidas hacerlo, las tablets no detectan la versión nueva. Esos tres
   archivos generados se commitean, pero no se editan a mano.
9. Commits pequeños, en español, con el trailer de coautoría que corresponda a la herramienta.
10. Compilar no es verificar: ejecuta las pruebas (ver abajo) y mira las pantallas.

## Comandos (Node 20 o más nuevo; probado con 24)

```bash
node tools/build.mjs        # huellas + versión + caché sin conexión
npm test                    # 47 pruebas de lógica (node --test), ~2 s
npm run e2e                 # pruebas de navegador reales (Chrome o Edge instalado), ~2 min
npm run imports             # cada import pide algo que el archivo sí exporta
npm run servir              # http://localhost:8080
```

`npm run e2e` abre Chrome/Edge sin cabeza por el protocolo CDP (sin dependencias; cliente propio en
`tests/e2e/cdp.mjs`). Usa los puertos 8081–8086 y 9333–9338, y deja capturas en `.scratch/capturas/`
(ignorada por git y por el build). Define la variable `CHROME` si el navegador no está en una ruta
conocida. Mira las capturas: las pruebas no ven si algo se encima o se ve feo.

## Mapa del proyecto

```
index.html · manifest.json · sw.js · catalog.json      raíz de la PWA (sw.js y catalog.json los escribe el build)
css/base.css games.css parent.css
js/core/        app.js (orquestador: arranque, menú, juegos, descanso, álbum, bucle de tiempo)
                runtime.js (reloj, motor de límites y dificultad compartidos)
                limits.js (lógica pura: evaluate, createClock, createEngine)   difficulty.js
                storage.js (IndexedDB + respaldo, migraciones)  telemetry.js  updater.js  games.js (registro)
                audio.js (Web Audio)  mascot.js  rewards.js  celebrate.js  ui.js  icons.js  shapes.js
                palette.js  util.js  hash.js  i18n.js  version.js (generado)
js/games/       colorear/ (index.js, pictures.js, game.json) · burbujas/ · formas/ · cuenta/
js/parent/      index.js (panel) gate.js (PIN) setup.js widgets.js charts.js demo.js analytics.js tabs/*
js/i18n/es-MX.js
tools/          build.mjs servir.mjs make-icons.mjs revisar-imports.mjs release.json
tests/          *.test.mjs (lógica) · e2e/*.mjs (navegador) · fixtures/juego-ejemplo/
docs/AGREGAR_JUEGO.md · README.md · PENDIENTES.md
```

## Cosas no obvias (leer antes de cambiar)

- **Reloj de confianza** (`createClock`): nunca retrocede. Si la hora del aparato se atrasa más de
  90 s, avanza con el reloj monotónico desde el punto más alto visto. El tiempo extra con PIN salta
  el horario y el día bloqueado **a propósito** (no los juegos apagados).
- **`session` de un juego** (ver `startGame` en `app.js` y `docs/AGREGAR_JUEGO.md`): un juego exporta
  `start(contenedor, sesion)` y devuelve `{ destroy() }`. Lee `session.level` en cada ronda.
- **Estado de React-style no existe**: todo se arma con `h()` de `ui.js`. Cuidado con `append()` nativo
  y valores `null` (escribe "null" en pantalla).
- **Suscripciones al armar una pantalla** deben ir en `ui.pre`, no en `ui.cleanup`: `setScreen`
  vacía `cleanup` justo después de armar. (Ya costó un bug: el medidor de estrellas no se actualizaba.)
- **Instalación de juegos**: los archivos se descargan con `?h=<sha>` para saltarse la caché y se
  guardan en `ayd-game-<id>`; el service worker sólo mira esas cachés y la del shell.
- **En las pruebas de navegador** el reloj se simula con `Date.now` desplazado y **sólo avanza**:
  retroceder dispara el anclaje anti-trampa (y es lo correcto).
- Teléfonos y pantallas pequeñas se ven razonables pero **el objetivo es tablet** (≥ 768 px).
