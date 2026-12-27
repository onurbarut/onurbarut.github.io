// monsters.js: the bestiary and its behaviour. Every attack is announced before it lands.
import { state } from './state.js';
import { emit } from './events.js';
import { resolve } from './map.js';
import { enemyShot } from './projectiles.js';
import { hurtPlayer, strike, blast } from './combat.js';
import { wizardCenter } from './player.js';
import { monsterSize, WORLD_W, WORLD_H } from './constants.js';
import { clamp, TAU } from './utils.js';
import { inPool } from './map.js';
import { twist } from './trials.js';

export const BESTIARY = {
  goblin: {
    name: 'Goblin', level: 1, type: 'melee', hp: 24, atk: 10, speed: 112, xp: 1, gold: 1, essence: 0.05, score: 20, radius: 24,
    lore: 'Raises its blade, then lunges. Step aside during the windup and it hits nothing.',
  },
  hexer: {
    name: 'Goblin Hexer', level: 1, type: 'ranged', hp: 20, atk: 9, speed: 88, xp: 2, gold: 1, essence: 0.14, score: 35, radius: 24,
    lore: 'Keeps its distance and throws slow curses at where you stand.',
  },
  howler: {
    name: 'Howler', level: 2, type: 'charger', hp: 52, atk: 15, speed: 122, xp: 3, gold: 2, essence: 0.22, score: 60, radius: 28,
    lore: 'Marks a line and charges down it. Put a rock in its path and it stuns itself.',
  },
  manticore: {
    name: 'Manticore', level: 3, type: 'volley', hp: 130, atk: 12, speed: 84, xp: 6, gold: 4, essence: 0.6, score: 150, radius: 30,
    lore: 'Fires a fan of venom, then a quick burst. The gaps are wider the farther away you are.',
  },
  slime: {
    name: 'Mire Slime', level: 1, type: 'hopper', hp: 40, atk: 11, speed: 0, xp: 2, gold: 1, essence: 0.08, score: 30, radius: 26,
    lore: 'Hops toward you and splits in two when it dies. Save a Nova for the pieces.',
  },
  slimelet: {
    name: 'Slimelet', level: 1, scale: 0.6, type: 'hopper', hp: 13, atk: 7, speed: 0, xp: 1, gold: 0, essence: 0.02, score: 10, radius: 16, hidden: true, lore: '',
  },
  wraith: {
    name: 'Barrow Wraith', level: 2, type: 'stalker', hp: 46, atk: 14, speed: 96, xp: 3, gold: 2, essence: 0.18, score: 70, radius: 22, ghost: true,
    lore: 'Drifts through stone, vanishes, and reappears behind you. Move when it fades.',
  },
  idol: {
    name: 'Rime Idol', level: 1, type: 'turret', hp: 80, atk: 11, speed: 0, xp: 4, gold: 3, essence: 0.35, score: 90, radius: 28,
    lore: 'Never moves. Sends out rings of ice with one gap. Break it early or learn the gap.',
  },
  cinder: {
    name: 'Cinder', level: 1, type: 'bomber', hp: 26, atk: 20, speed: 168, xp: 2, gold: 2, essence: 0.1, score: 45, radius: 22,
    lore: 'Runs at you with a lit fuse. The blast hurts its friends as well, so let them gather.',
  },
  king: {
    name: 'Grubnak, the Goblin King', title: 'Grubnak', level: 1, type: 'boss', boss: true, scale: 2, hp: 1000, atk: 13, speed: 88, xp: 16, gold: 18, essence: 1, score: 900, radius: 48,
    turns: ['leap', 'fan', 'call', 'leap'], rageTurns: ['leap', 'leap', 'fan', 'call'], brood: ['goblin', 'goblin', 'goblin'],
    lore: 'Leaps onto where you stand and lands in a ring of sparks. Run, then turn and cast.',
  },
  alpha: {
    name: 'Hoarfang, the Pale Howler', title: 'Hoarfang', level: 2, type: 'boss', boss: true, scale: 2, hp: 2000, atk: 16, speed: 118, xp: 22, gold: 24, essence: 1, score: 1500, radius: 50,
    turns: ['charge2', 'ring', 'charge2', 'call'], rageTurns: ['charge2', 'ring', 'ring', 'charge2', 'call'], brood: ['howler', 'howler'], trail: true,
    lore: 'Its charge leaves ice that erupts a moment later. Never dodge back across its path.',
  },
  boss: {
    name: 'Vexmaw, the Elder Manticore', title: 'Vexmaw', level: 3, type: 'boss', boss: true, scale: 2, hp: 4100, atk: 18, speed: 92, xp: 30, gold: 30, essence: 1, score: 3000, radius: 54,
    turns: ['fan', 'charge2', 'rain', 'fan', 'call'], rageTurns: ['charge2', 'spiral', 'rain', 'call', 'fan'], brood: ['cinder', 'goblin', 'goblin', 'cinder'],
    lore: 'Below half health it enrages: faster, angrier, and no longer alone.',
  },
};

