// grimoire.js: stardust earned in one run buys lasting help in the next.
import { load, save } from './storage.js';

export const PERKS = [
  { id: 'heart', icon: 'bloom', name: 'Stout Heart', max: 3, cost: n => 40 + 40 * n, text: 'Start with 10 more health per rank.', apply: (s, n) => { s.player.maxHp += 10 * n; s.player.hp += 10 * n; } },
  { id: 'mind', icon: 'hex', name: 'Keen Mind', max: 3, cost: n => 50 + 50 * n, text: 'Deal 5% more damage per rank.', apply: (s, n) => { s.player.attack *= 1 + 0.05 * n; } },
  { id: 'purse', icon: 'gold', name: 'Deep Pockets', max: 2, cost: n => 30 + 30 * n, text: 'Start with 15 gold per rank.', apply: (s, n) => { s.player.gold += 15 * n; } },
  { id: 'look', icon: 'scribe', name: 'Second Look', max: 3, cost: n => 40 + 30 * n, text: 'Redraw a boon offer once per rank, each run.', apply: (s, n) => { s.rerolls += n; } },
  { id: 'start', icon: 'crit', name: 'Head Start', max: 1, cost: () => 150, text: 'Begin every run by choosing a boon.', apply: s => { s.pendingBoons++; } },
  { id: 'wind', icon: 'siphon', name: 'Second Wind', max: 1, cost: () => 250, text: 'Once per run, survive a fatal blow.', apply: s => { s.player.secondWind = 1; } },
];

export function applyPerks(state, owned) {
  for (const p of PERKS) if (owned[p.id]) p.apply(state, Math.min(p.max, owned[p.id]));
}
export const loadGrimoire = () => ({ dust: 0, perks: {}, ...load('grimoire', {}) });

export function buyPerk(id) {
  const g = loadGrimoire(), p = PERKS.find(o => o.id === id), n = g.perks[id] || 0;
  if (!p || n >= p.max || g.dust < p.cost(n)) return false;
  g.dust -= p.cost(n); g.perks[id] = n + 1;
  save('grimoire', g);
  return true;
}
/** Every night survived pays, and so does every boss, so a lost run still moves you forward. */
export const dustFor = state => Math.max(0, state.nights) * 8 + state.bosses * 25;
export function earnDust(state) {
  // An endless run can end twice; pay only what has not been paid.
  const g = loadGrimoire(), n = dustFor(state) - (state.dustPaid || 0);
  state.dustPaid = dustFor(state); g.dust += n; save('grimoire', g);
  return n;
}
