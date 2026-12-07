// Motor de audio con Web Audio: todo se sintetiza en código (sin archivos de sonido).
// Música generativa tipo caja de música, suave, en escala pentatónica (siempre suena bien).
import { clamp } from './util.js';

// Escala pentatónica de Do mayor, de C4 a A5. El índice 0..9 equivale al color elegido.
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
export const NOTES = SCALE.length;

let ctx = null;
let master;
let musicBus;
let sfxBus;
let noiseBuf = null;
let catBuffer = null;
const foleys = new Map();
const vols = { master: 0.8, music: 0.5, sfx: 0.9, musicOn: true };
let muted = false;
let voiceOn = true;
let hapticsOn = true;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    return null;
  }
  master = ctx.createGain();
  musicBus = ctx.createGain();
  sfxBus = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  musicBus.connect(master);
  sfxBus.connect(master);
  master.connect(comp);
  comp.connect(ctx.destination);
  apply();
  return ctx;
}

function apply() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(muted ? 0 : vols.master, t, 0.03);
  sfxBus.gain.setTargetAtTime(vols.sfx, t, 0.03);
  musicBus.gain.setTargetAtTime(vols.musicOn ? vols.music * 0.6 : 0, t, 0.05);
}

/** Campana / caja de música: una onda seno más un armónico que se apaga rápido. */
function bell(freq, { when = 0, dur = 0.9, gain = 0.28, bus = sfxBus } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  out.connect(bus);
  for (const [mult, g, d] of [[1, 1, dur], [2.76, 0.22, dur * 0.35], [5.4, 0.08, dur * 0.18]]) {
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mult;
    og.gain.setValueAtTime(g, t0);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(og);
    og.connect(out);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
}

function blip(f0, f1, { when = 0, dur = 0.14, gain = 0.2, type = 'sine' } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(sfxBus);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

function noise({ when = 0, dur = 0.2, gain = 0.12, freq = 1800 } = {}) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = ctx.currentTime + when;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t0);
  f.frequency.exponentialRampToValueAtTime(freq * 0.4, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  s.start(t0);
  s.stop(t0 + dur + 0.05);
}

function stopFoley(id) {
  const foley = foleys.get(id);
  if (!foley || !ctx) return;
  foleys.delete(id);
  const t = ctx.currentTime;
  foley.gain.gain.cancelScheduledValues(t);
  foley.gain.gain.setTargetAtTime(0.0001, t, 0.025);
  try { foley.source.stop(t + 0.11); } catch {}
}

function stopAllFoley() { for (const id of [...foleys.keys()]) stopFoley(id); }

function foleyStart(id, kind, size) {
  if (!ensure() || muted || foleys.has(id)) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource(); source.buffer = noiseBuf; source.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = kind === 'eraser' ? 'lowpass' : 'bandpass';
  const base = { pencil: 1900, crayon: 740, chalk: 520, eraser: 550 + Math.max(0, 70 - size) * 15, sponge: 1100, watercolor: 430, marker: 1250, pen: 2100, glitter: 1800 }[kind] || 900;
  filter.frequency.value = base;
  const gain = ctx.createGain();
  const density = clamp(size / 40, 0.55, 1.45);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(kind === 'watercolor' ? 0.012 : 0.018 * density, ctx.currentTime + 0.045);
  source.connect(filter); filter.connect(gain); gain.connect(sfxBus); source.start();
  foleys.set(id, { source, filter, gain, base });
}

function foleyMove(id, speed) {
  const foley = foleys.get(id); if (!foley || !ctx) return;
  const ratio = clamp(speed * 90, 0.55, 1.8);
  foley.filter.frequency.setTargetAtTime(clamp(foley.base * ratio, 240, 4800), ctx.currentTime, 0.035);
  foley.gain.gain.setTargetAtTime(clamp(0.014 * ratio, 0.006, 0.025), ctx.currentTime, 0.04);
}

async function loadLocalSounds() {
  if (!ensure() || catBuffer) return;
  try {
    const response = await fetch(new URL('../../assets/audio/maullido-gata.ogg', import.meta.url));
    if (!response.ok) return;
    catBuffer = await ctx.decodeAudioData(await response.arrayBuffer());
  } catch {
    // Si el formato o el dispositivo no lo admiten, los demás sonidos siguen funcionando.
  }
}

function speakWelcome(name = '') {
  if (!voiceOn || muted || vols.master * vols.sfx <= 0) return;
  const synth = window.speechSynthesis;
  const Utterance = window.SpeechSynthesisUtterance;
  if (!synth || !Utterance) return;
  const voices = synth.getVoices().filter((v) => v.localService && /^es(?:-|$)/i.test(v.lang));
  const voice = voices.find((v) => /^es-mx$/i.test(v.lang)) || voices.find((v) => /^es/i.test(v.lang));
  if (!voice) return;
  synth.cancel();
  const cleanName = String(name || '').trim().slice(0, 14);
  const phrase = cleanName ? '¡Hola, ' + cleanName + '! ¿Jugamos?' : '¡Hola! ¿Jugamos?';
  const utterance = new Utterance(phrase);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.94;
  utterance.pitch = 1.08;
  utterance.volume = Math.min(1, vols.master * vols.sfx);
  synth.speak(utterance);
}

// ---------- Música generativa ----------
const CHORDS = [[0, 2, 3], [4, 5, 7], [2, 3, 5], [3, 5, 6]]; // acordes con las notas de la escala
const EIGHTH = 0.34; // segundos por corchea (~88 bpm)
const IDLE_MS = 9000; // la música se apaga sola si nadie toca nada

const music = {
  playing: false,
  timer: null,
  nextT: 0,
  step: 0,
  lastPoke: 0,
  /** Se llama cada vez que la niña hace algo: arranca la música y la mantiene viva. */
  poke() {
    if (!vols.musicOn || muted) return;
    this.lastPoke = performance.now();
    if (!this.playing) this.start();
  },
  start() {
    if (!ensure() || this.playing) return;
    ctx.resume?.();
    this.playing = true;
    this.nextT = ctx.currentTime + 0.1;
    this.step = 0;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    musicBus.gain.linearRampToValueAtTime(vols.musicOn ? vols.music * 0.6 : 0, ctx.currentTime + 1.2);
    this.timer = setInterval(() => this.schedule(), 120);
  },
  stop(fade = 1.5) {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    if (ctx) {
      const t = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setValueAtTime(musicBus.gain.value, t);
      musicBus.gain.linearRampToValueAtTime(0.0001, t + fade);
      setTimeout(() => apply(), fade * 1000 + 100);
    }
  },
  schedule() {
    if (!ctx) return;
    if (muted || !vols.musicOn || performance.now() - this.lastPoke > IDLE_MS) return this.stop();
    while (this.nextT < ctx.currentTime + 0.4) {
      const bar = Math.floor(this.step / 8) % CHORDS.length;
      const k = this.step % 8;
      const chord = CHORDS[bar];
      const arp = [0, 1, 2, 1, 0, 1, 2, 1][k];
      const when = this.nextT - ctx.currentTime;
      bell(SCALE[chord[arp]], { when, dur: 1.1, gain: 0.5, bus: musicBus });
      if (k === 0) bell(SCALE[chord[0]] / 2, { when, dur: 1.8, gain: 0.55, bus: musicBus });
      if (k % 2 === 1 && Math.random() < 0.4) bell(SCALE[Math.floor(Math.random() * 8) + 2] * 1, { when: when + EIGHTH / 2, dur: 0.8, gain: 0.3, bus: musicBus });
      this.nextT += EIGHTH;
      this.step++;
    }
  },
};

export const audio = {
  music,
  /** Hay que llamarlo en el primer toque: los navegadores no dejan sonar antes. */
  unlock() {
    ensure();
    if (ctx && ctx.state !== 'running') ctx.resume?.();
  },
  set({ master: m, music: mu, sfx, musicOn, muted: mt, voiceOn: vo, hapticsOn: ho } = {}) {
    if (m != null) vols.master = m;
    if (mu != null) vols.music = mu;
    if (sfx != null) vols.sfx = sfx;
    if (musicOn != null) vols.musicOn = musicOn;
    if (mt != null) muted = mt;
    if (vo != null) voiceOn = vo;
    if (ho != null) hapticsOn = ho;
    apply();
    if (muted || vols.sfx <= 0) stopAllFoley();
    if (muted || !voiceOn) window.speechSynthesis?.cancel();
    if (muted || !vols.musicOn) music.stop(0.3);
  },
  get muted() {
    return muted;
  },
  toggleMute() {
    this.set({ muted: !muted });
    return muted;
  },
  loadAssets() {
    return loadLocalSounds();
  },
  /** Saludo instrumental breve, sólo se invoca después de un toque. */
  intro() {
    if (!ensure() || muted) return;
    blip(470, 720, { dur: 0.2, gain: 0.12 });
    bell(SCALE[4], { when: 0.06, dur: 0.65, gain: 0.2 });
    bell(SCALE[7], { when: 0.18, dur: 0.72, gain: 0.19 });
    bell(SCALE[9], { when: 0.31, dur: 0.82, gain: 0.18 });
    bell(SCALE[9] * 2, { when: 0.4, dur: 1.05, gain: 0.08 });
  },
  /** Efectos breves distintos para cada material de dibujo. */
  tool(kind) {
    if (!ensure() || muted) return;
    if (kind === 'marker') { noise({ dur: 0.11, gain: 0.07, freq: 1500 }); blip(420, 540, { dur: 0.12, gain: 0.1 }); }
    else if (kind === 'crayon') { noise({ dur: 0.14, gain: 0.1, freq: 900 }); noise({ when: 0.08, dur: 0.1, gain: 0.06, freq: 1300 }); }
    else if (kind === 'pencil') blip(980, 1420, { dur: 0.085, gain: 0.11, type: 'triangle' });
    else if (kind === 'pen') blip(1350, 610, { dur: 0.07, gain: 0.1 });
    else if (kind === 'watercolor') { noise({ dur: 0.18, gain: 0.09, freq: 620 }); bell(SCALE[5], { when: 0.06, dur: 0.55, gain: 0.08 }); }
    else if (kind === 'glitter') { bell(SCALE[9], { dur: 0.55, gain: 0.16 }); bell(SCALE[7] * 2, { when: 0.07, dur: 0.7, gain: 0.11 }); }
    else if (kind === 'chalk') noise({ dur: 0.14, gain: 0.075, freq: 560 });
    else if (kind === 'sponge') { noise({ dur: 0.08, gain: 0.06, freq: 740 }); blip(240, 310, { dur: 0.12, gain: 0.07 }); }
    else if (kind === 'eraser') noise({ dur: 0.1, gain: 0.07, freq: 450 });
    else if (kind === 'mix') { bell(SCALE[3], { dur: 0.45, gain: 0.13 }); bell(SCALE[5], { when: 0.09, dur: 0.5, gain: 0.12 }); }
    else if (kind === 'paper') { noise({ dur: 0.11, gain: 0.045, freq: 900 }); bell(SCALE[2], { when: 0.03, dur: 0.35, gain: 0.08 }); }
  },
  foleyStart(id, kind, size) { foleyStart(id, kind, size); },
  foleyMove(id, speed) { foleyMove(id, speed); },
  foleyStop(id) { stopFoley(id); },
  /** Vibración leve sólo donde el navegador ofrece Navigator.vibrate. */
  haptic(kind = 'tap') {
    if (!hapticsOn || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const pattern = { plumon: 8, crayola: 13, lapiz: 5, pluma: 4, acuarela: 16, brillo: [6, 18, 6], gis: 12, esponja: [5, 10, 5], trama: 5, borrador: 10, tap: 7, fill: 9 }[kind] || 6;
    try { navigator.vibrate(pattern); } catch {}
  },
  /** Usa sólo voces españolas locales disponibles en el dispositivo. */
  sayWelcome(name) {
    speakWelcome(name);
  },
  /** Maullido CC0 precargado al arrancar, mezclado con el volumen de efectos. */
  meow({ when = 0 } = {}) {
    if (!ensure() || !catBuffer || muted) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = catBuffer;
    source.playbackRate.value = 0.97 + Math.random() * 0.06;
    gain.gain.value = 0.48;
    source.connect(gain);
    gain.connect(sfxBus);
    source.start(ctx.currentTime + when);
  },

  /** Nota de la escala (0..9). Cada color tiene la suya. */
  note(i, opts) {
    if (!ensure()) return;
    bell(SCALE[((i % NOTES) + NOTES) % NOTES], opts);
  },
  tap() {
    if (!ensure()) return;
    blip(520, 760, { dur: 0.09, gain: 0.14 });
  },
  pop(size01 = 0.5) {
    if (!ensure()) return;
    const f = 650 - size01 * 210;
    blip(f, f * 0.46, { dur: 0.15, gain: 0.22, type: 'sine' });
    blip(f * 0.56, f * 1.32, { when: 0.035, dur: 0.22, gain: 0.12, type: 'triangle' });
    noise({ when: 0.015, dur: 0.09, gain: 0.055, freq: 2300 - size01 * 500 });
    bell(SCALE[7 + Math.round((1 - size01) * 2)], { when: 0.065, dur: 0.65, gain: 0.12 });
  },
  good() {
    if (!ensure()) return;
    bell(SCALE[5], { gain: 0.3 });
    bell(SCALE[8], { when: 0.11, gain: 0.3 });
  },
  /** Un tropiezo suave: nunca suena a regaño. */
  oops() {
    if (!ensure()) return;
    blip(330, 250, { dur: 0.28, gain: 0.13, type: 'triangle' });
  },
  star() {
    if (!ensure()) return;
    bell(SCALE[7], { gain: 0.25 });
    bell(SCALE[9], { when: 0.1, gain: 0.25 });
    bell(SCALE[9] * 1.5, { when: 0.2, gain: 0.2, dur: 1.2 });
  },
  success() {
    if (!ensure()) return;
    [5, 7, 8, 9].forEach((n, i) => bell(SCALE[n], { when: i * 0.12, gain: 0.3, dur: 1.2 }));
    bell(SCALE[9] * 2, { when: 0.5, gain: 0.2, dur: 1.5 });
  },
  celebrate() {
    if (!ensure()) return;
    this.success();
    for (let i = 0; i < 9; i++) bell(SCALE[3 + Math.floor(Math.random() * 7)] * 2, { when: 0.5 + i * 0.09, gain: 0.14, dur: 0.7 });
    noise({ when: 0, dur: 0.35, gain: 0.08, freq: 3000 });
  },
  swoosh() {
    if (!ensure()) return;
    noise({ dur: 0.25, gain: 0.08, freq: 1500 });
  },
  /** Aviso suave de que falta poco: tres notas que bajan, como una canción de cuna. */
  warn() {
    if (!ensure()) return;
    [8, 7, 5].forEach((n, i) => bell(SCALE[n], { when: i * 0.35, gain: 0.22, dur: 1.4 }));
  },
  bye() {
    if (!ensure()) return;
    [7, 5, 3, 2, 0].forEach((n, i) => bell(SCALE[n], { when: i * 0.4, gain: 0.22, dur: 1.8 }));
  },
};
