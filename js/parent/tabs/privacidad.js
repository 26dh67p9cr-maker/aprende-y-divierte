// Aviso de privacidad breve (COPPA y LFPDPPP por diseño).
import { h } from '../../core/ui.js';
import { t } from '../../core/i18n.js';
import { card } from '../widgets.js';

export async function render() {
  const li = (s) => h('li', {}, t(s));
  return h(
    'div',
    { class: 'p-stack' },
    card(
      t('Aviso de privacidad'),
      h('p', {}, t('Aprende y Diviértete está hecha para niñas y niños pequeños y respeta su privacidad desde el diseño.')),
      h('ul', { class: 'p-list' },
        li('No hay cuentas, anuncios, compras ni rastreadores.'),
        li('Todos los datos (perfil, tiempo de uso, dibujos y resultados) viven sólo en esta tablet.'),
        li('La app no envía datos a ningún servidor. La red se usa únicamente para descargar actualizaciones del propio sitio de la app.'),
        li('No pide permisos de cámara, micrófono, ubicación ni contactos.'),
        li('Sólo se guardan datos generales: nombre o apodo, fecha de nacimiento (para ajustar la edad recomendada) y gustos (color y animal favoritos).'),
        li('La pantalla de la niña no tiene enlaces externos.'),
        li('Pueden exportar o borrar todos los datos cuando quieran, en la pestaña «Uso».'),
      ),
    ),
    card(
      t('Sobre las evaluaciones'),
      h('p', {}, t('Los niveles por habilidad y los consejos son orientativos y sirven para acompañar el juego. No son un diagnóstico ni sustituyen la opinión de una profesional de la salud o la educación.')),
    ),
    card(
      t('Sobre el tiempo de pantalla'),
      h('p', {}, t('La app ayuda a poner límites, pero no puede impedir que se use otra aplicación. Para dejar la tablet fija en esta app, usen «Fijar pantalla» en Android o «Acceso guiado» en iPad (ver el README).')),
    ),
  );
}