export function createMonster(kind, x, y, { elite = false, power = 1 } = {}) {
  const d = BESTIARY[kind];
  const hp = Math.max(1, Math.round(d.hp * power * (elite ? 2.6 : 1) * (d.boss ? 1 : twist(state, 'hp'))));
  return {
    kind, name: d.name, title: d.title, ghost: !!d.ghost, level: d.level, type: d.type, boss: !!d.boss, elite,
    x, y, ox: x, oy: y, size: monsterSize(d.level) * (d.scale || 1), radius: d.radius,
    hp, maxHp: hp, atk: Math.round(d.atk * (1 + (power - 1) * 0.35) * (elite ? 1.25 : 1)), speed: d.speed * (elite ? 1.12 : 1) * twist(state, 'speed'),
    xp: d.xp * (elite ? 3 : 1), gold: d.gold * (elite ? 3 : 1) * twist(state, 'gold'), essence: elite ? 1 : d.essence, score: d.score * (elite ? 3 : 1),
    act: 'roam', timer: state.rng.range(0.2, 1), aim: 0, dir: 1, kx: 0, ky: 0, moving: 0, age: 0,
    flash: 0, burn: 0, burnDmg: 0, burnTick: 0, slow: 0, slowBy: 0, frozen: 0, fade: 0, lift: 0, airborne: false, wispTimer: 0, step: 0, combo: 0,
  };
}

const footY = m => m.y + m.size * 0.42;

function walk(m, a, speed, dt) {
  m.x += Math.cos(a) * speed * dt; m.y += Math.sin(a) * speed * dt; m.moving = 1;
}
function windup(m, act, time) {
  m.act = act; m.timer = time; m.windup = time;
  emit('windup', { m, act });
}
function rest(m, time) { m.act = 'roam'; m.timer = time; }

export function updateMonsters(dt) {
  const p = state.player, c = wizardCenter(p);
  for (const m of state.monsters) {
    if (m.hp <= 0) continue;
    m.ox = m.x; m.oy = m.y; m.moving = 0; m.age += dt;
    m.flash = Math.max(0, m.flash - dt); m.wispTimer = Math.max(0, m.wispTimer - dt); m.slow = Math.max(0, m.slow - dt);
    if (m.burn > 0) {
      m.burn -= dt; m.burnTick -= dt;
      if (m.burnTick <= 0) { m.burnTick = 0.5; strike(m, m.burnDmg / 2 * 1.0, { source: 'burn' }); if (m.hp <= 0) continue; }
    }
    if (m.frozen > 0) { m.frozen -= dt; continue; }
    if (m.lavaTimer > 0) m.lavaTimer -= dt;
    if (state.map.land === 2 && !m.boss && !m.ghost && m.kind !== 'cinder' && !(m.lavaTimer > 0) && inPool(state.map, m.x, footY(m))) {
      m.lavaTimer = 0.5; strike(m, 6 + m.maxHp * 0.07, { source: 'burn' }); if (m.hp <= 0) continue;
    }
    const pace = m.slow > 0 ? 1 - m.slowBy * (m.boss ? 0.4 : 1) : 1;
    const t = dt * pace;
    const dx = p.x - m.x, dy = p.y - footY(m), d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx);
    if (m.act === 'roam') m.dir = dx >= 0 ? 1 : -1;
    m.timer -= t;
    (BRAINS[m.type])(m, { p, c, d, a, t });

    m.x += m.kx * dt; m.y += m.ky * dt;
    const fade = Math.exp(-dt * 9); m.kx *= fade; m.ky *= fade;
    const foot = { x: m.x, y: footY(m) };
    const bumped = !m.ghost && !m.airborne && resolve(state.map, foot, m.radius * 0.8);
    m.x = foot.x; m.y = foot.y - m.size * 0.42;
    if (bumped && m.act === 'charge') {
      emit('crash', { x: m.x, y: foot.y, boss: m.boss });
      m.act = 'stunned'; m.timer = m.boss ? 0.9 : 1.5;
    }
  }
  separate();
  state.monsters = state.monsters.filter(m => m.hp > 0);
}

