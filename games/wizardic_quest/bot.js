// bot.js: plays the game. It runs the title screen, and the balance check in tests/.
import { state } from './state.js';
import { idleInput } from './sim.js';
import { WARES, atForge, canBuy, buy } from './forge.js';
import { chooseBoon } from './boons.js';
import { startWave } from './waves.js';
import { twist } from './trials.js';
import { SHOP_CENTER_X, SHOP_CENTER_Y, WORLD_W, WORLD_H } from './constants.js';

/** `skill` from 0 to 1 scales how often it reads threats correctly. */
export function makeBot(skill = 0.7) {
  let blur = 0, wobble = 0, think = 0, plan = { mx: 0, my: 0 };
  return function bot() {
    const input = idleInput(), p = state.player;
    if (state.mode === 'boon') { chooseBoon(Math.floor(Math.random() * state.offer.length)); return input; }
    wobble += 0.02;
    if (--think <= 0) {
      think = Math.round(4 + (1 - skill) * 16);          // reaction time in steps
      blur = (Math.random() - 0.5) * (1 - skill) * 0.5;
      plan = steer(p, wobble, skill);
    }
    input.mx = plan.mx; input.my = plan.my;
    input.blink = plan.danger > 1.5 && Math.random() < 0.02 + skill * 0.12;
    const near = state.monsters.filter(m => Math.hypot(m.x - p.x, m.y - p.y) < p.novaRadius).length;
    input.nova = near >= 4 || (near > 0 && p.hp < p.maxHp * 0.35) || (near > 0 && state.wave.boss);
    let best = null, bd = 640;
    for (const m of state.monsters) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; best = m; } }
    if (best) {
      const dx = best.x - p.x, dy = best.y - (p.y - 50);
      const c = Math.cos(blur), s = Math.sin(blur);
      input.aimX = p.x + dx * c - dy * s; input.aimY = p.y - 50 + dx * s + dy * c;
      input.fire = true;
    }
    if (state.wave.phase === 'rest' && !state.wave.victory && state.wave.index > 0) {
      if (twist(state, 'noForge', false) && state.wave.timer < 15) startWave();
      if (atForge()) {
        for (const i of [2, 1, 3, 0]) if (canBuy(WARES[i]) && (i || p.hp < p.maxHp * 0.6)) { buy(i); break; }
        if (!WARES.some((w, i) => canBuy(w) && (i || p.hp < p.maxHp * 0.6)) && state.wave.timer < 12) startWave();
      }
    }
    return input;
  };
}

function steer(p, wobble, skill) {
  let x = 0, y = 0, danger = 0;
  const push = (fx, fy, w) => { const d = Math.hypot(fx, fy) || 1; x += fx / d * w; y += fy / d * w; };
  if (state.wave.phase === 'rest' && !state.wave.victory && state.wave.index > 0) {
    const dx = SHOP_CENTER_X - p.x, dy = SHOP_CENTER_Y + 90 - p.y;
    return Math.hypot(dx, dy) < 40 ? { mx: 0, my: 0, danger } : { ...unit(dx, dy), danger };
  }
  // Close in when nothing is within reach: some monsters never come to you.
  const reach = { ember: 520, rime: 250, storm: 320 }[p.staff];
  const prey = state.monsters.filter(m => !m.airborne).map(m => ({ x: m.x, y: m.y + m.size * 0.42, d: Math.hypot(m.x - p.x, m.y - p.y) })).sort((a, c) => a.d - c.d)[0];
  if (prey && prey.d > reach) push(prey.x - p.x, prey.y - p.y, 3);
  for (const m of state.monsters) {
    const dx = p.x - m.x, dy = p.y - (m.y + m.size * 0.42), d = Math.hypot(dx, dy) || 1;
    const comfort = Math.min(reach * 0.85, m.boss ? 330 : m.kind === 'idol' ? 200 : 240);
    if (d < comfort) push(dx, dy, (comfort - d) / comfort * 2.4);
    if (m.act === 'charge' || m.act === 'aim') {
      const off = Math.sin(m.aim) * -dx + Math.cos(m.aim) * dy;   // signed distance from the charge line
      if (Math.abs(off) < 110) { push(-Math.sin(m.aim) * Math.sign(off || 1), Math.cos(m.aim) * Math.sign(off || 1), 2.5 * skill); if (m.act === 'charge') danger += 1; }
    }
    if ((m.act === 'lunge' || m.act === 'hop') && d < 80) danger += 1;
    if (m.act === 'fuse') { push(dx, dy, 4 * skill); danger += 1; }
  }
  for (const s of state.projectiles) {
    if (!s.fromMonster) continue;
    const dx = p.x - s.x, dy = p.y - 40 - s.y, d = Math.hypot(dx, dy) || 1, v = Math.hypot(s.vx, s.vy);
    if (d > 210 || (dx * s.vx + dy * s.vy) < 0) continue;
    const off = (dx * -s.vy + dy * s.vx) / v;
    if (Math.abs(off) < 60) { push(-s.vy * Math.sign(off || 1), s.vx * Math.sign(off || 1), (210 - d) / 60 * skill); if (d < 90) danger += 0.8; }
  }
  if (state.map.land === 2) for (const o of state.map.pools) {
    const dx = p.x - o.x, dy = (p.y - o.y) / 0.62, d = Math.hypot(dx, dy);
    if (d < o.rx + 50) push(dx || 1, dy, d < o.rx ? 6 : 2.4);
  }
  for (const z of state.zones) {
    if (z.friendly) continue;
    const dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(dx, dy);
    if (d < z.r + 40) { push(dx || 1, dy, 3 * skill); if (d < z.r && z.delay - z.age < 0.35) danger += 1; }
  }
  const drop = state.drops.find(d => d.type === 'essence' && Math.hypot(d.x - p.x, d.y - p.y) < 420);
  if (drop) push(drop.x - p.x, drop.y - p.y, 0.9);
  push(WORLD_W / 2 - p.x, WORLD_H / 2 - p.y, Math.hypot(WORLD_W / 2 - p.x, WORLD_H / 2 - p.y) / 420);
  push(Math.cos(wobble), Math.sin(wobble), 0.5);
  return { ...unit(x, y), danger };
}
function unit(x, y) { const d = Math.hypot(x, y); return d < 0.15 ? { mx: 0, my: 0 } : { mx: x / d, my: y / d }; }
