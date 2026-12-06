// Primera configuración (la hacen los papás): perfil de la niña, gustos, PIN y límite diario.
// Sólo se piden datos generales: nombre, fecha de nacimiento y gustos. Nada de ubicación,
// fotos ni contactos. Todo se queda en la tablet.

import { h, svgEl } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { storage } from '../core/storage.js';
import { t } from '../core/i18n.js';
import { colorHex } from '../core/palette.js';
import { createMascot, nameLetters } from '../core/mascot.js';
import { makeDay } from '../core/limits.js';
import { createNewPin } from './gate.js';
import { button, card, field, row, swatches, animalPicker, stepper } from './widgets.js';

/** Campos del perfil, reutilizados en Ajustes. onChange recibe el perfil completo. */
export function profileEditor(profile, onChange) {
  const p = { ...profile };
  const upd = (k, v) => {
    p[k] = v;
    onChange({ ...p });
  };
  const today = new Date().toISOString().slice(0, 10);
  return h(
    'div',
    { class: 'p-form' },
    row(t('Nombre o apodo'), field('text', p.name, (v) => upd('name', v.slice(0, 14)), { maxlength: 14, autocomplete: 'off', placeholder: t('Cómo le dicen'), 'aria-label': t('Nombre') }), t('Se muestra con letras animadas. No se envía a ningún lado.')),
    row(t('Fecha de nacimiento'), field('date', p.birth, (v) => upd('birth', v), { max: today, min: '2015-01-01', 'aria-label': t('Fecha de nacimiento') }), t('Sólo sirve para ajustar la edad recomendada de los juegos.')),
    row(t('Color favorito'), swatches(p.color, (c) => upd('color', c))),
    row(t('Animal favorito'), animalPicker(p.animal, (a) => upd('animal', a)), t('Es el primer dibujo que le sale para colorear.')),
  );
}

/** Asistente de primera configuración. Devuelve una promesa que se cumple al terminar. */
export function runSetup() {
  return new Promise((resolve) => {
    const host = document.getElementById('app');
    let step = 0;
    let profile = { ...storage.get('profile') };
    let pinRec = null;
    let minutes = 30;
    const screen = h('div', { class: 'screen parent-ui setup' });
    host.append(screen);

    const dots = () => h('div', { class: 'setup-dots' }, [0, 1, 2, 3, 4].map((i) => h('i', { class: i === step ? 'on' : i < step ? 'done' : '' })));

    const nav = ({ next, nextLabel = t('Siguiente'), canNext = true, back = step > 0 }) =>
      h(
        'div',
        { class: 'setup-nav' },
        back ? button(h('span', { class: 'ico' }, svgEl(icon('back', 22)), t('Atrás')), () => go(step - 1)) : h('span'),
        button(h('span', { class: 'ico' }, nextLabel, svgEl(icon('next', 22))), next, { kind: 'primary', disabled: !canNext }),
      );

    function go(n) {
      step = n;
      render();
    }

    function render() {
      screen.replaceChildren();
      const body = h('div', { class: 'setup-body' });
      screen.append(h('div', { class: 'setup-top' }, createMascot({ accent: colorHex(profile.color), size: 96 }), h('div', {}, h('h1', {}, t('Aprende y Diviértete')), h('p', {}, t('Configuración para papás · una sola vez')))), dots(), body);

      if (step === 0) {
        const nextBtn = nav({ next: () => go(1), canNext: !!profile.name.trim() });
        body.append(
          card(
            t('Cuéntennos de su peque'),
            h('p', { class: 'p-note' }, t('Sólo pedimos datos generales. No necesitamos ubicación, fotos ni contactos: todo se guarda únicamente en esta tablet.')),
            profileEditorStepZero(),
          ),
          nextBtn,
        );
        function profileEditorStepZero() {
          const today = new Date().toISOString().slice(0, 10);
          return h(
            'div',
            { class: 'p-form' },
            row(t('Nombre o apodo'), field('text', profile.name, (v) => {
              profile.name = v.slice(0, 14);
              nextBtn.querySelector('button:last-child').disabled = !profile.name.trim();
            }, { maxlength: 14, autocomplete: 'off', placeholder: t('Cómo le dicen'), 'aria-label': t('Nombre') }), t('Le hablaremos por su nombre con letras animadas, sin voz.')),
            row(t('Fecha de nacimiento'), field('date', profile.birth, (v) => (profile.birth = v), { max: today, min: '2015-01-01', 'aria-label': t('Fecha de nacimiento') }), t('Sólo para ajustar la edad recomendada de los juegos.')),
          );
        }
      } else if (step === 1) {
        body.append(
          card(
            t('Sus gustos'),
            h('div', { class: 'p-form' }, row(t('Color favorito'), swatches(profile.color, (c) => { profile.color = c; render(); })), row(t('Animal favorito'), animalPicker(profile.animal, (a) => (profile.animal = a)), t('Es el primer dibujo que le sale para colorear.'))),
            h('div', { class: 'setup-preview' }, nameLetters(profile.name, { accent: colorHex(profile.color) })),
          ),
          nav({ next: () => go(2) }),
        );
      } else if (step === 2) {
        body.append(card(t('PIN de papás'), h('p', { class: 'p-note' }, t('Protege el panel de papás: límites, datos y ajustes. Elige 4 dígitos que ella no adivine.'))));
        createNewPin({ host: body }).then((rec) => {
          pinRec = rec;
          go(3);
        });
        body.append(h('div', { class: 'setup-nav' }, button(h('span', { class: 'ico' }, svgEl(icon('back', 22)), t('Atrás')), () => go(1)), h('span')));
      } else if (step === 3) {
        body.append(
          card(
            t('Tiempo de pantalla'),
            h('p', { class: 'p-note' }, t('Se recomienda poco tiempo a esta edad. Puedes cambiarlo después, día por día, en el panel de papás.')),
            row(t('Límite diario'), stepper({ value: minutes, min: 5, max: 180, step: 5, onChange: (v) => (minutes = v) })),
            h('p', { class: 'p-note' }, t('Horario permitido por defecto: de 7:00 am a 7:30 pm. A los 5 minutos del final suena un aviso suave.')),
          ),
          nav({ next: () => go(4) }),
        );
      } else {
        body.append(
          card(
            t('¡Todo listo!'),
            h('div', { class: 'setup-preview' }, nameLetters(profile.name, { accent: colorHex(profile.color) })),
            h('p', { class: 'p-note' }, t('Para entrar al panel de papás: en la pantalla de juegos, mantengan presionado el candado de la esquina durante 3 segundos y escriban el PIN.')),
          ),
          nav({ next: finish, nextLabel: t('Empezar a jugar') }),
        );
      }
    }

    async function finish() {
      storage.set('profile', { ...profile, name: profile.name.trim(), setupDone: true });
      storage.set('pin', pinRec);
      const limits = storage.get('limits');
      limits.days = limits.days.map((d) => makeDay({ ...d, maxMinutes: minutes }));
      storage.save('limits');
      screen.remove();
      resolve();
    }

    render();
  });
}
