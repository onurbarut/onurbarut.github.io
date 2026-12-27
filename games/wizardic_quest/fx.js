// fx.js: particles, numbers and shake. Purely cosmetic, so it uses Math.random, never the run's seed.
import { onEvent } from './events.js';
import { state } from './state.js';
import { TAU } from './utils.js';

export const fx = { parts: [], texts: [], rings: [], bolts: [], corpses: [], shake: 0, stop: 0, flash: 0, calm: false };
const rnd = (a, b) => a + (b - a) * Math.random();
const CAP = 700;

export function resetFx() { Object.assign(fx, { parts: [], texts: [], rings: [], bolts: [], corpses: [], shake: 0, stop: 0, flash: 0 }); }

export function spark(x, y, n, colors, { speed = 160, life = 0.45, size = 2, grav = 0, up = 0, spread = TAU, angle = 0, glow = false } = {}) {
  for (let i = 0; i < n && fx.parts.length < CAP; i++) {
    const a = angle + (Math.random() - 0.5) * spread, v = speed * rnd(0.3, 1);
    fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, grav, life: life * rnd(0.6, 1.2), max: life, color: colors[(Math.random() * colors.length) | 0], size: size * rnd(0.6, 1.3), glow });
  }
}
function text(x, y, str, color, { size = 9, life = 0.8, rise = 46 } = {}) {
  if (fx.texts.length > 60) fx.texts.shift();
  fx.texts.push({ x: x + rnd(-10, 10), y, str, color, size, life, max: life, rise });
}
function ring(x, y, r, color, life = 0.4, width = 4) { fx.rings.push({ x, y, r, color, life, max: life, width }); }
const jolt = n => { if (!fx.calm) fx.shake = Math.min(14, Math.max(fx.shake, n)); };
const freeze = s => { if (!state.attract) fx.stop = Math.max(fx.stop, s); };

const VOLT = ['#ffffff', '#d59aff', '#8a63e0'];
const GOLD = ['#fff6c8', '#ffd257', '#ff9a3c'], SKY = ['#ffffff', '#a9ecff', '#6fb7ff'], BAD = ['#ffd0c8', '#ff4f6b', '#a01f4a'];

