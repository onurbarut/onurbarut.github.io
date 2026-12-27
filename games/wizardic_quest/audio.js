// audio.js: every sound is synthesised, so there is nothing to download.
import { onEvent } from './events.js';
import { state } from './state.js';

let ac, sfx, music, noiseBuf, echo;
const gains = { sound: true, music: true };
const last = {};

export function setAudio(kind, on) {
  gains[kind] = on;
  if (ac) (kind === 'sound' ? sfx : music).gain.setTargetAtTime(on ? (kind === 'sound' ? 0.5 : 0.3) : 0, ac.currentTime, 0.05);
}
/** Browsers allow sound only after a click or key press. */
export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  const out = ac.createDynamicsCompressor(); out.connect(ac.destination);
  sfx = ac.createGain(); music = ac.createGain(); sfx.connect(out); music.connect(out);
  sfx.gain.value = gains.sound ? 0.5 : 0; music.gain.value = gains.music ? 0.3 : 0;
  echo = ac.createDelay(1); echo.delayTime.value = 0.36;
  const fb = ac.createGain(); fb.gain.value = 0.34; echo.connect(fb); fb.connect(echo); echo.connect(music);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  setInterval(schedule, 60);
}
export function suspendAudio(yes) { if (ac) yes ? ac.suspend() : ac.resume(); }

function tone(f0, f1, dur, { type = 'square', vol = 0.2, at = 0, cut = 5000, out = sfx, attack = 0.004, send } = {}) {
  if (!ac) return;
  const t = Math.max(ac.currentTime, at || ac.currentTime), o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  f.type = 'lowpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(out); if (send) g.connect(send);
  o.start(t); o.stop(t + dur + 0.02);
}
function hiss(dur, { vol = 0.2, from = 3000, to = 300, at = 0, out = sfx, type = 'lowpass' } = {}) {
  if (!ac) return;
  const t = Math.max(ac.currentTime, at || ac.currentTime), s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur);
}
const jitter = f => f * (0.94 + Math.random() * 0.12);
const chime = (notes, gap, opt) => notes.forEach((n, i) => tone(n, n, 0.32, { type: 'triangle', vol: 0.22, at: ac ? ac.currentTime + i * gap : 0, ...opt }));

const SOUNDS = {
  cast: [0.05, d => { if (d.staff === 'rime') { hiss(0.1, { vol: 0.1, from: 6000, to: 2400, type: 'highpass' }); tone(jitter(1300), 700, 0.09, { type: 'triangle', vol: 0.1 }); } else if (d.staff === 'storm') { hiss(0.12, { vol: 0.17, from: 7000, to: 1200 }); tone(jitter(190), 70, 0.12, { type: 'sawtooth', vol: 0.09, cut: 1800 }); } else tone(jitter(760), 240, 0.11, { vol: 0.09, cut: 2600 }); }],
  blast: [0.06, () => { hiss(0.32, { vol: 0.26, from: 1500, to: 80 }); tone(130, 38, 0.3, { type: 'sine', vol: 0.3 }); }],
  vanish: [0.1, () => tone(700, 180, 0.4, { type: 'sine', vol: 0.09, attack: 0.08 })],
  revive: [0, () => chime([440, 554, 659, 880, 1108], 0.09, { vol: 0.28 })],
  travel: [0, () => { hiss(1.4, { vol: 0.16, from: 300, to: 2400 }); chime([330, 415, 494, 659], 0.16, { vol: 0.16 }); }],
  hit: [0.035, d => { hiss(0.06, { vol: d.crit ? 0.26 : 0.13, from: 2600 }); tone(jitter(d.crit ? 420 : 280), 90, 0.08, { vol: d.crit ? 0.2 : 0.1 }); }],
  kill: [0.05, d => { hiss(0.22, { vol: 0.2, from: 1800, to: 120 }); tone(jitter(200), 45, 0.22, { vol: 0.16, type: 'sawtooth', cut: 1400 }); if (d.m.boss) { hiss(1.6, { vol: 0.5, from: 900, to: 60 }); tone(120, 26, 1.6, { vol: 0.5, type: 'sawtooth', cut: 700 }); } }],
  hurt: [0.1, () => { tone(240, 60, 0.28, { vol: 0.34, type: 'sawtooth', cut: 1500 }); hiss(0.16, { vol: 0.24, from: 1200 }); }],
  blink: [0, () => { tone(300, 1500, 0.16, { type: 'sine', vol: 0.2 }); hiss(0.2, { vol: 0.12, from: 900, to: 6000, type: 'highpass' }); }],
  nova: [0, () => { tone(110, 32, 0.8, { type: 'sine', vol: 0.6 }); hiss(0.6, { vol: 0.34, from: 5000, to: 120 }); chime([880, 1318], 0.05, { vol: 0.12 }); }],
  chain: [0.06, () => hiss(0.09, { vol: 0.14, from: 7000, to: 2500, type: 'highpass' })],
  windup: [0.12, d => { if (d.act !== 'raise') tone(d.m.boss ? 150 : 330, d.m.boss ? 300 : 500, 0.22, { vol: 0.07, type: 'triangle' }); }],
  charge: [0.08, () => hiss(0.4, { vol: 0.2, from: 500, to: 1800 })],
  crash: [0, () => { hiss(0.35, { vol: 0.36, from: 900, to: 80 }); tone(90, 34, 0.35, { vol: 0.4, type: 'sine' }); }],
  spit: [0.07, () => tone(jitter(420), 180, 0.16, { vol: 0.09, type: 'sawtooth', cut: 1600 })],
  erupt: [0.05, () => { hiss(0.3, { vol: 0.2, from: 1400, to: 100 }); tone(150, 40, 0.3, { vol: 0.2, type: 'sine' }); }],
  roar: [0, d => { tone(d.rage ? 170 : 130, 48, 1.1, { vol: 0.34, type: 'sawtooth', cut: 900 }); tone(d.rage ? 176 : 137, 44, 1.1, { vol: 0.3, type: 'sawtooth', cut: 700 }); hiss(1, { vol: 0.2, from: 1100, to: 200 }); }],
  boss: [0, () => { tone(98, 40, 1.8, { vol: 0.45, type: 'sawtooth', cut: 700 }); hiss(1.5, { vol: 0.3, from: 800, to: 90 }); }],
  pickup: [0.03, d => { if (d.kind === 'essence') chime([659, 988, 1318], 0.06); else if (d.kind === 'gold') chime([1318, 1760], 0.045, { vol: 0.09 }); else tone(jitter(1050), 1400, 0.06, { type: 'sine', vol: 0.06 }); }],
  level: [0, () => chime([523, 659, 784, 1046], 0.07, { vol: 0.26 })],
  boon: [0, d => chime(d.fusion ? [392, 494, 587, 784, 988, 1174] : [392, 587, 880], 0.06)],
  forge: [0, () => { tone(1900, 1700, 0.35, { type: 'triangle', vol: 0.2 }); hiss(0.08, { vol: 0.3, from: 5000 }); }],
  denied: [0.1, () => tone(180, 140, 0.16, { vol: 0.14 })],
  quest: [0, () => chime([784, 988, 1174, 1568], 0.09)],
  wave: [0, d => chime(d.boss ? [220, 207, 220, 155] : [330, 440, 523], d.boss ? 0.2 : 0.11, { type: 'sawtooth', cut: 1500, vol: 0.2 })],
  clear: [0, () => chime([523, 659, 784, 659, 1046], 0.1)],
  over: [0, () => chime([392, 370, 311, 233], 0.22, { type: 'sawtooth', cut: 1100 })],
  won: [0, () => chime([523, 659, 784, 1046, 1318, 1568], 0.12, { vol: 0.28 })],
  click: [0, () => tone(620, 760, 0.05, { vol: 0.08 })],
};
export function play(name, d = {}) {
  if (!ac || !gains.sound) return;
  const s = SOUNDS[name]; if (!s || ac.currentTime - (last[name] ?? -9) < s[0]) return;
  last[name] = ac.currentTime; s[1](d);
}
onEvent((type, d) => { if (!state.attract) play(type, d); });

