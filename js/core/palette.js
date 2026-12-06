// Colores compartidos por todos los juegos. Muy brillantes y con buen contraste sobre blanco.

export const PENCILS = [
  { id: 'rojo', hex: '#ff3b4e' },
  { id: 'naranja', hex: '#ff8a1f' },
  { id: 'amarillo', hex: '#ffd91a' },
  { id: 'verde', hex: '#3fcf4f' },
  { id: 'turquesa', hex: '#12c6b8' },
  { id: 'celeste', hex: '#35a7ff' },
  { id: 'morado', hex: '#8a5cff' },
  { id: 'rosa', hex: '#ff5fb7' },
  { id: 'cafe', hex: '#a86b3c' },
  { id: 'gris', hex: '#4b4a6b' },
];

export const colorHex = (id) => (PENCILS.find((c) => c.id === id) || PENCILS[0]).hex;

// Animales que la niña puede elegir como favorito (coinciden con los dibujos de Colorear).
export const ANIMALS = ['gato', 'perro', 'conejo', 'pez', 'mariposa'];

export const INK = '#2b2350';
