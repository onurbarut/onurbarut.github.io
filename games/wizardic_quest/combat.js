// combat.js: who hits whom, what it costs, and what falls out.
import { state } from './state.js';
import { emit } from './events.js';
import { gainXP, gainGold } from './progress.js';
import { trackQuest } from './quests.js';
import { wizardCenter } from './player.js';
import { nearestMonster } from './projectiles.js';
import { splitSlime } from './monsters.js';
import { twist } from './trials.js';
import { WIZARD_HEIGHT, WIZARD_REACH, ESSENCE_SIZE, WORLD_W, WORLD_H } from './constants.js';

/** A spell hits when its centre is inside the square the renderer draws, edges included. */
export function hitsMonster(shot, m) {
  const half = m.size / 2;
  return Math.abs(shot.x - m.x) <= half && Math.abs(shot.y - m.y) <= half;
}

/** The wizard's reach plus half the drop, measured between visual centres. */
export const PICKUP_DISTANCE = WIZARD_HEIGHT * WIZARD_REACH + ESSENCE_SIZE / 2;
export function canCollect(drop, player) {
  const c = wizardCenter(player);
  return Math.hypot(drop.x - c.x, drop.y - c.y) <= PICKUP_DISTANCE + 1e-9;
}

/** Enemy shots use a slimmer box than the sprite, so a near miss reads as a miss. */
export function hitsWizard(shot, player) {
  const c = wizardCenter(player);
  return Math.abs(shot.x - c.x) < 19 && Math.abs(shot.y - c.y - 4) < 30;
}

export function strike(m, dmg, { source = 'bolt', kx = 0, ky = 0, crit = false } = {}) {
  if (m.hp <= 0 || m.airborne) return;
  const p = state.player;
  if (p.boons.bloodmoon && p.hp < p.maxHp / 2) dmg *= 1.6;
  if (m.shielded) dmg *= 0.25;
  const dealt = Math.max(1, Math.round(dmg));
  m.hp -= dealt; m.flash = 0.09;
  const push = m.boss ? 0 : m.elite ? 0.45 : 1;
  m.kx += kx * push; m.ky += ky * push;
  state.stats.damage += dealt;
  if (source === 'bolt') state.stats.bestHit = Math.max(state.stats.bestHit, dealt);
  emit('hit', { x: m.x, y: m.y, dmg: dealt, crit, source, boss: m.boss });
  if (m.hp > 0) return;
  m.hp = 0;
  state.stats.kills++; if (!m.minion) state.wave.slain++;
  if (m.boss) state.bosses++;
  state.stats.score += m.score;
  if (p.siphon) heal(p.siphon);
  trackQuest('kill', 1, m);
  emit('kill', { x: m.x, y: m.y, m });
  dropLoot(m);
  if (m.kind === 'slime') splitSlime(m);
  if (p.boons.wildfire && m.burn > 0) {
    emit('blast', { x: m.x, y: m.y + m.size * 0.3, r: 115, color: '#ff9a3c' });
    blast(m.x, m.y + m.size * 0.42, 115, p.attack * 1.3, { source: 'fusion', each: o => { o.burn = 3; o.burnDmg = Math.max(o.burnDmg, m.burnDmg); } });
  }
}

/** Hurt everything standing within r of a point on the ground. */
export function blast(x, y, r, dmg, { push = 0, source = 'blast', each } = {}) {
  for (const m of state.monsters) {
    if (m.hp <= 0 || m.airborne) continue;
    const dx = m.x - x, dy = m.y + m.size * 0.42 - y, d = Math.hypot(dx, dy) || 1;
    if (d > r + m.size * 0.3) continue;
    each?.(m);
    strike(m, dmg, { source, kx: dx / d * push, ky: dy / d * push });
  }
}

function dropLoot(m) {
  const { rng } = state, foot = m.y + m.size * 0.42;
  const spill = (type, value, n) => {
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2), v = rng.range(60, 190);
      state.drops.push({ type, value, x: m.x, y: foot - 10, ox: m.x, oy: foot - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, age: 0 });
    }
  };
  const motes = Math.min(8, m.xp);
  spill('xp', m.xp / motes, motes);
  spill('gold', 1, m.gold);
  if (rng.chance(m.essence)) {
    spill('essence', 1, m.boss ? 5 : 1);
  }
}

export function heal(n) {
  const p = state.player, before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + n);
  if (p.hp - before >= 5) emit('heal', { x: p.x, y: p.y, n: Math.round(p.hp - before) });
}

export function hurtPlayer(dmg, from, cause) {
  const p = state.player;
  if (p.invuln > 0 || state.levelUp > 0 || state.mode !== 'play') return false;
  const taken = Math.max(1, Math.round((dmg - p.armor) * twist(state, 'hurt')));
  p.hp -= taken; p.invuln = 0.7; p.hurt = 0.35;
  state.stats.taken += taken; state.wave.hurt = true;
  if (from) {
    const d = Math.hypot(p.x - from.x, p.y - from.y) || 1;
    p.vx += (p.x - from.x) / d * 260; p.vy += (p.y - from.y) / d * 260;
  }
  emit('hurt', { x: p.x, y: p.y, dmg: taken, cause });
  if (p.hp <= 0 && p.secondWind > 0) {
    p.secondWind--; p.hp = Math.round(p.maxHp * 0.4); p.invuln = 2.2;
    state.projectiles = state.projectiles.filter(s => !s.fromMonster);
    emit('revive', { x: p.x, y: p.y });
  }
  if (p.hp <= 0) { p.hp = 0; state.mode = 'over'; emit('over', {}); }
  return true;
}

