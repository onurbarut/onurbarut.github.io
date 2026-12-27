// progress.js: experience, levels and gold.
import { state, xpForLevel } from './state.js';
import { emit } from './events.js';
import { LEVEL_UP_TIME } from './constants.js';
import { trackQuest } from './quests.js';

export function gainXP(n) {
  const p = state.player;
  p.xp += n;
  while (p.xp >= p.xpMax - 1e-6) {
    p.xp = Math.max(0, p.xp - p.xpMax);
    p.level++; p.xpMax = xpForLevel(p.level);
    p.maxHp += 4; p.hp = Math.min(p.maxHp, p.hp + 14); p.attack += 0.6;
    state.pendingBoons++;
    if (state.levelUp <= 0) state.levelUp = LEVEL_UP_TIME;
    trackQuest('level', p.level);
    emit('level', { x: p.x, y: p.y, level: p.level });
  }
}

export function gainGold(n) {
  state.player.gold += n;
  trackQuest('gold', n);
}

export function rank(score) {
  return score >= 30000 ? 'S' : score >= 25000 ? 'A' : score >= 15000 ? 'B' : score >= 6000 ? 'C' : 'D';
}
