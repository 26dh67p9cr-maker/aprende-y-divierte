// Piezas de interfaz del panel para papás (aquí sí hay texto: lo lee un adulto).
import { h, svgEl } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { PENCILS } from '../core/palette.js';
import { t } from '../core/i18n.js';

export const card = (title, ...kids) => h('section', { class: 'p-card' }, title ? h('h3', {}, title) : null, ...kids);

export const row = (label, control, hint) =>
  h('div', { class: 'p-row' }, h('div', { class: 'p-label' }, label, hint ? h('small', {}, hint) : null), h('div', { class: 'p-ctl' }, control));

export function button(label, onClick, { kind = '', disabled = false, small = false, ariaLabel } = {}) {
  return h('button', { class: `p-btn ${kind} ${small ? 'small' : ''}`, type: 'button', onClick, disabled, 'aria-label': ariaLabel }, label);
}

export function toggle(checked, onChange, label) {
  const b = h('button', {
    class: 'p-toggle' + (checked ? ' on' : ''),
    type: 'button',
    role: 'switch',
    'aria-checked': String(!!checked),
    'aria-label': label,
    onClick: () => {
      checked = !checked;
      b.classList.toggle('on', checked);
      b.setAttribute('aria-checked', String(checked));
      onChange(checked);
    },
  }, h('i'));
  return b;
}

/** [−] 30 min [+]. Si `nullable`, un botón ∞ quita o pone el límite. */
export function stepper({ value, min = 0, max = 600, step = 5, suffix = ' min', nullable = false, nullText = 'Sin límite', onChange }) {
  const label = h('span', { class: 'p-step-val' });
  const wrap = h('div', { class: 'p-stepper' });
  const paint = () => {
    label.textContent = value == null ? nullText : `${value}${suffix}`;
    minus.disabled = value == null || value <= min;
    plus.disabled = value != null && value >= max;
    inf?.classList.toggle('on', value == null);
  };
  const set = (v) => {
    value = v;
    paint();
    onChange(v);
  };
  const minus = h('button', { class: 'p-btn small', type: 'button', 'aria-label': t('Menos'), onClick: () => set(Math.max(min, value - step)) }, svgEl(icon('minus', 22)));
  const plus = h('button', { class: 'p-btn small', type: 'button', 'aria-label': t('Más'), onClick: () => set(value == null ? step * 6 : Math.min(max, value + step)) }, svgEl(icon('plus', 22)));
  const inf = nullable
    ? h('button', { class: 'p-btn small', type: 'button', title: t('Sin límite'), 'aria-label': t('Sin límite'), onClick: () => set(value == null ? 30 : null) }, '∞')
    : null;
  wrap.append(...[minus, label, plus, inf].filter(Boolean));
  paint();
  return wrap;
}

export function progress(value, max, { danger = false, label = '' } = {}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return h(
    'div',
    { class: 'p-bar' + (danger || pct >= 100 ? ' full' : pct >= 80 ? ' warn' : ''), role: 'progressbar', 'aria-valuenow': String(Math.round(pct)), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': label },
    h('i', { style: { width: pct + '%' } }),
  );
}

export const chip = (text, kind = '') => h('span', { class: 'p-chip ' + kind }, text);

export function field(type, value, onInput, attrs = {}) {
  return h('input', { class: 'p-input', type, value: value ?? '', onInput: (e) => onInput(e.target.value), ...attrs });
}

export function select(options, value, onChange) {
  return h(
    'select',
    { class: 'p-input', onChange: (e) => onChange(e.target.value), value },
    options.map((o) => h('option', { value: o.value }, o.label)),
  );
}

export function swatches(selected, onPick) {
  const wrap = h('div', { class: 'p-swatches', role: 'radiogroup' });
  for (const c of PENCILS) {
    wrap.append(
      h('button', {
        class: 'p-swatch' + (c.id === selected ? ' on' : ''),
        type: 'button',
        role: 'radio',
        'aria-checked': String(c.id === selected),
        'aria-label': c.id,
        style: { background: c.hex },
        onClick: () => {
          selected = c.id;
          [...wrap.children].forEach((b) => b.classList.toggle('on', b.getAttribute('aria-label') === c.id));
          onPick(c.id);
        },
      }),
    );
  }
  return wrap;
}

const ANIMAL_EMOJI = { gato: '🐱', perro: '🐶', conejo: '🐰', pez: '🐟', mariposa: '🦋' };
export function animalPicker(selected, onPick) {
  const wrap = h('div', { class: 'p-animals', role: 'radiogroup' });
  for (const [id, em] of Object.entries(ANIMAL_EMOJI)) {
    wrap.append(
      h('button', {
        class: 'p-animal' + (id === selected ? ' on' : ''),
        type: 'button',
        role: 'radio',
        'aria-checked': String(id === selected),
        'aria-label': id,
        'data-id': id,
        onClick: () => {
          [...wrap.children].forEach((b) => b.classList.toggle('on', b.dataset.id === id));
          onPick(id);
        },
      }, em),
    );
  }
  return wrap;
}

/** Ventana de confirmación para papás. Devuelve una promesa con true/false. */
export function confirmBox(message, { yes = t('Sí, continuar'), no = t('Cancelar'), danger = false } = {}) {
  return new Promise((resolve) => {
    const done = (v) => {
      o.remove();
      resolve(v);
    };
    const o = h(
      'div',
      { class: 'overlay parent-ui' },
      h('div', { class: 'dialog p-confirm' }, h('p', {}, message), h('div', { class: 'row' }, button(no, () => done(false)), button(yes, () => done(true), { kind: danger ? 'danger' : 'primary' }))),
    );
    document.getElementById('app').append(o);
  });
}

export function toast(text) {
  const el = h('div', { class: 'p-toast', role: 'status' }, text);
  document.getElementById('app').append(el);
  setTimeout(() => el.remove(), 2600);
}