onEvent((type, d) => {
  switch (type) {
    case 'cast': spark(d.x, d.y, 4, d.staff === 'ember' ? GOLD : d.staff === 'rime' ? SKY : VOLT, { angle: d.a, spread: 1.1, speed: 170, life: 0.22 }); break;
    case 'hit': {
      if (d.source === 'burn') { spark(d.x, d.y, 3, ['#ffd257', '#ff7a3c'], { speed: 40, up: 60 }); text(d.x, d.y - 26, d.dmg, '#ff9a3c', { size: 7 }); break; }
      spark(d.x, d.y, d.crit ? 14 : 6, d.source === 'nova' ? SKY : GOLD, { speed: d.crit ? 260 : 170, life: 0.3 });
      text(d.x, d.y - 26, d.dmg, d.crit ? '#ffd257' : '#ffffff', { size: d.crit ? 14 : 9 });
      if (d.crit) { jolt(3); freeze(0.035); }
      break;
    }
    case 'kill': {
      const m = d.m, big = m.boss;
      fx.corpses.push({ m, life: big ? 1.6 : 0.45, max: big ? 1.6 : 0.45 });
      spark(m.x, m.y + m.size * 0.15, big ? 90 : 16, ['#ffffff', '#cbb8ff', '#8a63e0', '#4a2f8a'], { speed: big ? 420 : 190, life: big ? 1.1 : 0.55, size: big ? 5 : 3 });
      ring(m.x, m.y + m.size * 0.3, m.size * (big ? 1.6 : 0.55), '#cbb8ff', big ? 0.8 : 0.28);
      if (big) { jolt(14); freeze(0.28); fx.flash = 0.5; } else if (m.elite) { jolt(6); freeze(0.07); } else { jolt(1.8); freeze(0.018); }
      break;
    }
    case 'hurt':
      spark(d.x, d.y - 40, 16, BAD, { speed: 230 }); text(d.x, d.y - 96, `-${d.dmg}`, '#ff6b7e', { size: 13, life: 1 });
      jolt(8); freeze(0.06); break;
    case 'heal': text(d.x, d.y - 100, `+${d.n}`, '#8dffb0', { size: 11, life: 1 }); spark(d.x, d.y - 30, 12, ['#d9ffe3', '#8dffb0'], { speed: 70, up: 70, life: 0.8 }); break;
    case 'blink': spark(d.x, d.y - 40, 22, SKY, { speed: 150, life: 0.4 }); ring(d.x, d.y, 46, '#a9ecff', 0.25); break;
    case 'phase': ring(d.x, d.y, d.r, '#a9ecff', 0.35, 6); jolt(3); break;
    case 'nova':
      ring(d.x, d.y + 30, d.r, '#ffffff', 0.45, 8); ring(d.x, d.y + 30, d.r * 0.8, '#6fb7ff', 0.6, 5);
      spark(d.x, d.y, 60, SKY, { speed: 620, life: 0.45, size: 3 }); jolt(9); freeze(0.05); fx.flash = 0.18; break;
    case 'chain': fx.bolts.push({ ...d, life: 0.16 }); spark(d.tx, d.ty, 6, SKY, { speed: 150, life: 0.25 }); break;
    case 'level': ring(d.x, d.y, 120, '#ffd257', 0.6, 6); spark(d.x, d.y - 30, 36, GOLD, { speed: 210, up: 120, life: 0.9, grav: 200 }); break;
    case 'boon': case 'forge': spark(state.player.x, state.player.y - 40, 26, GOLD, { speed: 140, up: 110, life: 0.8 }); break;
    case 'pickup':
      if (d.kind === 'essence') { spark(d.x, d.y, 14, ['#ffffff', '#cbb8ff', '#8a63e0'], { speed: 120, up: 40 }); text(d.x, d.y - 40, 'Essence', '#cbb8ff', { size: 9 }); }
      else if (d.kind === 'gold') spark(d.x, d.y, 2, GOLD, { speed: 60, life: 0.25 });
      break;
    case 'spawn': spark(d.x, d.y, 16, ['#ff9ec4', '#c43a7a', '#5a1f5c'], { speed: 120, up: 90, life: 0.6 }); break;
    case 'lunge': case 'charge': spark(d.x, d.y + 30, 8, ['#57617e', '#335a62'], { speed: 90, life: 0.4, size: 3 }); break;
    case 'crash': spark(d.x, d.y, 24, ['#707b98', '#57617e', '#ffffff'], { speed: 260, life: 0.6, size: 3, grav: 300, up: 80 }); jolt(d.quiet ? 11 : 7); if (!d.quiet) text(d.x, d.y - 100, 'Stunned', '#ffd257', { size: 10, life: 1.1 }); break;
    case 'zap': for (let i = 1; i < d.path.length; i++) { const [u, v] = [d.path[i - 1], d.path[i]]; fx.bolts.push({ x: u.x, y: u.y, tx: v.x, ty: v.y, life: 0.15, color: '#a45cff' }); spark(v.x, v.y, 4, VOLT, { speed: 160, life: 0.25 }); } break;
    case 'blast': ring(d.x, d.y, d.r, d.color, 0.32, 6); spark(d.x, d.y - 14, d.big ? 30 : 16, ['#ffffff', d.color, '#c9502f'], { speed: 300, life: 0.45, size: 3, up: 40 }); jolt(d.big ? 6 : 3); break;
    case 'vanish': spark(d.x, d.y, 14, ['#bdf3ff', '#7a6cbd', '#33295f'], { speed: 90, life: 0.6, up: 30, size: 3 }); break;
    case 'revive': ring(d.x, d.y, 260, '#8dffb0', 0.7, 8); spark(d.x, d.y - 40, 60, ['#ffffff', '#8dffb0', '#5fd08a'], { speed: 320, life: 1, up: 90 }); text(d.x, d.y - 110, 'Second Wind', '#8dffb0', { size: 14, life: 1.6 }); jolt(10); freeze(0.25); break;
    case 'travel': fx.parts = []; fx.rings = []; fx.corpses = []; break;
    case 'erupt': spark(d.x, d.y, 26, d.friendly ? GOLD : d.ice ? SKY : BAD, { speed: 210, up: 190, life: 0.6, size: 3, grav: 420 }); ring(d.x, d.y, d.r, d.friendly ? '#ffd257' : '#ff4f6b', 0.3, 6); jolt(d.ice ? 1.5 : 4); break;
    case 'roar': ring(d.x, d.y + 40, d.rage ? 420 : 240, '#ff9ec4', 0.7, 8); jolt(d.rage ? 12 : 6); if (d.rage) { freeze(0.1); fx.flash = 0.25; } break;
    case 'boss': ring(d.x, d.y, 460, '#ff4f6b', 0.9, 8); jolt(13); break;
    case 'spit': if (!d.soft) spark(d.x, d.y, 5, BAD, { speed: 90, life: 0.25 }); break;
  }
});

export function updateFx(dt) {
  for (const p of fx.parts) { p.life -= dt; p.vy += p.grav * dt; const k = Math.exp(-dt * 2.4); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; }
  for (const t of fx.texts) { t.life -= dt; t.y -= t.rise * dt * (t.life / t.max); }
  for (const list of [fx.rings, fx.bolts, fx.corpses]) for (const o of list) o.life -= dt;
  for (const k of ['parts', 'texts', 'rings', 'bolts', 'corpses']) fx[k] = fx[k].filter(o => o.life > 0);
  fx.shake = Math.max(0, fx.shake - dt * 26 - fx.shake * dt * 5);
  fx.flash = Math.max(0, fx.flash - dt * 1.6);
}
