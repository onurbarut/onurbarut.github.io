import { state, newRun } from '../state.js';
import { step, idleInput } from '../sim.js';
import { createMonster } from '../monsters.js';
import { STEP } from '../constants.js';

/** A quiet clearing: no props, no waves, one motionless wizard at the centre. */
export function arena(seed = 1, staff = 'ember') {
  newRun({ seed, staff });
  state.map = { land: 0, props: [], solids: [], pools: [] };
  state.wave.timer = 1e9;
  return state;
}
export function place(kind, x, y, opt) {
  const m = createMonster(kind, x, y, opt);
  state.monsters.push(m);
  return m;
}
export function run(seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step({ ...idleInput(), ...input });
}
