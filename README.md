# Aprende y Diviértete

Juegos para niñas y niños de **2 a 5 años**, en una página web que se instala como app en una tablet
y **funciona sin internet**. Sin anuncios, sin compras, sin cuentas, sin rastreadores y sin enlaces
externos. Todo lo que se guarda (perfil, tiempo de uso, dibujos, resultados) vive **sólo en la tablet**.

- **Colorear** — dibujos, diez materiales con tamaños ajustables, cinco papeles con textura, paletas por familias, mezcla de color, sellos, guías y mentoría artística.
- **Burbujas** — burbujas que suben y suenan al reventar.
- **Formas y colores** — arrastrar cada pieza a su silueta o a la canasta de su color.
- **Cuenta con el gato** — contar de 1 a 5 y elegir cuántos hay.
- **Taller de formas** — arrastrar y girar piezas para crear cohetes, castillos y otras figuras; se puede llevar una composición a Colorear como guía.
- **Laboratorio de color** — explorar tonos claros y oscuros, colores cálidos y fríos y recetas de mezcla.
- **Panel para papás** (candado + PIN) — límites de pantalla, uso, evaluación por habilidad, juegos
  y actualizaciones.

La app saluda a la niña **por su nombre** con letras de colores, una mascota y una voz local opcional
(si el dispositivo tiene una voz en español instalada). Sólo pide datos generales: nombre o apodo, fecha de nacimiento, gustos y metas de aprendizaje elegidas por la familia.

No es una herramienta médica ni educativa certificada: los niveles y consejos del panel son
orientativos y no sustituyen la opinión de una especialista.

---

## Cómo está hecha

HTML, CSS y JavaScript **sin frameworks, sin dependencias y sin paso de compilación**. El sitio se
sirve tal cual. Los efectos se sintetizan con Web Audio; incluye un maullido CC0 local y opcionalmente usa
una voz española instalada en el dispositivo. Los sonidos quedan disponibles sin conexión.

```
index.html            página única (con política de seguridad: sólo archivos del propio sitio)
manifest.json         datos de la app instalable
sw.js                 service worker: guarda todo para usar sin internet (lo escribe el build)
catalog.json          catálogo de juegos con huellas SHA-256 (lo escribe el build)
css/                  base.css · games.css · parent.css
js/core/              app, audio, storage, telemetry, limits, updater, games, ...
js/games/<juego>/     un juego = game.json + index.js
js/parent/            panel de papás: PIN, límites, uso, desempeño, ajustes
js/i18n/              traducciones (el español de México es la base)
assets/               íconos de la app
docs/AGREGAR_JUEGO.md cómo hacer un juego nuevo y la lista de eventos de telemetría
tools/                build.mjs · servir.mjs · make-icons.mjs · revisar-imports.mjs
tests/                pruebas de lógica (node --test) y de navegador (tests/e2e)
```

Archivos que **no estaban en la estructura pedida** y para qué sirven:

| Archivo | Para qué |
|---|---|
| `js/core/runtime.js` | Crea una vez el reloj, el motor de límites y la dificultad, y los comparte. |
| `js/core/{util,hash,palette,shapes,icons,mascot,rewards,celebrate,ui,i18n,version}.js` | Piezas pequeñas compartidas. `version.js` lo escribe el build. |
| `js/core/difficulty.js` | Dificultad adaptativa (niveles 1 a 5 por juego). |
| `js/parent/{gate,widgets,setup,charts,demo,analytics}.js` y `tabs/` | Pantalla del PIN, controles, asistente inicial, gráficas SVG, datos de demostración y cuentas de habilidades. |
| `js/games/colorear/pictures.js` | Los nueve dibujos, trazados en código. |
| `tools/build.mjs`, `servir.mjs`, `make-icons.mjs`, `revisar-imports.mjs` | Herramientas de desarrollo (sin dependencias). |
| `tests/` | Pruebas. `tests/fixtures/juego-ejemplo` es el juego de ejemplo/plantilla. |
| `package.json`, `.gitattributes` | Atajos de comandos y saltos de línea `LF` (las huellas dependen de eso). |

