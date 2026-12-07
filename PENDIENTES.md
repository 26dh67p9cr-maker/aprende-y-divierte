# Pendientes y mejoras

Estado al **6 dic 2026**: seis juegos incluidos, con build offline válido. Las 47 pruebas de lógica y
los cinco grupos de pruebas de navegador pasan en Chrome emulando tablet y teléfono. La suite fija
el reloj de prueba a las 10:00 para respetar el horario de juego de la app. 13 commits; no hay remoto.

Prioridad: **A** = bloquea publicar/usar con confianza · **B** = importante · **C** = mejora.

---

## 1. Pasos del dueño (no los hace un agente)

| | Qué | Notas |
|---|---|---|
| A | Crear una cuenta de GitHub **nueva**, con correo nuevo y sin datos personales | Nada del negocio |
| A | `git config user.name` y `user.email` **locales** a esta carpeta con la identidad nueva (correo `…@users.noreply.github.com`) | Hoy hay una identidad neutra de relleno |
| A | `git remote add origin …`, `git push -u origin main`, activar GitHub Pages (rama `main`, raíz) | Pasos exactos en `README.md` |
| A | Instalar en la tablet real y hacer el asistente inicial allí | Lo registrado en `localhost` NO viaja a la tablet |
| A | Poner la tablet en modo avión y comprobar que abre y juega | |
| B | Probar «Fijar pantalla» (Android) o «Acceso guiado» (iPad) con la tablet real | Instrucciones en README |
| B | Decidir si el repositorio será público (Pages gratis lo requiere) | Si no, hace falta plan de pago o Cloudflare Pages/Netlify |

## 2. Verificación que NO se hizo (hacerla primero)

- **A · Sonido.** Aún falta escuchar en Android/iPad el saludo instrumental, las burbujas por capas,
  el maullido CC0, la bienvenida con voz local, y los Foley de los diez materiales. Revisar volumen,
  que no haya clics ni sorpresas de volumen, que nada suene a regaño y que la música se apague tras 9 s.
- **A · Dispositivo real**: Android (Chrome) y iPad (Safari). Safari tiene reglas propias: `AudioContext`
  hasta el primer toque, `display: fullscreen` no se respeta en iOS (usa `standalone`), el
  service worker y la caché pueden purgarse tras días sin uso, `navigator.storage.persist()` no existe
  igual. Probar instalación, sin conexión, rotación, y el candado de 3 s con el dedo.
- **B · Pruebas e2e que faltan** (la lógica pura sí está probada en Node, la interfaz no):
  - Resolver una composición completa en Taller de formas y comprobar el traspaso de su guía a Colorear.
  - Completar y reintentar los tres retos de Laboratorio de color con toques reales.
  - Aplicar una **versión nueva de la app**: SW en espera → «Actualizar ahora» y «al cerrar la app».
  - **Rollback** y **quitar** un juego instalado desde el panel.
  - **Exportar JSON/CSV** y **Borrar todo** (pestaña Uso); «Quitar datos de demostración».
  - Límites: minutos propios por juego (`game-exhausted`), excepciones por fecha, botones
    «Copiar este día a…», aviso suave de 5 min (`onWarn` + banner), pantalla de despedida con `bye`.
  - **Cambiar PIN**, bloqueo tras 5 intentos fallidos (1, 2, 4… hasta 15 min) y su reinicio.
  - Cuenta con el gato: la rama de **dos errores seguidos** (el gato cuenta con ella).
  - Formas: **pista automática** tras dos fallos; modo color (niveles 3+); soltar la pieza fuera.
  - Dificultad adaptativa: subir y bajar de nivel de verdad (hoy sólo hay pruebas unitarias),
    y que `frustration` (≥5 toques en 70 px en 1.5 s) baje el nivel.
  - Colorear: deshacer, borrar con confirmación de dos toques, reabrir un dibujo de la galería,
    guardado automático al salir (`destroy`), tope de 60 dibujos.
  - Evaluación de habilidades con datos reales (hoy sólo con datos de demostración).
- **B · Accesibilidad.** Falta revisar con lector de pantalla (TalkBack/VoiceOver), navegación por
  teclado en el panel, contraste en todos los estados, y `prefers-reduced-motion` en burbujas/formas/cuenta
  (sólo está cubierto en celebraciones, ripple y pulso de Colorear).
- **C · Rendimiento** en una tablet de gama baja: Burbujas (hasta 8 burbujas con `transform` por frame),
  confeti en canvas, miniaturas PNG de 300 px, `getBBox`/`elementsFromPoint` al pintar.

## 3. Defectos conocidos o dudas

- **B** `Panel → Juegos → Actualizaciones` mostró «Al día» justo después de reconstruir el sitio con un
  build nuevo (en la prueba de instalación). Revisar `check()` en `updater.js`: el estado debería decir
  que hay versión nueva de la app cuando `catalog.app.build !== APP_BUILD`, no sólo cuando el SW lo detecta.
- **B** `Formas y colores` calcula las posiciones **una vez por ronda** (`newRound`). Si la pantalla gira
  a mitad de ronda las piezas quedan mal. Recalcular con `ResizeObserver` o reiniciar la ronda al girar.
- **B** `Cuenta con el gato` también calcula la distribución al empezar la ronda (mismo problema al girar).
- **B** Burbujas: sólo se informan a la dificultad los resultados «reventada» y «escapada (0.5)». Con un
  niño pasivo nunca baja el nivel. Considerar medir toques al fondo.
- **B** Telemetría: `session.result` se guarda **por cada toque** en Colorear (`task: 'fill'`) y en
  Burbujas. Crece rápido. `pruneOld(400)` borra a los 400 días; valorar agregar por sesión o limitar.
