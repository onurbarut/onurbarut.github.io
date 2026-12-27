// waves.js: the director. Nine nights across three lands, then endless ones for anyone who wants it.
import { state } from './state.js';
import { emit } from './events.js';
import { openPortal, updatePortals } from './monsters.js';
import { trackQuest } from './quests.js';
import { genMap, landOf, LANDS } from './map.js';
import { twist } from './trials.js';
import { WORLD_W, WORLD_H } from './constants.js';

// Each group is [seconds after the wave starts, kind, count, elites among them]. Three nights to a land.
export const WAVES = [
  { name: 'Goblins at the treeline', groups: [[0, 'goblin', 4], [7, 'goblin', 6], [14, 'goblin', 5], [15, 'slime', 2]] },
  { name: 'A whiff of hexes', groups: [[0, 'goblin', 6], [4, 'hexer', 3], [11, 'slime', 4], [17, 'howler', 2], [22, 'hexer', 4], [26, 'goblin', 7, 1]] },
  { name: 'Grubnak, the Goblin King', boss: 'king', groups: [[0, 'king', 1]] },
  { name: 'The restless dead', groups: [[0, 'wraith', 3], [7, 'howler', 4], [14, 'idol', 2], [16, 'hexer', 4], [23, 'wraith', 4], [29, 'howler', 4, 1]] },
  { name: 'Cold idols', groups: [[0, 'idol', 2], [3, 'goblin', 8], [11, 'wraith', 5], [18, 'manticore', 2], [25, 'idol', 3], [27, 'howler', 5, 1], [34, 'wraith', 4, 1]] },
  { name: 'Hoarfang, the Pale Howler', boss: 'alpha', groups: [[0, 'alpha', 1]] },
  { name: 'Lit fuses', groups: [[0, 'cinder', 5], [6, 'goblin', 8], [9, 'cinder', 5], [16, 'manticore', 3], [22, 'slime', 6, 1], [27, 'cinder', 7], [32, 'howler', 5, 1]] },
  { name: 'The long dark', groups: [[0, 'howler', 5, 1], [6, 'cinder', 6], [12, 'wraith', 5, 1], [18, 'manticore', 3], [25, 'idol', 3], [27, 'cinder', 7], [34, 'manticore', 3, 1], [39, 'goblin', 10, 3]] },
  { name: 'Vexmaw, the Elder Manticore', boss: 'boss', groups: [[0, 'boss', 1]] },
];
export const FINAL_WAVE = WAVES.length;
const REST = 18, MAX_ALIVE = 22;

export const wavePower = n => 1 + 0.17 * (n - 1) + (n > FINAL_WAVE ? 0.2 * (n - FINAL_WAVE) : 0);

export function waveSpec(n) {
  if (n <= WAVES.length) return WAVES[n - 1];
  const k = n - WAVES.length, kinds = ['goblin', 'hexer', 'howler', 'manticore', 'slime', 'wraith', 'idol', 'cinder'];
  if (k % 3 === 0) {
    const [kind, name] = [['king', 'Grubnak returns'], ['alpha', 'Hoarfang returns'], ['boss', 'Vexmaw returns']][(k / 3 - 1) % 3];
    return { name, boss: kind, groups: [[0, kind, 1], [10, 'howler', 2 + k / 3]] };
  }
  return {
    name: `Endless night ${k}`,
    groups: Array.from({ length: 7 }, (_, i) => {
      const kind = kinds[(i * 3 + k) % kinds.length];
      return [i * 5, kind, Math.min(12, { goblin: 7, hexer: 4, howler: 3, manticore: 1, slime: 3, wraith: 3, idol: 1, cinder: 4 }[kind] + Math.floor(k / 2)), i % 2 ? 1 : 0];
    }),
  };
}

function travel(land) {
  const p = state.player;
  state.land = land; state.map = genMap(state.rng, land);
  state.drops = []; state.projectiles = []; state.zones = [];
  p.x = p.ox = WORLD_W / 2; p.y = p.oy = WORLD_H / 2 + 60; p.vx = p.vy = 0;
  emit('travel', { land, ...LANDS[land] });
}

export function startWave() {
  const w = state.wave;
  if (w.phase !== 'rest') return;
  w.index++; w.phase = 'fight'; w.clock = 0; w.slain = 0; w.hurt = false;
  if (landOf(w.index) !== state.land) travel(landOf(w.index));
  const spec = waveSpec(w.index), crowd = spec.boss ? 1 : twist(state, 'count');
  w.name = spec.name; w.boss = spec.boss || null;
  w.queue = spec.groups.map(([at, kind, n, elites = 0]) => ({ at: at + 0.8, kind, n: Math.round(n * crowd), elites }));
  w.total = w.queue.reduce((sum, g) => sum + g.n, 0);
  emit('wave', { n: w.index, name: w.name, boss: !!w.boss });
}

export function updateWaves(dt) {
  const w = state.wave;
  if (w.phase === 'rest') {
    w.timer -= dt;
    if (w.timer <= 0) startWave();
    return;
  }
  w.clock += dt;
  updatePortals(dt, wavePower(w.index));
  const alive = state.monsters.length + state.portals.length;
  // An empty clearing pulls the next group forward, so fast play is never punished with waiting.
  if (w.queue.length && alive <= 1 && w.clock > 1 && w.clock < w.queue[0].at && !w.boss) w.clock = w.queue[0].at;
  while (w.queue.length && w.clock >= w.queue[0].at && state.monsters.length + state.portals.length < MAX_ALIVE) {
    const g = w.queue[0];
    openPortal(g.kind, { elite: g.elites > 0 || (!w.boss && state.rng.chance(twist(state, 'elite', 0))) });
    if (g.elites > 0) g.elites--;
    if (--g.n <= 0) w.queue.shift();
  }
  if (w.boss && !w.queue.length && w.slain && !state.monsters.some(m => m.boss) && !state.portals.some(o => o.boss)) {
    for (const m of state.monsters) { m.hp = 0; emit('kill', { x: m.x, y: m.y, m }); }   // the pack scatters with its leader
    state.monsters = []; state.portals = []; state.zones = [];
  }
  if (!w.queue.length && !state.monsters.length && !state.portals.length) endWave();
}

function endWave() {
  const w = state.wave;
  state.projectiles = state.projectiles.filter(s => !s.fromMonster);
  state.zones = [];
  state.stats.score += 250 * w.index;
  if (!w.hurt) { state.stats.score += 200; trackQuest('clean', 1); }
  w.phase = 'rest'; w.timer = REST; state.nights++;
  if (w.index === FINAL_WAVE) {
    state.stats.score += Math.max(0, Math.round((840 - state.time) * 5));
    state.won = true;
    w.timer = 4; w.victory = true;
  }
  emit('clear', { n: w.index, clean: !w.hurt, final: w.index === FINAL_WAVE });
}
