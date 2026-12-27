// balance.js: let bots of different skill play full runs and print how far they get.
// node tests/balance.js [runs per skill] [staff]
import { state, newRun } from '../state.js';
import { step } from '../sim.js';
import { makeBot } from '../bot.js';
import { onEvent } from '../events.js';
import { FUSIONS } from '../boons.js';

const runs = Number(process.argv[2]) || 24;
const staff = process.argv[3] || 'ember';
let log = [];
onEvent((type, d) => { if (type === 'clear') log.push({ n: d.n, t: state.time, lvl: state.player.level, hp: state.player.hp / state.player.maxHp }); });
for (const skill of [0.2, 0.45, 0.7, 0.95]) {
  const out = [], cleared = {};
  for (let r = 0; r < runs; r++) {
    newRun({ seed: 1000 + r, staff }); log = [];
    const bot = makeBot(skill);
    for (let i = 0; i < 60 * 1500 && (state.mode === 'play' || state.mode === 'boon'); i++) step(bot());
    for (const c of log) (cleared[c.n] ||= []).push(c);
    out.push({ won: !!state.won, wave: state.wave.index, t: state.time, lvl: state.player.level, score: state.stats.score, ess: state.stats.essence, fus: FUSIONS.filter(f => state.player.boons[f.id]).length, left: state.mode });
  }
  const avg = f => (out.reduce((s, o) => s + f(o), 0) / runs).toFixed(1);
  console.log(`skill ${skill}: won ${out.filter(o => o.won).length}/${runs}  reached wave ${avg(o => o.wave)}  time ${avg(o => o.t)}s  level ${avg(o => o.lvl)}  essence ${avg(o => o.ess)}  fusions ${avg(o => o.fus)}  score ${avg(o => o.score)}`);
  console.log('   cleared: ' + Object.entries(cleared).map(([n, c]) => `w${n} ${c.length}x @${(c.reduce((s, o) => s + o.t, 0) / c.length).toFixed(0)}s L${(c.reduce((s, o) => s + o.lvl, 0) / c.length).toFixed(1)} hp${Math.round(c.reduce((s, o) => s + o.hp, 0) / c.length * 100)}%`).join('  '));
}
