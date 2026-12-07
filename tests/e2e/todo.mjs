// Corre todas las pruebas de navegador una tras otra. Necesita Chrome o Edge.
//   npm run e2e            (las capturas quedan en .scratch/capturas)
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../../.scratch/capturas', import.meta.url));
mkdirSync(out, { recursive: true });
let mal = 0;
for (const f of ['juegos', 'creatividad', 'panel', 'limites', 'instalar']) {
  console.log(`\n=== ${f} ===`);
  try {
    execFileSync(process.execPath, [fileURLToPath(new URL(`./${f}.mjs`, import.meta.url)), out], { stdio: 'inherit' });
  } catch {
    mal++;
  }
}
console.log(mal ? `\n${mal} grupo(s) con fallos` : '\nTodas las pruebas de navegador pasaron');
process.exit(mal ? 1 : 0);
