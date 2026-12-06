// Prepara la publicación. NO empaqueta ni transforma nada: el sitio se sirve tal cual.
// Sólo calcula huellas y escribe tres cosas:
//   1. catalog.json      catálogo de juegos (id, versión, archivos, SHA-256, tamaño)
//   2. js/core/version.js versión y "build" de la app instalada
//   3. sw.js             lista de archivos a guardar sin conexión y versión de la caché
//
// Uso:  node tools/build.mjs   (cada vez que cambies algo antes de publicar)

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TEXT = new Set(['.js', '.mjs', '.json', '.html', '.css', '.svg', '.txt', '.md']);

const release = JSON.parse(readFileSync(join(ROOT, 'tools/release.json'), 'utf8'));

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}
const rel = (p) => relative(ROOT, p).split(sep).join('/');

/** Lee un archivo con saltos de línea LF: así la huella no cambia si Git convierte CRLF. */
function read(p) {
  const buf = readFileSync(p);
  if (!TEXT.has(extname(p).toLowerCase())) return buf;
  return Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
}
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

// ---------- Juegos ----------
const gamesDir = join(ROOT, 'js/games');
const games = [];
for (const id of readdirSync(gamesDir)) {
  const dir = join(gamesDir, id);
  if (!statSync(dir).isDirectory()) continue;
  const metaPath = join(dir, 'game.json');
  if (!existsSync(metaPath)) throw new Error(`Falta ${rel(metaPath)}`);
  const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
  if (meta.id !== id) throw new Error(`${rel(metaPath)}: "id" debe ser "${id}"`);
  if (!/^[a-z0-9-]{2,32}$/.test(id)) throw new Error(`id de juego no válido: ${id}`);
  if (!/^\d+\.\d+\.\d+$/.test(meta.version || '')) throw new Error(`${id}: version debe ser tipo 1.0.0`);
  if (!existsSync(join(dir, 'index.js'))) throw new Error(`${id}: falta index.js`);
  const files = walk(dir)
    .filter((p) => !p.endsWith('game.json'))
    .concat(existsSync(join(ROOT, 'assets/games', id)) ? walk(join(ROOT, 'assets/games', id)) : []);
  const entries = files
    .map((p) => {
      const buf = read(p);
      return { path: rel(p), sha256: sha(buf), size: buf.length };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
  games.push({
    id,
    version: meta.version,
    bundled: !!meta.bundled,
    name: meta.name,
    description: meta.description || '',
    minAge: meta.minAge ?? 2,
    maxAge: meta.maxAge ?? 5,
    skills: meta.skills || [],
    ...(meta.iconSvg ? { iconSvg: meta.iconSvg } : {}),
    size: entries.reduce((a, f) => a + f.size, 0),
    files: entries,
  });
}
games.sort((a, b) => a.id.localeCompare(b.id));
const notBundled = games.filter((g) => !g.bundled).map((g) => g.id);

// ---------- Archivos de la app (shell) ----------
const SKIP_DIRS = ['.git', '.github', '.scratch', 'node_modules', 'tests', 'tools', 'docs'];
const SKIP_FILES = new Set(['sw.js', 'catalog.json', 'package.json', '.gitignore', '.gitattributes']);
const shell = walk(ROOT)
  .map(rel)
  .filter((p) => !SKIP_DIRS.some((d) => p === d || p.startsWith(d + '/')))
  .filter((p) => !SKIP_FILES.has(p) && !p.endsWith('.md'))
  .filter((p) => !notBundled.some((id) => p.startsWith(`js/games/${id}/`) || p.startsWith(`assets/games/${id}/`)))
  .filter((p) => !p.endsWith('/game.json'))
  .sort();

const hashed = shell.filter((p) => p !== 'js/core/version.js').map((p) => `${p}\t${sha(read(join(ROOT, p)))}`);
const BUILD = sha(Buffer.from(hashed.join('\n'))).slice(0, 12);

writeFileSync(
  join(ROOT, 'js/core/version.js'),
  `// Generado por tools/build.mjs. No editar a mano.\nexport const APP_VERSION = '${release.appVersion}';\nexport const APP_BUILD = '${BUILD}';\n`,
);

// catalog.json (sin fechas: si nada cambia, el archivo queda idéntico)
const catalog = {
  schema: 1,
  app: { version: release.appVersion, build: BUILD },
  games,
};
writeFileSync(join(ROOT, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');

// sw.js
let sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
const list = ['./', ...shell].map((p) => `  '${p === './' ? './' : './' + p}'`).join(',\n');
sw = sw.replace(/const BUILD = '[^']*';/, `const BUILD = '${BUILD}';`);
sw = sw.replace(/\/\*PRECACHE-START\*\/[\s\S]*?\/\*PRECACHE-END\*\//, `/*PRECACHE-START*/\n${list}\n/*PRECACHE-END*/`);
writeFileSync(join(ROOT, 'sw.js'), sw);

console.log(`Build ${BUILD} · app ${release.appVersion} · ${shell.length} archivos sin conexión`);
for (const g of games) console.log(`  ${g.bundled ? 'incluido ' : 'instalable'} ${g.id} ${g.version} (${g.files.length} archivos, ${(g.size / 1024).toFixed(1)} KB)`);