function separate() {
  const ms = state.monsters;
  for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
    const a = ms[i], b = ms[j], dx = b.x - a.x, dy = footY(b) - footY(a), min = a.radius + b.radius;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0 || a.airborne || b.airborne) continue;
    const d = Math.sqrt(d2), push = (min - d) * 0.25;
    const wa = a.boss ? 0 : 1, wb = b.boss ? 0 : 1;
    a.x -= dx / d * push * wa; a.y -= dy / d * push * wa;
    b.x += dx / d * push * wb; b.y += dy / d * push * wb;
  }
}

/** Contact damage while a monster is lunging or charging. */
function ram(m, d, reach) { if (d < reach) hurtPlayer(m.atk, { x: m.x, y: footY(m) }); }

/** Hold a preferred range, circling rather than standing still. */
function keepRange(m, { d, a, t }, near, far) {
  const side = m.dirBias ??= state.rng.chance(0.5) ? 1 : -1;
  if (d > far) walk(m, a, m.speed, t);
  else if (d < near) walk(m, a + Math.PI, m.speed * 0.9, t);
  else walk(m, a + side * Math.PI / 2, m.speed * 0.45, t);
}

const BRAINS = {
  melee(m, s) {
    if (m.act === 'roam') {
      if (s.d > 58) walk(m, s.a, m.speed, s.t);
      if (s.d < 92 && m.timer <= 0) { m.aim = s.a; windup(m, 'raise', 0.42); }
    } else if (m.act === 'raise') {
      if (m.timer > 0.12) m.aim = s.a;
      if (m.timer <= 0) { m.act = 'lunge'; m.timer = 0.2; emit('lunge', { x: m.x, y: footY(m) }); }
    } else {
      walk(m, m.aim, 400, s.t); ram(m, s.d, 40);
      if (m.timer <= 0) rest(m, 0.65);
    }
  },

  ranged(m, s) {
    if (m.act === 'roam') {
      keepRange(m, s, 230, 380);
      if (s.d < 460 && m.timer <= 0) windup(m, 'chant', 0.55);
    } else if (m.timer <= 0) {
      const a = Math.atan2(s.c.y - m.y, s.c.x - m.x);
      const n = m.elite ? 3 : 1;
      for (let i = 0; i < n; i++) enemyShot(m.x, m.y, a + (i - (n - 1) / 2) * 0.28, 235, m.atk);
      emit('spit', { x: m.x, y: m.y });
      rest(m, 1.9 + state.rng.next() * 0.8);
    }
  },

  charger(m, s) {
    if (m.act === 'roam') {
      if (s.d > 210) walk(m, s.a, m.speed, s.t); else keepRange(m, s, 150, 260);
      if (s.d < 330 && m.timer <= 0) { m.aim = s.a; windup(m, 'aim', 0.75); }
    } else if (m.act === 'aim') {
      if (m.timer > 0.25) m.aim = s.a;               // the line locks a quarter second before it moves
      m.dir = Math.cos(m.aim) >= 0 ? 1 : -1;
      if (m.timer <= 0) { m.act = 'charge'; m.timer = 0.72; emit('charge', { x: m.x, y: m.y }); }
    } else if (m.act === 'charge') {
      walk(m, m.aim, 610, s.t); ram(m, s.d, 46);
      if (m.timer <= 0) rest(m, 1.3);
    } else if (m.timer <= 0) rest(m, 0.8);
  },

  volley(m, s) {
    if (m.act === 'roam') {
      keepRange(m, s, 260, 400);
      if (s.d < 520 && m.timer <= 0) { m.combo++; windup(m, m.combo % 2 ? 'fan' : 'burst', 0.7); m.step = 0; }
    } else if (m.timer <= 0) {
      const a = Math.atan2(s.c.y - m.y, s.c.x - m.x);
      emit('spit', { x: m.x, y: m.y });
      if (m.act === 'fan') {
        for (let i = -2; i <= 2; i++) enemyShot(m.x, m.y, a + i * 0.24, 225, m.atk);
        rest(m, 1.8);
      } else {
        enemyShot(m.x, m.y, a, 330, m.atk);
        if (++m.step < 3) m.timer = 0.17; else rest(m, 1.8);
      }
    }
  },

  /** Slimes travel only in hops, so their timing is easy to read. */
  hopper(m, s) {
    if (m.act === 'roam') {
      if (m.timer <= 0) { m.aim = s.a + (state.rng.next() - 0.5) * 0.5; windup(m, 'raise', 0.28); }
    } else if (m.act === 'raise') {
      if (m.timer <= 0) { m.act = 'hop'; m.timer = 0.42; }
    } else {
      walk(m, m.aim, 300, s.t); m.lift = Math.sin(clamp(m.timer / 0.42, 0, 1) * Math.PI) * 26;
      ram(m, s.d, m.radius + 14);
      if (m.timer <= 0) { m.lift = 0; rest(m, 0.35 + state.rng.next() * 0.35); }
    }
  },

  stalker(m, s) {
    if (m.act === 'roam') {
      m.fade = Math.max(0, m.fade - s.t * 3);
      if (s.d > 120) walk(m, s.a, m.speed, s.t); else walk(m, s.a + Math.PI / 2, m.speed * 0.6, s.t);
      if (s.d < 400 && m.timer <= 0) { m.act = 'vanish'; m.timer = 0.7; emit('vanish', { x: m.x, y: m.y }); }
    } else if (m.act === 'vanish') {
      m.fade = Math.min(0.92, m.fade + s.t * 3);
      if (m.timer > 0) return;
      const back = Math.hypot(s.p.vx, s.p.vy) > 40 ? Math.atan2(s.p.vy, s.p.vx) + Math.PI : s.a;
      m.x = m.ox = clamp(s.p.x + Math.cos(back) * 105, 130, WORLD_W - 130);
      m.y = m.oy = clamp(s.p.y + Math.sin(back) * 80, 190, WORLD_H - 110) - m.size * 0.42;
      m.aim = Math.atan2(s.p.y - footY(m), s.p.x - m.x);
      emit('vanish', { x: m.x, y: m.y }); windup(m, 'raise', 0.55);
    } else if (m.act === 'raise') {
      m.fade = Math.max(0, m.fade - s.t * 4);
      if (m.timer > 0.2) m.aim = s.a;
      if (m.timer <= 0) { m.act = 'lunge'; m.timer = 0.24; emit('lunge', { x: m.x, y: footY(m) }); }
    } else {
      walk(m, m.aim, 460, s.t); ram(m, s.d, 42);
      if (m.timer <= 0) rest(m, 2.1);
    }
  },

  turret(m, s) {
    if (m.act === 'roam') { if (m.timer <= 0 && s.d < 640) windup(m, 'chant', 0.9); return; }
    if (m.timer > 0) return;
    ringShots(m, m.x, m.y, m.elite ? 20 : 14, 150, m.combo++ * 0.7);
    rest(m, 2.6);
  },

  bomber(m, s) {
    if (m.act === 'roam') {
      walk(m, s.a, m.speed, s.t);
      if (s.d < 78) windup(m, 'fuse', 0.62);
      return;
    }
    walk(m, s.a, m.speed * 0.35, s.t);
    if (m.timer > 0) return;
    const y = footY(m);
    emit('blast', { x: m.x, y, r: 105, color: '#ff9a3c', big: true });
    if (Math.hypot(s.p.x - m.x, s.p.y - y) < 105) hurtPlayer(m.atk, { x: m.x, y });
    m.minionBlast = true;
    blast(m.x, y, 105, 30 * (1 + state.wave.index * 0.2), { push: 260, source: 'fusion' });
    if (m.hp > 0) strike(m, 1e6, { source: 'fusion' });
  },

  boss(m, s) {
    const { rng } = state, rage = m.hp < m.maxHp / 2, spec = BESTIARY[m.kind];
    if (rage && !m.raged && !m.airborne) {
      m.raged = true; m.act = 'roar'; m.timer = 1.5; m.shielded = true;
      state.projectiles = state.projectiles.filter(x => !x.fromMonster);
      emit('roar', { x: m.x, y: m.y, rage: true, title: m.title });
      return;
    }
    const mouth = { x: m.x + m.dir * m.size * 0.28, y: m.y + 8 };
    const at = Math.atan2(s.c.y - mouth.y, s.c.x - mouth.x);
    switch (m.act) {
      case 'roar':
        if (m.timer <= 0) { m.shielded = false; m.combo = 0; rest(m, 0.3); }
        break;
      case 'roam': {
        if (s.d > 240) walk(m, s.a, m.speed * (rage ? 1.35 : 1), s.t);
        if (m.timer > 0) break;
        const cycle = rage ? spec.rageTurns : spec.turns;
        const next = cycle[m.combo++ % cycle.length]; m.step = 0;
        if (next === 'charge2') { m.aim = s.a; windup(m, 'aim', 0.8); } else windup(m, next, next === 'spiral' ? 0.9 : 0.65);
        break;
      }
      case 'fan': {
        if (m.timer > 0) break;
        const half = m.kind === 'king' ? 2 : 4;
        for (let i = -half; i <= half; i++) enemyShot(mouth.x, mouth.y, at + (i + (m.step % 2) * 0.5) * 0.2, 235, m.atk);
        emit('spit', { x: mouth.x, y: mouth.y });
        if (++m.step < 3) m.timer = 0.55; else rest(m, rage ? 0.7 : 1.2);
        break;
      }
      case 'aim':
        if (m.timer > 0.28) m.aim = s.a;
        m.dir = Math.cos(m.aim) >= 0 ? 1 : -1;
        if (m.timer <= 0) { m.act = 'charge'; m.timer = 0.75; emit('charge', { x: m.x, y: m.y, boss: true }); }
        break;
      case 'charge':
        walk(m, m.aim, 640, s.t); ram(m, s.d, 78);
        if (spec.trail && (m.drip = (m.drip || 0) - s.t) <= 0) { m.drip = 0.1; state.zones.push({ x: m.x, y: footY(m), r: 52, age: 0, delay: 0.85, dmg: m.atk * 0.8, ice: true }); }
        if (m.timer <= 0) { if (++m.step < (rage ? 3 : 2)) { m.act = 'aim'; m.timer = m.windup = 0.6; } else rest(m, 1.3); }
        break;
      case 'stunned':
        if (m.timer <= 0) rest(m, 0.4);
        break;
      case 'rain':
        if (m.timer > 0) break;
        for (let i = 0; i < 3; i++) {
          const near = i === 0, r = near ? 0 : rng.range(90, 260), b = rng.range(0, TAU);
          state.zones.push({
            x: clamp(s.p.x + s.p.vx * 0.35 * near + Math.cos(b) * r, 140, WORLD_W - 140),
            y: clamp(s.p.y + s.p.vy * 0.35 * near + Math.sin(b) * r, 170, WORLD_H - 110), r: 74, age: 0, delay: 0.95, dmg: m.atk,
          });
        }
        if (++m.step < (rage ? 7 : 5)) m.timer = 0.36; else rest(m, 1);
        break;
      case 'spiral':
        if (m.timer > 0) break;
        for (let i = 0; i < 4; i++) enemyShot(m.x, m.y, m.step * 0.21 + i * TAU / 4, 205, m.atk);
        if (m.step % 4 === 0) emit('spit', { x: m.x, y: m.y, soft: true });
        if (++m.step < 34) m.timer = 0.085; else rest(m, 1);
        break;
      case 'call':
        if (m.timer > 0) break;
        emit('roar', { x: m.x, y: m.y });
        for (const kind of spec.brood.slice(0, rage ? 4 : 3)) openPortal(kind, { near: m, minion: true });
        rest(m, 1.4);
        break;
      case 'ring':
        if (m.timer > 0) break;
        ringShots(m, m.x, m.y, 24, 195, at + Math.PI + (rng.next() - 0.5) * 1.6);
        if (++m.step < (rage ? 4 : 3)) m.timer = 0.6; else rest(m, 1);
        break;
      case 'leap':                                   // crouch, then go up and mark the landing
        if (m.timer > 0) break;
        m.act = 'soar'; m.timer = m.windup = rage ? 0.85 : 1; m.airborne = true;
        m.fromX = m.x; m.fromY = m.y;
        m.toX = clamp(s.p.x + s.p.vx * 0.25, 170, WORLD_W - 170); m.toY = clamp(s.p.y + s.p.vy * 0.25, 230, WORLD_H - 130) - m.size * 0.42;
        state.zones.push({ x: m.toX, y: m.toY + m.size * 0.42, r: 112, age: 0, delay: m.timer, dmg: m.atk * 1.3 });
        emit('charge', { x: m.x, y: m.y, boss: true });
        break;
      case 'soar': {
        const k = clamp(1 - m.timer / m.windup, 0, 1);
        m.x = m.fromX + (m.toX - m.fromX) * k; m.y = m.fromY + (m.toY - m.fromY) * k; m.lift = Math.sin(k * Math.PI) * 230;
        if (m.timer > 0) break;
        m.airborne = false; m.lift = 0;
        emit('crash', { x: m.x, y: footY(m), boss: true, quiet: true });
        ringShots(m, m.x, footY(m) - 30, rage ? 20 : 14, 190, rng.next() * TAU);
        rest(m, rage ? 0.8 : 1.3);
        break;
      }
    }
  },
};

