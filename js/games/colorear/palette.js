import { PENCILS } from '../../core/palette.js';

export const COLOR_GROUPS = [
  { id: 'primary', name: 'Primarios', colors: ['rojo', 'amarillo', 'celeste'] },
  { id: 'secondary', name: 'Secundarios', colors: ['naranja', 'verde', 'morado'] },
  { id: 'warm', name: 'Sol y fuego', colors: ['rojo', 'naranja', 'coral', 'mandarina', 'mango', 'cereza'] },
  { id: 'cool', name: 'Mar y bosque', colors: ['verde', 'menta', 'turquesa', 'cielo', 'celeste', 'azul tinta'] },
  { id: 'pastel', name: 'Pastel', colors: ['rosa', 'lavanda', 'uva', 'mango', 'menta', 'cielo'] },
  { id: 'earth', name: 'Neutros y tierra', colors: ['café', 'arena', 'gris', 'noche'] },
];

const EXTRA = [
  ['coral', '#ff6b6b'], ['mandarina', '#ff922b'], ['mango', '#ffd43b'], ['lima', '#a9e34b'],
  ['menta', '#38d9a9'], ['cielo', '#4dabf7'], ['azul tinta', '#4263eb'], ['lavanda', '#9775fa'],
  ['uva', '#da77f2'], ['cereza', '#c2255c'], ['arena', '#d6b98c'], ['noche', '#343a40'],
];

export const COLORS = [...PENCILS, ...EXTRA.map(([id, hex]) => ({ id, hex }))];
export const colorById = (id) => COLORS.find((c) => c.id === id) || COLORS[0];
export const colorByHex = (hex) => COLORS.find((c) => c.hex.toLowerCase() === String(hex).toLowerCase()) || COLORS[0];

export function mixHex(a, b) {
  const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mixed = parse(a).map((v, i) => Math.round((v + parse(b)[i]) / 2));
  return '#' + mixed.map((v) => v.toString(16).padStart(2, '0')).join('');
}