- **C** El asistente usa `new Date().toISOString().slice(0, 10)` como `max` de la fecha de nacimiento
  (UTC). Cerca de medianoche puede permitir «mañana». Usar la fecha local (`dateKey` de `limits.js`).
- **C** `Aviso de que el PIN no se puede recuperar` está en Ajustes y README; no hay ninguna vía de
  recuperación. Decidir si se quiere una pregunta de seguridad o una clave de recuperación impresa
  (hoy la única salida es borrar los datos del sitio).
- **C** `tests/e2e/explorar.mjs` y `formatos.mjs` son scripts de exploración/capturas, no pruebas con
  aserciones; `todo.mjs` no los corre. Convertir `formatos.mjs` en prueba (sin desbordes horizontales).
- **C** README dice que `python3 -m http.server` también sirve; no se probó (en esta máquina el
  `python` es el acceso directo de la Tienda).
- **C** Las pruebas e2e usan puertos fijos y dejan Chrome si el proceso se corta con Ctrl+C a medias.

## 4. Funciones que se pidieron y están a medias o simplificadas

- **Música suave «al pintar»**: existe (generativa, caja de música, se enciende con la actividad). No hay
  melodía compuesta ni selección de pista; sólo volumen y encendido en Ajustes.
- **Límite «por día o turno»**: la regla es por día (y por juego dentro del día). No hay
  «turnos» de varias franjas en el mismo día.
- **Evaluación**: la habilidad *atención* se deduce de duración de sesión y frustración, no de una tarea
  propia. Los umbrales (≥5 tareas, 45/75 puntos, ±5 de tendencia) son criterio, no validación pedagógica.
- **Idiomas**: sólo `es-MX`. La arquitectura está lista (`js/i18n/`, `t()`), pero no hay segundo idioma ni
  extracción automática de textos; varios textos dentro de SVG/HTML largo siguen en español fijo.
- **Íconos y mascota** son vectores propios sencillos; no hay ilustración profesional ni capturas
  (`screenshots`) en `manifest.json`.
- **Dibujos de Colorear**: 9 siluetas trazadas a mano en código. La estrella sale como pentagrama
  dividido; el pez y el gato son mejorables. No hay una herramienta para ver los 9 dibujos
  juntos; conviene agregar `tools/hoja-dibujos.mjs` (servir, importar `pictureMarkup` y capturar).
- **Texturas**: las puntas y papeles usan texturas procedurales, no simulación física completa de pigmento;
  ajustar el rendimiento y el aspecto en una tablet de gama baja.

## 5. Ideas para mejorar (por orden de valor)

1. **Más contenido**: más dibujos (de 9 a 20+), plantillas por tema y nuevos retos creativos. Cada juego
   nuevo = carpeta + `game.json` (ver `docs/AGREGAR_JUEGO.md`); se incluye sin conexión.
2. **Colorear**: más pinceles y variación de presión donde exista stylus, fondos, historial persistente y
   compartir el dibujo (descarga PNG desde el panel de papás, nunca desde la pantalla de la niña).
3. **Progreso visible para la niña** sin números: el álbum de 30 pegatinas ya existe; añadir
   «cuarto de pegatinas» temático o un jardín que crece con las estrellas.
4. **Panel**: resumen semanal imprimible/PDF; recordatorio de pausa para papás; perfiles de varias niñas
   (hoy hay un solo perfil por instalación).
5. **Respaldo local**: exportar/importar todos los datos a un archivo (hoy sólo exporta uso en JSON/CSV;
   no hay importación). Útil al cambiar de tablet o ante un PIN olvidado.
6. **CI**: GitHub Action que corra `npm test`, `node tools/build.mjs` y falle si el build no está
   actualizado (`git diff --exit-code`). Pages sólo despliega; no valida.
7. **Pruebas de regresión visual**: guardar capturas base de menú y juegos y compararlas.
8. **Diseño de sonido**: acordes por modo, volumen por juego, mezcla con compresor ya hecha; falta pulir.
9. **Modo claro/oscuro nocturno** para la pantalla de papás (hoy sólo claro).
10. **PWA**: `shortcuts` en el manifest, `screenshots`, y un aviso discreto si el navegador libera la caché.

## 6. Datos útiles

- Carpeta: `C:\dev\aprende-y-divierte` · rama `main` · sin remoto.
- Seis juegos vienen incluidos y se guardan sin conexión; dos son actividades creativas nuevas.
- Node 24.15 (mínimo 20) · Chrome 158 / Edge para las pruebas e2e.
- Servidor local: `npm run servir` → http://localhost:8080 (puerto 8080).
- Almacenamiento: IndexedDB `aprende-y-divierte` v1 (kv, sessions, events, drawings). Esquema 1.
  Migraciones en `js/core/storage.js` (`MIGRATIONS`, `SCHEMA_VERSION`).
- Cachés del navegador: `ayd-shell-<build>`, `ayd-game-<id>`, `ayd-bak-<id>`.
- Identificador de la PWA: `aprende-y-divierte` (manifest `id`). Versión 1.0.0 (`tools/release.json`).
- Cómo dejar datos de ejemplo: panel → Uso → «Cargar datos de demostración» (52 sesiones, marcadas
  `demo:true` y removibles).
- Un juego de ejemplo/plantilla listo: `tests/fixtures/juego-ejemplo/`.

- **A · Colorear sensorial.** Escuchar en tablet los seis sonidos de materiales y revisar textura/contraste; probar vibración en Android. Safari de iPad no ofrece Navigator.vibrate según compatibilidad documentada; confirmar la respuesta en dispositivos reales.