/** A ring of shots with one gap wide enough to stand in. */
function ringShots(m, x, y, n, speed, gapAt) {
  const gap = n > 18 ? 3 : 2;
  for (let i = gap; i < n; i++) enemyShot(x, y, gapAt + (i - (gap - 1) / 2) / n * TAU, speed, m.atk);
  emit('spit', { x, y });
}

export function splitSlime(m) {
  for (const side of [-1, 1]) {
    const c = createMonster('slimelet', m.x + side * 26, m.y + 18, { power: m.maxHp / BESTIARY.slime.hp / (m.elite ? 2.6 : 1) });
    c.minion = true; c.kx = side * 200; c.timer = 0.5;
    state.monsters.push(c);
  }
}

/** Monsters arrive through a rune that glows for a moment, never on top of the player. */
export function openPortal(kind, { elite = false, near = null, minion = false } = {}) {
  const { rng, player: p } = state;
  let x, y, tries = 0;
  do {
    if (near) { const a = rng.range(0, TAU); x = near.x + Math.cos(a) * 190; y = near.y + 60 + Math.sin(a) * 150; }
    else { const a = rng.range(0, TAU), r = rng.range(340, 520); x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r * 0.8; }
    x = clamp(x, 170, WORLD_W - 170); y = clamp(y, 210, WORLD_H - 140);
  } while (++tries < 24 && (Math.hypot(x - p.x, y - p.y) < 230 || state.map.solids.some(s => Math.hypot(s.x - x, s.y - y) < s.r + 34)));
  state.portals.push({ x, y, kind, elite, minion, age: 0, boss: !!BESTIARY[kind].boss, delay: BESTIARY[kind].boss ? 2.2 : 0.9 });
}

export function updatePortals(dt, power) {
  for (const o of state.portals) {
    o.age += dt;
    if (o.age < o.delay) continue;
    o.done = true;
    const m = createMonster(o.kind, o.x, 0, { elite: o.elite, power });
    m.y = m.oy = o.y - m.size * 0.42;
    if (o.minion) { m.minion = true; m.xp = 0.5; m.gold = 0; m.essence = 0.05; }
    state.monsters.push(m);
    emit(m.boss ? 'boss' : 'spawn', { x: o.x, y: o.y, m });
    if (m.boss) { m.act = 'roar'; m.timer = 1.6; m.shielded = true; }
  }
  state.portals = state.portals.filter(o => !o.done);
}
