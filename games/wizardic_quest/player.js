// player.js: movement and the two escape tools, Blink and Nova.
import { state } from './state.js';
import { resolve, inPool } from './map.js';
import { emit } from './events.js';
import { blast, hurtPlayer } from './combat.js';
import { castNova } from './staffs.js';
import { WIZARD_HEIGHT, WIZARD_FOOT_OFFSET } from './constants.js';

export const PLAYER_RADIUS = 16;
const BLINK_TIME = 0.16, BLINK_DISTANCE = 185;

/** The sprite's visual centre: pickups and enemy shots measure from here. */
export const wizardCenter = p => ({ x: p.x, y: p.y - WIZARD_HEIGHT / 2 + WIZARD_FOOT_OFFSET });
export const staffOrb = p => ({ x: p.x + 25 * p.dir, y: p.y - 52 });

export function updatePlayer(input, dt) {
  const p = state.player;
  for (const t of ['castTimer', 'blinkTimer', 'novaTimer', 'invuln', 'hurt', 'cast']) p[t] = Math.max(0, p[t] - dt);
  let { mx, my } = input;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }

  if (input.blink && p.blinkTimer <= 0) {
    const a = len > 0.1 ? Math.atan2(my, mx) : Math.atan2(input.aimY - p.y, input.aimX - p.x);
    p.blinking = BLINK_TIME; p.blinkX = Math.cos(a); p.blinkY = Math.sin(a);
    p.blinkTimer = p.blinkDelay; p.invuln = Math.max(p.invuln, BLINK_TIME + 0.14);
    emit('blink', { x: p.x, y: p.y });
    if (p.phase) { emit('phase', { x: p.x, y: p.y, r: 120 }); blast(p.x, p.y, 120, p.attack * 1.6 * p.phase, { push: 180, source: 'phase' }); }
    if (p.boons.timeslip) p.novaTimer = Math.max(0, p.novaTimer - 2);
  }
  if (p.blinking > 0) {
    // Substep so the dash slides along rocks instead of landing inside them.
    for (let i = 0; i < 4; i++) {
      const s = (BLINK_DISTANCE / BLINK_TIME) * Math.min(dt, p.blinking) / 4;
      p.x += p.blinkX * s; p.y += p.blinkY * s;
      resolve(state.map, p, PLAYER_RADIUS);
    }
    p.blinking = Math.max(0, p.blinking - dt);
  } else {
    const pool = inPool(state.map, p.x, p.y), land = state.map.land;
    if (pool && land === 2) hurtPlayer(8, null, 'lava');
    const ease = 1 - Math.exp(-dt * (pool && land === 1 ? 2.2 : 18));      // ice: slow to start, slow to stop
    p.vx += (mx * p.moveSpeed - p.vx) * ease;
    p.vy += (my * p.moveSpeed - p.vy) * ease;
    p.x += p.vx * dt; p.y += p.vy * dt;
    resolve(state.map, p, PLAYER_RADIUS);
  }

  if (input.nova && p.novaTimer <= 0) {
    p.novaTimer = p.novaDelay;
    castNova(p);
    if (p.boons.timeslip) p.blinkTimer = 0;
    state.projectiles = state.projectiles.filter(s => !s.fromMonster || Math.hypot(s.x - p.x, s.y + 40 - p.y) > p.novaRadius);
  }
}
