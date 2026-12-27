// map.js: three lands, scattered from a seed. Everything solid is a circle on the ground plane.
import { WORLD_W, WORLD_H, EDGE, SHOP_CENTER_X, SHOP_CENTER_Y } from './constants.js';

export const LANDS = [
  { name: 'The Clearing', text: 'Goblins hold the old forest road.', pool: null, props: [['tree', 20, 5], ['rock', 30, 3], ['pillar', 22, 2], ['stump', 20, 2]] },
  { name: 'Frostbarrow', text: 'Ice steals your footing among the graves.', pool: 'ice', props: [['tree', 20, 4], ['grave', 18, 5], ['rock', 30, 2], ['pillar', 22, 2]] },
  { name: 'The Cinder Reach', text: 'Lava burns whatever stands in it, monsters too.', pool: 'lava', props: [['tree', 18, 3], ['rock', 30, 5], ['pillar', 22, 2], ['stump', 20, 1]] },
];
export const NIGHTS_PER_LAND = 3;
export const landOf = wave => Math.floor((Math.max(1, wave) - 1) / NIGHTS_PER_LAND) % LANDS.length;

export function genMap(rng, land = 0) {
  const spec = LANDS[land], bag = spec.props.flatMap(([kind, r, weight]) => Array(weight).fill({ kind, r }));
  // Four braziers mark the plaza and light it. They go first so nothing grows through them.
  const props = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) =>
    ({ kind: 'brazier', x: WORLD_W / 2 + sx * 215, y: WORLD_H / 2 + sy * 165, r: 14, variant: 0 }));
  const pools = [];
  const open = (x, y, r) => Math.hypot(x - WORLD_W / 2, (y - WORLD_H / 2) * 1.2) > 210 + r && Math.hypot(x - SHOP_CENTER_X, y - SHOP_CENTER_Y) > 200 + r;
  for (let tries = 0; spec.pool && pools.length < 7 && tries < 400; tries++) {
    const rx = rng.range(75, 125), o = { x: rng.range(EDGE + 130, WORLD_W - EDGE - 130), y: rng.range(EDGE + 160, WORLD_H - EDGE - 90), rx, ry: rx * 0.62 };
    if (open(o.x, o.y, rx) && !pools.some(p => Math.hypot(p.x - o.x, p.y - o.y) < p.rx + rx + 70) && !props.some(p => ((p.x - o.x) / (rx + 34)) ** 2 + ((p.y - o.y) / (o.ry + 34)) ** 2 < 1)) pools.push(o);
  }
  for (let tries = 0; props.length < 30 && tries < 900; tries++) {
    const k = rng.pick(bag);
    const x = rng.range(EDGE + 70, WORLD_W - EDGE - 70), y = rng.range(EDGE + 110, WORLD_H - EDGE - 50);
    if (!open(x, y, 50)) continue;
    if (props.some(p => Math.hypot(p.x - x, p.y - y) < 150) || pools.some(p => Math.hypot(p.x - x, p.y - y) < p.rx + 45)) continue;
    props.push({ kind: k.kind, x, y, r: k.r, variant: rng.int(0, 3) });
  }
  const solids = props.map(({ x, y, r }) => ({ x, y, r }));
  for (const ox of [-46, 0, 46]) solids.push({ x: SHOP_CENTER_X + ox, y: SHOP_CENTER_Y - 30, r: 36 });
  return { land, props, solids, pools };
}

export const inPool = (map, x, y) => map.pools?.some(p => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 < 0.86);

/** Slide a ground circle out of solids and back inside the clearing. Returns true if it touched. */
export function resolve(map, e, r) {
  let touched = false;
  for (const s of map.solids) {
    const dx = e.x - s.x, dy = e.y - s.y, min = r + s.r, d2 = dx * dx + dy * dy;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2) || 1;
    e.x = s.x + (d2 ? dx / d : 1) * min;
    e.y = s.y + (d2 ? dy / d : 0) * min;
    touched = true;
  }
  const x = Math.max(EDGE, Math.min(WORLD_W - EDGE, e.x));
  const y = Math.max(EDGE + 40, Math.min(WORLD_H - EDGE + 20, e.y));
  if (x !== e.x || y !== e.y) touched = true;
  e.x = x; e.y = y;
  return touched;
}
