// trials.js: the daily trial. One land layout, one staff and one twist, shared by everyone that day.
import { makeRng } from './utils.js';

export const TRIALS = {
  glass: { name: 'Glass Wizard', text: 'Deal and take double damage.', setup: s => { s.player.attack *= 2; }, hurt: 2 },
  swarm: { name: 'The Swarm', text: 'Half again as many monsters, each with less health.', count: 1.5, hp: 0.65 },
  quick: { name: 'Quicksilver Moon', text: 'Monsters move faster and drop twice the gold.', speed: 1.25, gold: 2 },
  exile: { name: 'Exile', text: 'The forge is cold. Begin with three boons.', setup: s => { s.pendingBoons += 3; }, noForge: true },
  gilded: { name: 'Gilded Horde', text: 'One monster in five is an elite, and Essence pours out.', elite: 0.2 },
  echo: { name: 'Endless Echo', text: 'Nova recharges in a third of the time. Your health is halved.', setup: s => { s.player.novaDelay /= 3; s.player.maxHp = Math.round(s.player.maxHp / 2); s.player.hp = s.player.maxHp; } },
};
export const twist = (state, key, none = 1) => TRIALS[state.trial]?.[key] ?? none;

export function dailyTrial(day) {
  const rng = makeRng(day * 7 + 3);
  return { day, seed: Math.floor(rng.next() * 2 ** 32), trial: rng.pick(Object.keys(TRIALS)), staff: rng.pick(['ember', 'rime', 'storm']) };
}
