// quests.js: three daily quests, the same for everyone on a given date, kept in localStorage.
import { state } from './state.js';
import { gainXP, gainGold } from './progress.js';
import { emit } from './events.js';
import { makeRng } from './utils.js';
import { load, save } from './storage.js';

const POOL = [
  { id: 'k40', type: 'kill', target: 40, title: 'Slay 40 monsters' },
  { id: 'howl', type: 'kill', kind: 'howler', target: 8, title: 'Slay 8 howlers' },
  { id: 'hex', type: 'kill', kind: 'hexer', target: 10, title: 'Slay 10 hexers' },
  { id: 'elite', type: 'kill', elite: true, target: 3, title: 'Slay 3 elites' },
  { id: 'boss', type: 'kill', boss: true, target: 2, title: 'Slay 2 bosses' },
  { id: 'wraith', type: 'kill', kind: 'wraith', target: 6, title: 'Lay 6 wraiths to rest' },
  { id: 'fuse', type: 'fusion', target: 1, title: 'Fuse two boons' },
  { id: 'ess', type: 'essence', target: 6, title: 'Gather 6 Essence' },
  { id: 'gold', type: 'gold', target: 60, title: 'Collect 60 gold' },
  { id: 'lvl', type: 'level', target: 6, title: 'Reach level 6' },
  { id: 'clean', type: 'clean', target: 1, title: 'Clear a wave unharmed' },
];
export const QUEST_GOLD = 15;

export const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

export let dailies = [];
export function loadDailies(day = dayKey()) {
  const saved = load('dailies', null);
  dailies = makeRng(day).shuffle(POOL).slice(0, 3)
    .map(q => ({ ...q, progress: saved?.day === day ? saved.progress[q.id] || 0 : 0 }));
  return dailies;
}

export function trackQuest(type, n, m) {
  if (state.attract) return;
  for (const q of dailies) {
    if (q.type !== type || q.progress >= q.target) continue;
    if (q.kind && m?.kind !== q.kind) continue;
    if ((q.elite && !m?.elite) || (q.boss && !m?.boss)) continue;
    q.progress = Math.min(q.target, type === 'level' ? Math.max(q.progress, n) : q.progress + n);
    if (q.progress >= q.target) {
      emit('quest', { title: q.title });
      gainGold(QUEST_GOLD); gainXP(5);
    }
    save('dailies', { day: dayKey(), progress: Object.fromEntries(dailies.map(d => [d.id, d.progress])) });
  }
}
