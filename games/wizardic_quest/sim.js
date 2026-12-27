// sim.js: advances the run by one fixed step. No DOM in here or anything it imports.
import { state } from './state.js';
import { STEP } from './constants.js';
import { updatePlayer } from './player.js';
import { updateCasting } from './projectiles.js';
import { updateMonsters } from './monsters.js';
import { updateProjectiles, updateWisps, updateZones, updateDrops } from './combat.js';
import { updateWaves } from './waves.js';
import { offerBoons } from './boons.js';
import { emit } from './events.js';

export const idleInput = () => ({ mx: 0, my: 0, aimX: undefined, aimY: undefined, fire: false, autoAim: false, blink: false, nova: false });

export function step(input) {
  if (state.mode !== 'play') return;
  const p = state.player;
  state.time += STEP;
  state.levelUp = Math.max(0, state.levelUp - STEP);
  p.ox = p.x; p.oy = p.y;
  updatePlayer(input, STEP);
  updateCasting(input);
  updateMonsters(STEP);
  updateProjectiles(STEP);
  updateWisps(STEP);
  updateZones(STEP);
  state.monsters = state.monsters.filter(m => m.hp > 0);
  if (state.mode !== 'play') return;
  updateDrops(STEP);
  if (state.wave.victory) {                       // let the loot land before the curtain falls
    state.wave.timer -= STEP;
    if (state.wave.timer <= 0) { state.wave.victory = false; state.wave.timer = 18; state.pendingBoons = 0; state.mode = 'won'; emit('won', {}); }
    return;
  }
  updateWaves(STEP);
  if (state.pendingBoons > 0 && state.levelUp <= 0) offerBoons();   // let "Level up!" sink in first
}
