// «Ajustes»: volumen, música, PIN, idioma y perfil de la niña.
import { h } from '../../core/ui.js';
import { storage } from '../../core/storage.js';
import { audio } from '../../core/audio.js';
import { LANGS, loadLang, lang } from '../../core/i18n.js';
import { t } from '../../core/i18n.js';
import { card, row, toggle, select, button, toast } from '../widgets.js';
import { profileEditor } from '../setup.js';
import { askPin, createNewPin } from '../gate.js';

function slider(value, onInput, label) {
  return h('input', {
    class: 'p-range',
    type: 'range',
    min: 0,
    max: 100,
    value: Math.round(value * 100),
    'aria-label': label,
    onInput: (e) => onInput(+e.target.value / 100),
    onChange: () => audio.note(5),
  });
}

export async function render(ctx) {
  const s = storage.get('settings');
  const apply = () => {
    storage.save('settings');
    audio.set({ master: s.master, music: s.music, sfx: s.sfx, musicOn: s.musicOn, muted: s.muted, voiceOn: s.voiceOn, hapticsOn: s.hapticsOn });
  };
  const out = h('div', { class: 'p-stack' });

  out.append(
    card(
      t('Sonido'),
      row(t('Volumen general'), slider(s.master, (v) => { s.master = v; apply(); }, t('Volumen general'))),
      row(t('Música de fondo'), toggle(s.musicOn, (v) => { s.musicOn = v; apply(); }, t('Música de fondo')), t('Suena suave cuando la niña pinta o juega.')),
      row(t('Volumen de la música'), slider(s.music, (v) => { s.music = v; apply(); }, t('Volumen de la música'))),
      row(t('Volumen de efectos'), slider(s.sfx, (v) => { s.sfx = v; apply(); }, t('Volumen de efectos'))),
      row(t('Silenciar todo'), toggle(s.muted, (v) => { s.muted = v; apply(); }, t('Silenciar todo'))),
      row(t('Voz de bienvenida'), toggle(s.voiceOn, (v) => { s.voiceOn = v; apply(); }, t('Voz de bienvenida')), t('Usa una voz local en español, si el dispositivo tiene una instalada.')),
      row(t('Vibración al pintar'), toggle(s.hapticsOn, (v) => { s.hapticsOn = v; apply(); }, t('Vibración al pintar')), t('Respuesta suave si el navegador y la tablet lo permiten.')),
      button(t('Probar vibración'), () => audio.haptic('tap')),
      button(t('Probar bienvenida'), () => { audio.intro(); audio.sayWelcome(storage.get('profile').name); }),
    ),
  );

  out.append(
    card(
      t('Perfil de la niña'),
      profileEditor(storage.get('profile'), (p) => {
        storage.set('profile', p);
      }),
      h('p', { class: 'p-note' }, t('Los cambios se guardan solos y se ven la próxima vez que abra el menú.')),
    ),
  );

  out.append(
    card(
      t('Idioma'),
      row(t('Idioma de la app'), select(LANGS.map((l) => ({ value: l.code, label: l.name })), lang(), async (v) => { s.lang = v; storage.save('settings'); await loadLang(v); ctx.refresh(); })),
    ),
  );

  out.append(
    card(
      t('PIN de papás'),
      h('p', { class: 'p-note' }, t('Se guarda cifrado en esta tablet. Si lo olvidas, la única salida es borrar los datos de la app desde los ajustes de Android (se pierden los datos de uso).')),
      button(t('Cambiar PIN'), async () => {
        if (!(await askPin({ title: t('PIN actual') }))) return;
        const rec = await createNewPin({ title: t('Elige el PIN nuevo'), onCancel: () => {} });
        if (rec) {
          storage.set('pin', rec);
          toast(t('PIN cambiado'));
        }
      }),
    ),
  );
  return out;
}
