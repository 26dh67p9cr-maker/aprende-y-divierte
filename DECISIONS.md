# Decisiones de diseño

## Interfaz renovada · 6 dic 2026

- La app usa una paleta luminosa de azul cielo, menta, durazno y violeta, con texto oscuro para conservar legibilidad.
- Las tarjetas y controles usan superficies suaves y sombras ligeras; el contenido original de los juegos y sus flujos se conservan.
- Las ilustraciones se mantienen como SVG locales para que la app siga funcionando sin conexión y sin agregar dependencias ni recursos externos.
- Los controles principales de navegación mantienen un área táctil de al menos 80 px.
## Sonido local · 6 dic 2026

- Los efectos nuevos se sintetizan en Web Audio para evitar dependencias y solicitudes externas durante el juego.
- El maullido se incluye como archivo CC0 en el paquete sin conexión y se precarga antes de entrar al menú.
- La voz personalizada es opcional; sólo se usa una voz española marcada como local por el sistema. Si no existe, no se llama a un servicio externo ni se reproduce una voz alternativa.

## Herramientas sensoriales de Colorear · 6 dic 2026

- Los trazos guardan su material junto al color y los puntos para conservar el aspecto al reabrirlos.
- Las plantillas JPG se pintan en modo libre y conservan su proporción; las nueve plantillas vectoriales siguen admitiendo relleno.
- Los 25 dibujos se muestran en un selector directo; «Otro dibujo» conserva la selección aleatoria.
- La vibración usa Navigator.vibrate de forma opcional y suave; los navegadores sin soporte continúan sin ella.
- Se confirmó permiso para redistribuir las 16 plantillas suministradas por el dueño.
- El grosor se conserva en cada trazo y los sellos son objetos locales del dibujo; así se mantienen al guardar, reabrir y generar miniaturas sin añadir recursos ni dependencias.
- La opción arcoíris crea un degradado continuo por trazo y anima su muestra de color; se detiene con `prefers-reduced-motion`.

## Plan de aprendizaje local · 6 dic 2026

- La familia elige habilidades a priorizar; el menú destaca juegos que coinciden y conserva la recomendación por edad.
- El plan se guarda en el perfil local y no pide correo, crea cuenta ni requiere conexión.
- La selección expresa una preferencia familiar, no una medición ni un diagnóstico del aprendizaje.

## Taller creativo conectado · 6 dic 2026

- Taller de formas y Laboratorio de color se incluyen en la app y funcionan sin conexión; sus módulos siguen el contrato `start(container, session)` y no añaden dependencias.
- Las guías de composición se transfieren mediante almacenamiento local y se consumen una sola vez al abrir Colorear.
- Texturas de papel y material se dibujan en canvas con generación procedural determinista; los trazos guardan material, color y tamaño para rehacer, guardar y reabrir.
- La paleta clasifica familias cálidas, frías, primarias, secundarias, pastel y tierra. La mezcla inicial promedia RGB como modelo visual sencillo para preescolares.
- El audio Foley se sintetiza con Web Audio y se conecta al bus de efectos; la música conserva su volumen y control propios. La disponibilidad de voz y vibración depende del dispositivo.