// Music: a four-chord loop per land. Drums and pace follow what is happening in the clearing.
const CHORDS = [
  [[57, 60, 64, 69], [53, 57, 60, 65], [50, 53, 57, 62], [52, 56, 59, 64]],
  [[52, 55, 59, 64], [60, 64, 67, 72], [57, 60, 64, 69], [59, 62, 66, 71]],
  [[50, 53, 57, 62], [51, 55, 58, 63], [55, 58, 62, 67], [57, 61, 64, 69]],
];
const hz = n => 440 * 2 ** ((n - 69) / 12);
let beat = 0, nextBeat = 0;
function schedule() {
  if (!ac || ac.state !== 'running' || !gains.music) { nextBeat = 0; return; }
  if (nextBeat < ac.currentTime) nextBeat = ac.currentTime + 0.05;
  while (nextBeat < ac.currentTime + 0.18) {
    const fight = !state.attract && state.mode === 'play' && state.wave.phase === 'fight', boss = fight && state.wave.boss;
    const len = 60 / (boss ? 138 : fight ? 112 : 84) / 4, bar_ = Math.floor(beat / 16), chord = CHORDS[state.map.land][bar_ % 4], b = beat % 16, t = nextBeat;
    const o = { at: t, out: music };
    if (b === 0) for (const n of chord.slice(0, 3)) for (const det of [-0.06, 0.06]) tone(hz(n + det), hz(n + det), len * 17, { ...o, type: 'triangle', vol: 0.09, cut: 900, attack: 0.5 });
    if (b % 2 === 0 && (fight || b % 4 !== 2)) { const n = chord[[0, 2, 3, 1, 2, 3, 1, 2][b / 2]] + 12; tone(hz(n), hz(n), len * 3, { ...o, type: 'square', vol: 0.055, cut: boss ? 2200 : 1500, send: echo }); }
    if (fight ? b % 4 === 0 || (boss && b % 2 === 0) : b === 0 || b === 10) tone(hz(chord[0] - 12), hz(chord[0] - 12), len * (fight ? 2.4 : 5), { ...o, type: 'triangle', vol: 0.3, cut: 700 });
    if (fight) {
      if (b === 0 || b === 8 || (boss && b % 4 === 0) || b === 11) tone(130, 38, 0.18, { ...o, type: 'sine', vol: 0.55 });
      if (b === 4 || b === 12) hiss(0.13, { at: t, out: music, vol: 0.22, from: 3200, to: 700 });
      if (b % 2 === 0) hiss(0.03, { at: t, out: music, vol: 0.09, from: 9000, to: 7000, type: 'highpass' });
    }
    beat++; nextBeat += len;
  }
}