---

## Probarla en tu computadora

Necesitas [Node.js](https://nodejs.org) 20 o más nuevo (sólo para las herramientas; la app no lo usa).

```bash
node tools/build.mjs        # calcula huellas, versión y lista de archivos sin conexión
node tools/servir.mjs 8080  # abre http://localhost:8080
```

(Si prefieres Python: `python3 -m http.server 8080` también sirve; la app es sólo archivos.)

`localhost` cuenta como sitio seguro, así que el service worker y la instalación funcionan.
En Chrome: ⋮ → *Instalar aplicación*. Para ver la app como la ve una niña, usa el modo
dispositivo de las herramientas de desarrollo y activa «Sin conexión» en *Network*.

La primera vez aparece un **asistente para papás**: nombre, fecha de nacimiento, color y animal
favoritos, metas de aprendizaje, PIN de 4 dígitos y límite diario (por defecto 30 min). El menú
prioriza los juegos que coinciden con las metas y la edad recomendada; todo el plan queda en la tablet.

**Para abrir el panel de papás:** en el menú de juegos, mantén presionado el **candado** de la esquina
inferior derecha **3 segundos** y escribe el PIN. En **Uso → Cargar datos de demostración** se llenan
las gráficas con sesiones de ejemplo (se pueden quitar con un botón).

### Pruebas

```bash
npm test         # lógica: límites, reloj, dificultad, analítica, actualizador y build  (47 pruebas)
npm run e2e      # navegador real (Chrome o Edge instalado): toques, límites con hora simulada,
                 # instalación de un juego nuevo, huella alterada, y todo sin conexión
npm run imports  # revisa que cada import pida algo que el archivo sí exporta
```

---

## Publicarla gratis en GitHub Pages

> **Usa una cuenta de GitHub aparte**, creada sólo para esto (con un correo nuevo y sin datos
> personales ni de tu negocio). Un repositorio **público** es lo normal en Pages gratis; por eso en
> el código no hay nada tuyo: ningún nombre, correo ni dato de la niña (esos se capturan en la
> tablet y nunca salen de ella).

1. Crea la cuenta nueva y un repositorio, por ejemplo `aprende-y-divierte`.
2. En esta carpeta, configura **sólo para este repositorio** la identidad con la que firmarás los
   cambios (no uses tu identidad real ni la global):
   ```bash
   git config user.name "Aprende y Diviértete"
   git config user.email "tu-usuario@users.noreply.github.com"   # el correo «noreply» de la cuenta nueva
   ```
3. Conecta y sube:
   ```bash
   git remote add origin https://github.com/<cuenta-nueva>/aprende-y-divierte.git
   git push -u origin main
   ```
4. En GitHub: *Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`*.
5. En un minuto estará en `https://<cuenta-nueva>.github.io/aprende-y-divierte/`. No hace falta
   dominio propio.

La app funciona en una **subcarpeta** (usa rutas relativas), así que esa dirección sirve tal cual.

### Cada vez que cambies algo

```bash
node tools/build.mjs     # IMPORTANTE: actualiza huellas, versión y caché
git add -A && git commit -m "…" && git push
```

Sin el `build`, las tablets no se enterarían de que hay una versión nueva.

---

## Instalarla en la tablet

1. Con internet, abre la dirección en **Chrome** (Android) o **Safari** (iPad).
2. **Android:** ⋮ → *Instalar aplicación* (o *Agregar a pantalla de inicio*).
   **iPad:** botón Compartir → *Agregar a pantalla de inicio*.
3. Ábrela desde el ícono **una vez con internet** para que guarde todo. Después funciona sin conexión
   (prueba poniendo la tablet en modo avión).
4. Haz el asistente inicial y ponle el límite de tiempo.

### Dejar la tablet fija en la app

La app puede poner límites, pero **no puede impedir que la niña abra otra aplicación**. Para eso:

- **Android — «Fijar pantalla»** (*Screen pinning*): *Ajustes → Seguridad → Fijar pantalla* (el nombre
  cambia según la marca), actívalo; abre la app, entra a *Recientes*, toca el ícono de la app y
  elige *Fijar*. Para salir: mantener presionados *Atrás* y *Recientes* (o *Atrás* y deslizar hacia arriba)
  y el PIN o patrón de la tablet.
- **iPad — «Acceso guiado»**: *Ajustes → Accesibilidad → Acceso guiado* → activar y poner un código.
  Abre la app y presiona **tres veces** el botón lateral (o el botón de inicio) → *Acceso guiado* →
  *Iniciar*. Para salir: triple clic y el código.

### Si olvidas el PIN

El PIN se guarda cifrado y **no se puede recuperar**. La única salida es borrar los datos de la app
(Android: *Ajustes → Apps → Chrome o la app instalada → Almacenamiento → Borrar datos*; iPad: *Ajustes →
Safari → Avanzado → Datos de sitios web*), lo que borra también el uso y los dibujos. Anótalo en un
lugar seguro. Del PIN hay un freno: tras 5 intentos fallidos se bloquea 1, 2, 4… hasta 15 minutos.

---

## Tiempo de pantalla

En el panel → **Límites**: límite diario, horario permitido, aviso suave a los 5 minutos
(una melodía de cuna y la mascota con sueño), pantalla de despedida, **tiempo extra con PIN**,
reglas distintas **por día de la semana** (con botones para copiar un día a otros), **excepciones
por fecha** y juegos permitidos o con minutos propios por día.

Todo funciona **sin internet**, con el reloj de la tablet. Si alguien atrasa la hora para saltarse
el límite, la app lo detecta y sigue contando desde el punto más alto que ya había visto
(`js/core/limits.js`, `createClock`).

## Actualizaciones y juegos nuevos

- Con internet, la app busca novedades **sólo en el menú** (nunca durante una sesión de juego) y sólo
  en **su propio sitio**; descarga en segundo plano y **aplica la versión nueva al cerrar la app** o
  cuando papá o mamá pulsan *Actualizar ahora*. Los datos no se tocan.
- **Panel → Juegos → Novedades**: los juegos nuevos del catálogo. Se instalan comprobando la huella
  SHA-256 de cada archivo (si una no coincide, no se instala nada), quedan **apagados** hasta que se
  activen, y se puede **volver a la versión anterior** o **quitarlos**.
- Los datos tienen **versión de esquema** y se migran sin perder nada (`js/core/storage.js`).

## Privacidad

Pensada para COPPA (EE. UU.) y la LFPDPPP (México) **desde el diseño**:

- Sin cuentas, anuncios, compras, analítica externa ni rastreadores.
- Sin cámara, micrófono, ubicación ni contactos.
- Sólo se guardan: nombre o apodo, fecha de nacimiento (para recomendar la edad), gustos y metas que eligió la familia.
- La red se usa **únicamente** para pedirle al propio sitio `catalog.json` y los archivos de los
  juegos. La política de seguridad (`index.html`) bloquea cualquier otro destino.
- Se puede **exportar** (JSON o CSV) y **borrar todo** desde la pestaña *Uso*.
- La pantalla de la niña no tiene enlaces externos.

## Otro idioma

El español de México es la base: el texto original del código es la clave. Para agregar uno,
crea `js/i18n/en.js` con `export default { 'Texto en español': 'Translated text' }` y suma una línea
en `LANGS` de `js/core/i18n.js`. Lo que falte se muestra en español. Se elige en *Ajustes*.

## Agregar un juego

Ver [`docs/AGREGAR_JUEGO.md`](docs/AGREGAR_JUEGO.md): plantilla, API de la sesión y eventos de telemetría.
