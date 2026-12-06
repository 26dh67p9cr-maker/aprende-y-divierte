// Comprueba que cada `import { a, b } from './x.js'` pida nombres que x.js de verdad exporta.
// El navegador sólo lo descubre al ejecutar, y una pantalla en blanco no dice cuál faltó.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    if (['node_modules', '.git', 'tests', 'tools', 'docs'].includes(n)) continue;
    const p = join(d, n);
    statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') && files.push(p);
  }
})(ROOT);

const exportsOf = (src) => {
  const set = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z0-9_$]+)/g)) set.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) for (const part of m[1].split(',')) set.add(part.trim().split(/\s+as\s+/).pop());
  return set;
};

let bad = 0;
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/g)) {
    const target = resolve(dirname(f), m[2]);
    let tsrc;
    try {
      tsrc = readFileSync(target, 'utf8');
    } catch {
      console.log(`${f.slice(ROOT.length + 1)}: no existe ${m[2]}`);
      bad++;
      continue;
    }
    const ex = exportsOf(tsrc);
    for (const raw of m[1].split(',')) {
      const name = raw.trim().split(/\s+as\s+/)[0];
      if (name && !ex.has(name)) {
        console.log(`${f.slice(ROOT.length + 1)}: ${m[2]} no exporta «${name}»`);
        bad++;
      }
    }
  }
}
console.log(bad ? `${bad} problema(s)` : 'Imports correctos');
process.exit(bad ? 1 : 0);
