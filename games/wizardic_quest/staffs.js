// staffs.js: three ways to be a wizard. A staff decides the cast, the Nova and the wizard's colours.
import { state } from './state.js';
import { emit } from './events.js';
import { boltHit, blast, strike } from './combat.js';

const spread = (n, i, gap) => (i - (n - 1) / 2) * gap;

function bolt(p, orb, a, extra = {}) {
  state.projectiles.push({
    x: orb.x, y: orb.y, ox: orb.x, oy: orb.y, vx: Math.cos(a) * p.shotSpeed, vy: Math.sin(a) * p.shotSpeed,
    life: 1.05, dmg: p.attack, pierce: p.pierce, hit: new Set(), kind: 'ember', ...extra,
  });
}

export const STAFFS = {
  ember: {
    name: 'Ember staff', sprite: 'wizard', text: 'Long-range bolts. Aim well and stay away.', nova: 'Nova sets the clearing alight.',
    setup() {},
    cast(p, orb, angle) {
      for (let i = 0; i < p.multishot; i++) bolt(p, orb, angle + spread(p.multishot, i, 0.13), { dmg: p.attack * (p.multishot > 1 ? 0.8 : 1) });
    },
    burst(m, p) { m.burn = 3; m.burnDmg = Math.max(m.burnDmg, p.attack * 0.5); },
  },
  rime: {
    name: 'Rime staff', sprite: 'wizard_rime', text: 'A cone of ice shards that slows. Brutal up close.', nova: 'Nova freezes whatever it touches.',
    setup(p) { p.castDelay = 0.5; p.shotSpeed = 700; p.maxHp += 20; p.hp += 20; },
    cast(p, orb, angle) {
      const n = 3 + p.multishot * 2;
      for (let i = 0; i < n; i++) bolt(p, orb, angle + spread(n, i, 0.105), { dmg: p.attack * 0.52, life: 0.48, kind: 'rime' });
    },
    burst(m) { m.frozen = m.boss ? 0.6 : 2; },
  },
  storm: {
    name: 'Storm staff', sprite: 'wizard_storm', text: 'Lightning strikes at once and leaps between monsters.', nova: 'Nova calls lightning far beyond its ring.',
    setup(p) { p.castDelay = 0.39; },
    cast(p, orb, angle) {
      const open = state.monsters.filter(m => m.hp > 0 && !m.airborne);
      let best = null, bs = Infinity;
      for (const m of open) {
        const dx = m.x - orb.x, dy = m.y - orb.y, d = Math.hypot(dx, dy);
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle)));
        if (d - m.size / 2 > 380 || off > 0.5 + m.size / 2 / Math.max(60, d)) continue;
        if (d * (1 + off * 2) < bs) { bs = d * (1 + off * 2); best = m; }
      }
      const path = [orb];
      if (!best) path.push({ x: orb.x + Math.cos(angle) * 240, y: orb.y + Math.sin(angle) * 240 });
      const struck = new Set();
      let dmg = p.attack * 1.14;
      let jumps = 2 + p.multishot + p.pierce;
      for (let m = best; m && jumps > 0; jumps--) {
        const from = path.at(-1), d = Math.hypot(m.x - from.x, m.y - from.y) || 1;
        path.push({ x: m.x, y: m.y }); struck.add(m);
        boltHit({ vx: (m.x - from.x) / d, vy: (m.y - from.y) / d, dmg }, m);
        dmg *= 0.82;
        m = open.filter(o => o.hp > 0 && !struck.has(o) && Math.hypot(o.x - path.at(-1).x, o.y - path.at(-1).y) < 230)
          .sort((u, v) => Math.hypot(u.x - path.at(-1).x, u.y - path.at(-1).y) - Math.hypot(v.x - path.at(-1).x, v.y - path.at(-1).y))[0];
      }
      // Leaps with nowhere to go strike the first target again, so a lone boss is not a waste of lightning.
      if (best && best.hp > 0 && jumps > 0) boltHit({ vx: 0.01, vy: 0, dmg: p.attack * 0.3 * jumps }, best);
      emit('zap', { path: path.map(({ x, y }) => ({ x, y })) });
    },
    burst() {},
    afterNova(p) {
      const far = state.monsters.filter(m => m.hp > 0 && Math.hypot(m.x - p.x, m.y - p.y) < 520).slice(0, 8);
      for (const m of far) { emit('zap', { path: [{ x: m.x + 20, y: m.y - 420 }, { x: m.x, y: m.y }] }); strike(m, p.attack * 1.6, { source: 'nova' }); }
    },
  },
};

export function castStaff(p, orb, angle) {
  p.castTimer = p.castDelay; p.cast = 0.12; p.casts++;
  STAFFS[p.staff].cast(p, orb, angle);
  emit('cast', { x: orb.x, y: orb.y, a: angle, staff: p.staff });
}

export function castNova(p) {
  const s = STAFFS[p.staff];
  emit('nova', { x: p.x, y: p.y - 30, r: p.novaRadius, staff: p.staff });
  blast(p.x, p.y, p.novaRadius, p.attack * 3, { push: 420, source: 'nova', each: m => s.burst(m, p) });
  s.afterNova?.(p);
}
