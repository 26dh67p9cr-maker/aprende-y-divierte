// Motor de audio con Web Audio: todo se sintetiza en código (sin archivos de sonido).
// Música generativa tipo caja de música, suave, en escala pentatónica (siempre suena bien).

// Escala pentatónica de Do mayor, de C4 a A5. El índice 0..9 equivale al color elegido.
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
export const NOTES = SCALE.length;

let ctx = null;
let master;
let musicBus;
let sfxBus;
let noiseBuf = null;
const vols = { master: 0.8, music: 0.5, sfx: 0.9, musicOn: true };
let muted = false;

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
  set({ master: m, music: mu, sfx, musicOn, muted: mt } = {}) {
    if (m != null) vols.master = m;
    if (mu != null) vols.music = mu;
    if (sfx != null) vols.sfx = sfx;
    if (musicOn != null) vols.musicOn = musicOn;
    if (mt != null) muted = mt;
    apply();
    if (muted || !vols.musicOn) music.stop(0.3);
  },
  get muted() {
    return muted;
  },
  toggleMute() {
    this.set({ muted: !muted });
    return muted;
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
    const f = 900 - size01 * 500;
    blip(f, f * 0.35, { dur: 0.16, gain: 0.22 });
    noise({ dur: 0.08, gain: 0.07, freq: 2600 });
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
