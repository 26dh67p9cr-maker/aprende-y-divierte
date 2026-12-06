// Traducciones. El español de México es el idioma base: el texto original ES la clave.
//
//   t('Hola {nombre}', { nombre: 'Sofi' })
//
// Para agregar otro idioma: crear js/i18n/<código>.js con
//   export default { 'Texto en español': 'Translated text', ... }
// y añadir una línea en LANGS. Lo que falte se muestra en español, nunca se rompe.

export const LANGS = [
  { code: 'es-MX', name: 'Español (México)' },
  // { code: 'en', name: 'English' },
];

let table = {};
let current = 'es-MX';

export async function loadLang(code) {
  current = LANGS.some((l) => l.code === code) ? code : 'es-MX';
  table = {};
  if (current === 'es-MX') return current;
  try {
    table = (await import(`../i18n/${current}.js`)).default || {};
  } catch {
    table = {};
  }
  return current;
}

export const lang = () => current;

export function t(text, vars) {
  let out = table[text] ?? text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return out;
}
