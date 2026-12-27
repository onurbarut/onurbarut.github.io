// boons.js: one of three on every level up.
import { state } from './state.js';
import { heal } from './combat.js';
import { emit } from './events.js';
import { trackQuest } from './quests.js';

export const BOONS = [
  { id: 'twin', name: 'Twin Bolt', max: 3, text: (n, p) => (p.staff === 'storm' ? 'Lightning leaps to one more monster.' : p.staff === 'rime' ? 'Throw two more shards.' : `Cast ${n + 1} bolts at once, each at 80% damage.`), apply: p => p.multishot++ },
  { id: 'pierce', name: 'Piercing Light', max: 3, text: (n, p) => (p.staff === 'storm' ? 'Lightning leaps to one more monster.' : `Spells pass through ${n} ${n > 1 ? 'monsters' : 'monster'}.`), apply: p => p.pierce++ },
  { id: 'ember', name: 'Ember Brand', max: 3, text: n => `Spells burn for ${54 * n}% damage over 3 seconds.`, apply: p => p.burn++ },
  { id: 'frost', name: 'Frostbite', max: 2, text: (n, p) => `Spells slow monsters by ${20 + 15 * (n + (p.staff === 'rime' ? 1 : 0))}%.`, apply: p => p.frost++ },
  { id: 'chain', name: 'Chain Spark', max: 3, text: n => `${15 + 15 * n}% chance to arc to a second target.`, apply: p => p.chain++ },
  { id: 'haste', name: 'Quick Hands', max: 4, text: () => 'Cast 18% faster.', apply: p => { p.castDelay /= 1.18; } },
  { id: 'hex', name: 'Heavy Hex', max: 4, text: () => 'Deal 22% more damage.', apply: p => { p.attack *= 1.22; } },
  { id: 'crit', name: 'Lucky Rune', max: 3, text: n => `${5 + 12 * n}% chance to deal double damage.`, apply: p => { p.crit += 0.12; } },
  { id: 'wisp', name: 'Guardian Wisps', max: 3, text: n => `${n + 1} wisps circle you and burn what they touch.`, apply: p => { p.wisps = p.wisps ? p.wisps + 1 : 2; } },
  { id: 'boots', name: 'Fleet Boots', max: 3, text: () => 'Walk 10% faster.', apply: p => { p.moveSpeed *= 1.1; } },
  { id: 'weave', name: 'Ironweave', max: 3, text: n => `Take ${2 * n} less damage from every hit.`, apply: p => { p.armor += 2; } },
  { id: 'bloom', name: 'Vital Bloom', max: 4, text: () => 'Gain 25 max health and heal 40.', apply: p => { p.maxHp += 25; heal(40); } },
  { id: 'siphon', name: 'Soul Siphon', max: 3, text: n => `Heal ${n} health per monster slain.`, apply: p => p.siphon++ },
  { id: 'echo', name: 'Echoing Nova', max: 3, text: () => 'Nova recharges 25% faster and reaches 12% farther.', apply: p => { p.novaDelay *= 0.75; p.novaRadius *= 1.12; } },
  { id: 'phase', name: 'Phase Step', max: 2, text: n => `Blink recharges 20% faster and leaves a ${160 * n}% damage blast.`, apply: p => { p.phase++; p.blinkDelay *= 0.8; } },
];

/** Two boons, three ranks between them, and the pair can fuse. A ready fusion always takes a card. */
export const FUSIONS = [
  { id: 'wildfire', needs: ['ember', 'chain'], name: 'Wildfire', text: () => 'Burning monsters explode when they die and set the rest alight.' },
  { id: 'shatter', needs: ['frost', 'crit'], name: 'Shatter', text: () => 'Double-damage hits on slowed monsters burst into ice.' },
  { id: 'starfall', needs: ['twin', 'hex'], name: 'Starfall', text: () => 'Every seventh cast calls down a star where you aim.' },
  { id: 'bloodmoon', needs: ['siphon', 'bloom'], name: 'Blood Moon', text: () => 'Below half health, deal 60% more damage.' },
  { id: 'sentinels', needs: ['wisp', 'haste'], name: 'Sentinels', text: () => 'Your wisps shoot at whatever comes near.' },
  { id: 'timeslip', needs: ['phase', 'echo'], name: 'Time Slip', text: () => 'Nova refills Blink. Each Blink takes 2 seconds off Nova.' },
].map(f => ({ ...f, max: 1, fusion: true, apply() {} }));
export const ALL_BOONS = [...BOONS, ...FUSIONS];

export function offerBoons() {
  const have = state.player.boons;
  const ready = FUSIONS.filter(f => !have[f.id] && f.needs.every(id => have[id]) && f.needs.reduce((n, id) => n + have[id], 0) >= 3);
  state.offer = [...state.rng.shuffle(ready).slice(0, 1), ...state.rng.shuffle(BOONS.filter(b => (have[b.id] || 0) < b.max))].slice(0, 3);
  if (!state.offer.length) { state.pendingBoons = 0; state.offer = null; return; }
  state.mode = 'boon';
  emit('offer', {});
}

export function rerollOffer() {
  if (state.mode !== 'boon' || state.rerolls <= 0) return false;
  state.rerolls--; offerBoons();
  return true;
}

export function chooseBoon(i) {
  const b = state.offer?.[i];
  if (!b) return false;
  const p = state.player;
  p.boons[b.id] = (p.boons[b.id] || 0) + 1;
  b.apply(p);
  if (b.fusion) trackQuest('fusion', 1);
  state.pendingBoons--; state.offer = null; state.mode = 'play';
  p.invuln = Math.max(p.invuln, 0.6);            // a breath after the menu closes
  emit('boon', { id: b.id, fusion: b.fusion, name: b.name });
  return true;
}
