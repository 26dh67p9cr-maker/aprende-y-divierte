// Cliente mínimo del protocolo de Chrome (CDP) para probar la app de verdad, sin dependencias.
// Necesita Chrome o Edge instalado. Uso desde otros scripts: import { abrir } from './cdp.mjs'.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATOS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function abrir({ width = 1024, height = 768, port = 9333 } = {}) {
  const exe = CANDIDATOS.find((p) => existsSync(p));
  if (!exe) throw new Error('No encontré Chrome ni Edge. Define la variable CHROME con su ruta.');
  const dir = mkdtempSync(join(tmpdir(), 'ayd-chrome-'));
  const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--disable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  let list;
  for (let i = 0; i < 60; i++) {
    try {
      list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (list.find((t) => t.type === 'page')) break;
    } catch {}
    await sleep(250);
  }
  const target = list?.find((t) => t.type === 'page');
  if (!target) throw new Error('Chrome no arrancó');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => {
    ws.onopen = ok;
    ws.onerror = no;
  });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { ok, no } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? no(new Error(msg.error.message)) : ok(msg.result);
    } else if (msg.method) listeners.forEach((f) => f(msg));
  };
  const send = (method, params = {}) =>
    new Promise((ok, no) => {
      const n = ++id;
      pending.set(n, { ok, no });
      ws.send(JSON.stringify({ id: n, method, params }));
    });

  const logs = [];
  listeners.push((m) => {
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(`[${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    if (m.method === 'Runtime.exceptionThrown') logs.push('[excepción] ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push('[log] ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  // Mantiene la suite dentro del horario de juego predeterminado (7:00–19:30),
  // incluso si se ejecuta por la noche. Las pruebas pueden aplicar su propio desfase.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const realNow = Date.now.bind(Date); const morning = new Date(realNow()); morning.setHours(10, 0, 0, 0); const offset = morning.getTime() - realNow(); Date.now = () => realNow() + offset; })();` });
  const setSize = (w, h, mobile = true) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
  await setSize(width, height);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });

  const api = {
    send,
    logs,
    setSize,
    goto: async (url) => {
      await send('Page.navigate', { url });
      await sleep(300);
    },
    /** Evalúa una expresión (puede ser async) y devuelve su valor. */
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async waitFor(expr, ms = 8000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        try {
          if (await api.eval(expr)) return true;
        } catch {}
        await sleep(100);
      }
      throw new Error('Se agotó la espera: ' + expr);
    },
    /** Toque real en pantalla (x, y en píxeles CSS). */
    async tap(x, y, hold = 40) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await sleep(hold);
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
    async drag(x0, y0, x1, y1, steps = 8) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      for (let i = 1; i <= steps; i++) {
        await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }] });
        await sleep(16);
      }
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
    async center(selector) {
      return api.eval(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; })()`);
    },
    async tapSel(selector) {
      const c = await api.center(selector);
      if (!c) throw new Error('No existe ' + selector);
      await api.tap(c.x, c.y);
    },
    async shot(file) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      const { writeFileSync } = await import('node:fs');
      writeFileSync(file, Buffer.from(data, 'base64'));
    },
    async close() {
      try {
        ws.close();
      } catch {}
      proc.kill();
      await sleep(300);
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {}
    },
  };
  return api;
}
