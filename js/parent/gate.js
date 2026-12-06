// Acceso para papás: candado discreto (mantener 3 segundos) + PIN de 4 dígitos.
// Una niña de 3 años no entra por accidente: hay que mantener presionado y además conocer el PIN.

import { h, holdPress, svgEl } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { storage } from '../core/storage.js';
import { hashPin, verifyPin } from '../core/hash.js';
import { audio } from '../core/audio.js';
import { now } from '../core/runtime.js';
import { t } from '../core/i18n.js';

const LEN = 4;
const HOLD_MS = 3000;

/** Teclado numérico con puntos. onSubmit(pin) se llama al teclear el cuarto dígito. */
export function createPinPad({ title, hint = '', onSubmit, onCancel }) {
  let value = '';
  const dots = h('div', { class: 'pin-dots' }, Array.from({ length: LEN }, () => h('i')));
  const msg = h('div', { class: 'pin-msg', role: 'status' }, hint);
  const heading = h('h2', {}, title);

  const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('on', i < value.length));
  const press = async (d) => {
    audio.tap();
    if (value.length >= LEN) return;
    value += d;
    paint();
    if (value.length === LEN) {
      const pin = value;
      const res = await onSubmit(pin);
      if (res && res.error) pad.error(res.error);
    }
  };
  const key = (label, fn, cls = '') => h('button', { class: 'btn pin-key ' + cls, type: 'button', onClick: fn, 'aria-label': typeof label === 'string' ? label : undefined }, label);
  const grid = h(
    'div',
    { class: 'pin-grid' },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => key(String(n), () => press(String(n)))),
    onCancel ? key(svgEl(icon('close', 34)), onCancel, 'sub') : h('span'),
    key('0', () => press('0')),
    key(
      svgEl(icon('back', 34)),
      () => {
        value = value.slice(0, -1);
        paint();
      },
      'sub',
    ),
  );
  const el = h('div', { class: 'pin-pad' }, heading, dots, msg, grid);
  const pad = {
    el,
    reset(title2, hint2 = '') {
      value = '';
      paint();
      if (title2) heading.textContent = title2;
      msg.textContent = hint2;
      msg.classList.remove('err');
    },
    error(text) {
      value = '';
      paint();
      msg.textContent = text;
      msg.classList.add('err');
      dots.classList.remove('shake');
      void dots.offsetWidth;
      dots.classList.add('shake');
    },
    setMessage(text) {
      msg.textContent = text;
    },
  };
  return pad;
}

function lockoutLeft() {
  const l = storage.get('lockout');
  return Math.max(0, Math.ceil((l.until - now()) / 1000));
}

/** Pide el PIN en una ventana. Devuelve una promesa: true si lo escribieron bien. */
export function askPin({ title = t('PIN para papás') } = {}) {
  return new Promise((resolve) => {
    const host = document.getElementById('app');
    let timer = null;
    const close = (ok) => {
      clearInterval(timer);
      overlay.remove();
      resolve(ok);
    };
    const pad = createPinPad({
      title,
      hint: t('Escribe tu PIN de 4 dígitos'),
      onCancel: () => close(false),
      onSubmit: async (pin) => {
        const left = lockoutLeft();
        if (left > 0) return { error: t('Espera {s} s para volver a intentar', { s: left }) };
        if (await verifyPin(pin, storage.get('pin'))) {
          storage.set('lockout', { fails: 0, until: 0 });
          close(true);
          return null;
        }
        const l = storage.get('lockout');
        const fails = l.fails + 1;
        // Cada 5 fallos seguidos se pide esperar más (1, 2, 4... minutos, hasta 15).
        const wait = fails % 5 === 0 ? Math.min(900, 60 * 2 ** (fails / 5 - 1)) : 0;
        storage.set('lockout', { fails, until: wait ? now() + wait * 1000 : 0 });
        audio.oops();
        return { error: wait ? t('Demasiados intentos. Espera {s} s', { s: wait }) : t('PIN incorrecto') };
      },
    });
    const overlay = h('div', { class: 'overlay parent-ui' }, h('div', { class: 'dialog pin-dialog' }, pad.el));
    host.append(overlay);
    if (lockoutLeft() > 0) {
      const tick = () => {
        const left = lockoutLeft();
        pad.setMessage(left > 0 ? t('Espera {s} s para volver a intentar', { s: left }) : t('Escribe tu PIN de 4 dígitos'));
        if (left <= 0) clearInterval(timer);
      };
      tick();
      timer = setInterval(tick, 1000);
    }
  });
}

/** Crea un PIN nuevo (pide repetirlo). Devuelve el registro con hash listo para guardar, o null si cancelan. */
export function createNewPin({ host, title = t('Elige un PIN de 4 dígitos'), onCancel } = {}) {
  return new Promise((resolve) => {
    let first = null;
    const pad = createPinPad({
      title,
      hint: t('Lo necesitarás para entrar al panel de papás'),
      onCancel: onCancel ? () => (box.remove?.(), resolve(null)) : undefined,
      onSubmit: async (pin) => {
        if (!first) {
          first = pin;
          pad.reset(t('Repite el PIN'), t('Escríbelo otra vez para confirmar'));
          return null;
        }
        if (pin !== first) {
          first = null;
          pad.reset(title);
          return { error: t('No coinciden. Intenta de nuevo') };
        }
        const rec = await hashPin(pin);
        if (box.dataset.overlay) box.remove();
        resolve(rec);
        return null;
      },
    });
    const box = host || h('div', { class: 'overlay parent-ui', 'data-overlay': '1' }, h('div', { class: 'dialog pin-dialog' }, pad.el));
    if (host) host.append(pad.el);
    else document.getElementById('app').append(box);
  });
}

/**
 * El candado: se mantiene presionado 3 segundos. Muestra un anillo que se llena.
 * onOpen() se llama cuando el PIN es correcto.
 */
export function lockButton({ onOpen, cls = 'right' }) {
  const R = 30;
  const C = 2 * Math.PI * R;
  const circle = h('svg:circle', { cx: 36, cy: 36, r: R, 'stroke-dasharray': C, 'stroke-dashoffset': C });
  const ring = h('svg:svg', { class: 'ring', viewBox: '0 0 72 72', width: 68, height: 68 }, circle);
  const btn = h('button', { class: `corner-btn ${cls}`, type: 'button', 'aria-label': t('Panel para papás (mantén presionado)') }, ring, svgEl(icon('lock', 30)));
  holdPress(btn, {
    ms: HOLD_MS,
    onProgress: (p) => {
      circle.setAttribute('stroke-dashoffset', String(C * (1 - p)));
      btn.style.opacity = p > 0 ? '1' : '';
    },
    onDone: async () => {
      if (await askPin()) onOpen();
    },
  });
  return btn;
}
