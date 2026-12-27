// projectiles.js: the wizard's bolt. It flies from the staff toward the aim point.
import { state } from './state.js';
import { castStaff } from './staffs.js';
import { staffOrb, wizardCenter } from './player.js';

export function nearestMonster(x, y, max = 620) {
  let best = null, bd = max;
  for (const m of state.monsters) {
    if (m.airborne) continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}

export function updateCasting(input) {
  const p = state.player;
  let tx = input.aimX, ty = input.aimY;
  if (input.autoAim) {
    const m = nearestMonster(p.x, p.y - 40);
    if (m) { tx = m.x; ty = m.y; } else if (input.fire) { tx = p.x + p.dir * 200; ty = p.y - 52; }
  }
  if (tx === undefined) return;
  const moving = Math.abs(p.vx) > 20;
  if (input.fire || !input.autoAim) p.dir = tx >= p.x ? 1 : -1; else if (moving) p.dir = p.vx > 0 ? 1 : -1;
  // Aim from the orb; when the target is closer than the staff, aim from the body instead.
  const orb = staffOrb(p), body = wizardCenter(p);
  const from = Math.hypot(tx - orb.x, ty - orb.y) > 70 ? orb : body;
  p.aim = Math.atan2(ty - from.y, tx - from.x);
  if (input.fire && p.castTimer <= 0 && p.blinking <= 0) {
    castStaff(p, orb, p.aim);
    if (p.boons.starfall && p.casts % 7 === 0) {
      const reach = Math.min(420, Math.hypot(tx - p.x, ty - p.y));
      state.zones.push({ x: p.x + Math.cos(p.aim) * reach, y: p.y + Math.sin(p.aim) * reach, r: 105, age: 0, delay: 0.5, dmg: p.attack * 4, friendly: true });
    }
  }
}

export function enemyShot(x, y, angle, speed, dmg, big = false) {
  state.projectiles.push({
    x, y, ox: x, oy: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    life: 4, dmg, fromMonster: true, big,
  });
}
