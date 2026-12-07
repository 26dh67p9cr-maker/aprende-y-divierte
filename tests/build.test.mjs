import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateCatalog } from '../js/core/updater.js';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const TEXT_EXTENSIONS = new Set(['.js', '.mjs', '.json', '.html', '.css', '.svg', '.txt', '.md']);

function copia() {
  const tmp = mkdtempSync(join(tmpdir(), 'ayd-build-'));
  cpSync(REPO, tmp, { recursive: true, filter: (p) => !/[\/](\.git|node_modules)([\/]|$)/.test(p.slice(REPO.length)) });
  return tmp;
}
const construir = (dir) => execFileSync(process.execPath, [join(dir, 'tools', 'build.mjs')], { cwd: dir, stdio: 'pipe' });

test('el build genera un catálogo válido cuyas huellas coinciden con los archivos', () => {
  const dir = copia();
  try {
    construir(dir);
    const cat = validateCatalog(JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8')));
    assert.ok(cat.games.length >= 4, 'los cuatro juegos incluidos');
    for (const g of cat.games) {
      for (const f of g.files) {
        const raw = readFileSync(join(dir, f.path));
        const content = TEXT_EXTENSIONS.has(extname(f.path).toLowerCase())
          ? Buffer.from(raw.toString('utf8').replace(/\r\n/g, '\n'), 'utf8')
          : raw;
        assert.equal(createHash('sha256').update(content).digest('hex'), f.sha256, f.path);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('el build es estable: sin cambios, el mismo build y el mismo catálogo', () => {
  const dir = copia();
  try {
    construir(dir);
    const a = readFileSync(join(dir, 'catalog.json'), 'utf8');
    const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
    construir(dir);
    assert.equal(readFileSync(join(dir, 'catalog.json'), 'utf8'), a);
    assert.equal(readFileSync(join(dir, 'sw.js'), 'utf8'), sw);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('el service worker guarda toda la app y un cambio de código cambia el build', () => {
  const dir = copia();
  try {
    construir(dir);
    const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
    const lista = [...sw.matchAll(/^\s+'(\.\/[^']*)'/gm)].map((m) => m[1]);
    for (const p of ['./', './index.html', './manifest.json', './js/core/app.js', './js/games/colorear/index.js', './js/games/colorear/pictures.js', './css/games.css']) assert.ok(lista.includes(p), p);
    for (const p of lista) if (p !== './') assert.ok(existsSync(join(dir, p)), 'existe ' + p);
    const build1 = /BUILD = '([0-9a-f]+)'/.exec(sw)[1];
    cpSync(join(dir, 'css/base.css'), join(dir, 'css/base.css.bak'));
    // un cambio en un archivo de la app cambia el build
    const css = readFileSync(join(dir, 'css/base.css'), 'utf8');
    execFileSync(process.execPath, ['-e', `require('fs').writeFileSync(${JSON.stringify(join(dir, 'css/base.css'))}, ${JSON.stringify(css + '\n/* cambio */\n')})`]);
    construir(dir);
    assert.notEqual(/BUILD = '([0-9a-f]+)'/.exec(readFileSync(join(dir, 'sw.js'), 'utf8'))[1], build1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('un juego no incluido (bundled:false) va en el catálogo pero NO en la caché de la app', () => {
  const dir = copia();
  try {
    cpSync(join(REPO, 'tests/fixtures/juego-ejemplo'), join(dir, 'js/games/ejemplo'), { recursive: true });
    construir(dir);
    const cat = JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8'));
    assert.ok(cat.games.some((g) => g.id === 'ejemplo' && !g.bundled));
    assert.ok(!readFileSync(join(dir, 'sw.js'), 'utf8').includes('games/ejemplo'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
