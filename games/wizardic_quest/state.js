// state.js: one mutable object holds the whole run.
import { WORLD_W, WORLD_H } from './constants.js';
import { makeRng } from './utils.js';
import { genMap, landOf } from './map.js';
import { STAFFS } from './staffs.js';
import { applyPerks } from './grimoire.js';
import { TRIALS } from './trials.js';

export const xpForLevel = level => Math.round(7 + 5 * (level - 1) + 0.62 * (level - 1) ** 2);

export const state = {};

export function newRun({ seed = (Math.random() * 2 ** 32) >>> 0, attract = false, wave = 1, staff = 'ember', perks = {}, trial = null } = {}) {
  const rng = makeRng(seed), land = landOf(wave);
  Object.assign(state, {
    seed, rng, attract,
    mode: 'play',            // play | boon | over | won  (pause belongs to the shell, not the run)
    time: 0, won: false, nights: 0, bosses: 0, saved: false, dustPaid: 0,
    land, trial, map: genMap(rng, land),
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2 + 60, ox: 0, oy: 0, vx: 0, vy: 0, dir: 1, aim: 0,
      hp: 100, maxHp: 100, level: 1, xp: 0, xpMax: xpForLevel(1), gold: 0, essence: 0,
      attack: 10, castDelay: 0.32, shotSpeed: 620, moveSpeed: 205, armor: 0, crit: 0.05,
      staff, multishot: 1, pierce: 0, burn: 0, frost: 0, chain: 0, wisps: 0, siphon: 0, phase: 0,
      blinkDelay: 2.4, novaDelay: 11, novaRadius: 230,
      castTimer: 0, blinkTimer: 0, novaTimer: 0, blinking: 0, blinkX: 0, blinkY: 0,
      invuln: 0, hurt: 0, cast: 0, wispAngle: 0, boons: {}, casts: 0, secondWind: 0, power: 1,
    },
    monsters: [], projectiles: [], zones: [], drops: [], portals: [],
    wave: { index: wave - 1, phase: 'rest', timer: 4, queue: [], clock: 0, total: 0, slain: 0 },
    pendingBoons: 0, levelUp: 0, offer: null, rerolls: 0, forge: { potion: 0, robes: 0, staff: 0, scribe: 0 },
    stats: { kills: 0, damage: 0, taken: 0, essence: 0, bestHit: 0, score: 0 },
  });
  STAFFS[staff].setup(state.player);
  applyPerks(state, perks);
  TRIALS[trial]?.setup?.(state);
  state.player.ox = state.player.x; state.player.oy = state.player.y;
  return state;
}