export function boltHit(shot, m) {
  const p = state.player, { rng } = state;
  const crit = rng.chance(p.crit);
  const v = Math.hypot(shot.vx, shot.vy);
  if (p.burn) { m.burn = 3; m.burnDmg = p.attack * 0.18 * p.burn; }
  const chill = p.frost + (p.staff === 'rime' ? 1 : 0), brittle = m.slow > 0 || m.frozen > 0;
  if (chill) { m.slow = 2; m.slowBy = 0.2 + 0.15 * chill; }
  strike(m, shot.dmg * (crit ? 2 : 1), { crit, kx: shot.vx / v * 130, ky: shot.vy / v * 130 });
  if (crit && brittle && p.boons.shatter) {
    emit('blast', { x: m.x, y: m.y, r: 100, color: '#8fd9ff' });
    blast(m.x, m.y + m.size * 0.42, 100, shot.dmg * 1.5, { source: 'fusion' });
  }
  if (p.chain && rng.chance(0.15 + 0.15 * p.chain)) {
    const next = state.monsters.find(o => o !== m && o.hp > 0 && !o.airborne && Math.hypot(o.x - m.x, o.y - m.y) < 240);
    if (next) {
      emit('chain', { x: m.x, y: m.y, tx: next.x, ty: next.y });
      strike(next, shot.dmg * 0.6, { source: 'chain' });
    }
  }
}

export function updateProjectiles(dt) {
  const p = state.player;
  for (const s of state.projectiles) {
    s.ox = s.x; s.oy = s.y;
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.x < 20 || s.y < 20 || s.x > WORLD_W - 20 || s.y > WORLD_H - 20) s.life = 0;
    if (s.life <= 0) continue;
    if (s.fromMonster) {
      if (hitsWizard(s, p) && hurtPlayer(s.dmg, s)) s.life = 0;
      continue;
    }
    for (const m of state.monsters) {
      if (m.hp <= 0 || m.airborne || s.hit.has(m) || !hitsMonster(s, m)) continue;
      s.hit.add(m);
      if (s.kind === 'wisp') strike(m, s.dmg, { source: 'wisp' }); else boltHit(s, m);
      if (s.pierce-- <= 0) { s.life = 0; break; }   // a spent bolt stops here
    }
  }
  state.projectiles = state.projectiles.filter(s => s.life > 0);
}

/** Orbiting wisps: each monster can be touched by them about three times a second. */
export function updateWisps(dt) {
  const p = state.player;
  if (!p.wisps) return;
  p.wispAngle += dt * 2.9;
  if (p.boons.sentinels && (p.wispShot = (p.wispShot || 0) - dt) <= 0) {
    p.wispShot = 1;
    for (const w of wispPositions(p)) {
      const m = nearestMonster(w.x, w.y, 420);
      if (!m) continue;
      const d = Math.hypot(m.x - w.x, m.y - w.y) || 1;
      state.projectiles.push({ x: w.x, y: w.y, ox: w.x, oy: w.y, vx: (m.x - w.x) / d * 520, vy: (m.y - w.y) / d * 520, life: 1, dmg: p.attack * 0.8, pierce: 0, hit: new Set(), kind: 'wisp' });
    }
  }
  for (const w of wispPositions(p)) {
    for (const m of state.monsters) {
      if (m.hp <= 0 || m.wispTimer > 0 || Math.hypot(m.x - w.x, m.y - w.y) > m.size * 0.42) continue;
      m.wispTimer = 0.34;
      strike(m, p.attack * 0.7, { source: 'wisp' });
    }
  }
}
export function wispPositions(p) {
  const c = wizardCenter(p), n = p.wisps;
  return Array.from({ length: n }, (_, i) => {
    const a = p.wispAngle + i / n * Math.PI * 2;
    return { x: c.x + Math.cos(a) * 96, y: c.y + 8 + Math.sin(a) * 74 };
  });
}

/** Telegraphed ground circles. They hurt only at the moment they erupt. */
export function updateZones(dt) {
  const p = state.player;
  for (const z of state.zones) {
    z.age += dt;
    if (z.age < z.delay || z.done) continue;
    z.done = true;
    emit('erupt', z);
    if (z.friendly) { blast(z.x, z.y, z.r, z.dmg, { push: 160, source: 'fusion' }); continue; }
    if (Math.hypot(p.x - z.x, (p.y - z.y) * 1.35) < z.r + 6) hurtPlayer(z.dmg, z);
  }
  state.zones = state.zones.filter(z => !z.done);
}

export function updateDrops(dt) {
  const p = state.player, c = wizardCenter(p);
  const sweep = state.wave.phase === 'rest';     // loot comes to you once a wave is over
  for (const d of state.drops) {
    d.ox = d.x; d.oy = d.y; d.age += dt;
    const dx = c.x - d.x, dy = c.y - d.y, gap = Math.hypot(dx, dy) || 1;
    if (d.age > 0.35 && (sweep || (d.type !== 'essence' && gap < 170))) {
      const pull = Math.min(900, 260 + d.age * 260);
      d.vx = dx / gap * pull; d.vy = dy / gap * pull;
    } else { const k = Math.exp(-dt * 5); d.vx *= k; d.vy *= k; }
    d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.age < 0.3) continue;
    const got = d.type === 'essence' ? canCollect(d, p) : gap < 30;
    if (!got) continue;
    d.taken = true;
    if (d.type === 'xp') gainXP(d.value);
    else if (d.type === 'gold') gainGold(d.value);
    else { p.essence++; state.stats.essence++; trackQuest('essence', 1); }
    emit('pickup', { x: d.x, y: d.y, kind: d.type });
  }
  state.drops = state.drops.filter(d => !d.taken);
}
