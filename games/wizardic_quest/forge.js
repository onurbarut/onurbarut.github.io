// forge.js: where gold and Essence turn into power.
import { state } from './state.js';
import { heal } from './combat.js';
import { emit } from './events.js';
import { twist } from './trials.js';
import { SHOP_CENTER_X, SHOP_CENTER_Y, SHOP_INTERACT_RADIUS } from './constants.js';

export const WARES = [
  { id: 'potion', name: 'Red potion', text: 'Heal 45', cost: n => ({ gold: 12 + 6 * n }), blocked: p => p.hp >= p.maxHp, buy: () => heal(45) },
  { id: 'robes', name: 'Warded robes', text: '+20 max health', cost: n => ({ essence: 3 + 2 * n }), buy: p => { p.maxHp += 20; heal(20); } },
  { id: 'staff', name: 'Tempered staff', text: '+15% damage', cost: n => ({ essence: 3 + 2 * n }), buy: p => { p.attack *= 1.15; } },
  { id: 'scribe', name: 'Scribed boon', text: 'Choose a boon', cost: n => ({ gold: 30 + 20 * n }), buy: () => { state.pendingBoons++; } },
];

export const atForge = () => !twist(state, 'noForge', false) &&
  Math.hypot(state.player.x - SHOP_CENTER_X, state.player.y - SHOP_CENTER_Y) < SHOP_INTERACT_RADIUS;

export function priceOf(w) { return w.cost(state.forge[w.id]); }

export function canBuy(w) {
  const p = state.player, c = priceOf(w);
  return p.gold >= (c.gold || 0) && p.essence >= (c.essence || 0) && !w.blocked?.(p);
}

export function buy(i) {
  const w = WARES[i], p = state.player;
  if (!w || state.mode !== 'play' || !atForge()) return false;
  if (!canBuy(w)) { emit('denied', {}); return false; }
  const c = priceOf(w);
  p.gold -= c.gold || 0; p.essence -= c.essence || 0;
  state.forge[w.id]++;
  w.buy(p);
  emit('forge', { x: p.x, y: p.y, id: w.id });
  return true;
}
