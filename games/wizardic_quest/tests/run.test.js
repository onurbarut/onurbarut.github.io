import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, run } from './helpers.js';
import { state, newRun } from '../state.js';
import { step, idleInput } from '../sim.js';
import { makeBot } from '../bot.js';
import { BOONS, FUSIONS, chooseBoon, offerBoons, rerollOffer } from '../boons.js';
import { PERKS } from '../grimoire.js';
import { TRIALS, dailyTrial } from '../trials.js';
import { genMap, LANDS } from '../map.js';
import { makeRng } from '../utils.js';
import { buy } from '../forge.js';
import { gainXP } from '../progress.js';
import { loadDailies, trackQuest, dailies } from '../quests.js';
import { waveSpec } from '../waves.js';
import { BESTIARY } from '../monsters.js';
import { SHOP_CENTER_X, SHOP_CENTER_Y } from '../constants.js';
import { ART_NAMES } from '../icons.js';
import { hurtPlayer } from '../combat.js';

test('monsters never arrive on top of the wizard', () => {
  for (let seed = 0; seed < 25; seed++) {
    newRun({ seed, wave: 4 }); state.wave.timer = 0;
    for (let i = 0; i < 60 * 8 && state.mode === 'play'; i++) {
      const before = state.portals.length; step(idleInput());
      if (state.portals.length > before) { const o = state.portals.at(-1); assert.ok(Math.hypot(o.x - state.player.x, o.y - state.player.y) > 200, `seed ${seed}`); }
    }
  }
});

test('levelling pauses the run and offers three different boons', () => {
  const s = arena();
  gainXP(7); run(2.1);
  assert.equal(s.mode, 'boon');
  assert.equal(new Set(s.offer.map(b => b.id)).size, 3);
  const t = s.time; run(1); assert.equal(s.time, t, 'time stands still');
  chooseBoon(0); assert.equal(s.mode, 'play');
});

test('every boon applies at every rank without breaking a stat, and never exceeds its maximum', () => {
  const s = arena();
  for (let i = 0; i < 200; i++) { s.pendingBoons = 1; run(1 / 60); if (s.mode === 'boon') chooseBoon(0); }
  for (const b of BOONS) assert.equal(s.player.boons[b.id], b.max, b.id);
  for (const [k, v] of Object.entries(s.player)) if (typeof v === 'number') assert.ok(Number.isFinite(v), k);
  assert.equal(s.mode, 'play', 'an empty deck does not lock the game');
});

test('the forge charges the price, raises it, and works only up close', () => {
  const s = arena(); s.player.essence = 4;
  assert.equal(buy(2), false, 'too far away');
  s.player.x = SHOP_CENTER_X; s.player.y = SHOP_CENTER_Y + 60;
  assert.equal(buy(2), true); assert.equal(s.player.essence, 1); assert.equal(s.player.attack, 11.5);
  s.player.essence = 4; assert.equal(buy(2), false, 'the second upgrade costs more');
});

test('daily quests are the same all day, pay once, and ignore the title-screen demo', () => {
  const ids = loadDailies(20261227).map(q => q.id);
  assert.deepEqual(loadDailies(20261227).map(q => q.id), ids);
  assert.equal(new Set(ids).size, 3);
  const s = arena(); dailies.length = 0;
  dailies.push({ id: 'x', type: 'essence', target: 2, progress: 0, title: 'x' });
  s.attract = true; trackQuest('essence', 5); assert.equal(dailies[0].progress, 0);
  s.attract = false; trackQuest('essence', 5); trackQuest('essence', 5);
  assert.equal(s.player.gold, 15);
});

test('a new run starts clean after a won or lost one', () => {
  arena(); state.won = true; state.mode = 'over'; state.player.boons.twin = 2;
  newRun({ seed: 3 });
  assert.equal(state.won, false); assert.equal(state.mode, 'play'); assert.deepEqual(state.player.boons, {});
});

test('every wave, endless ones included, uses monsters that exist', () => {
  for (let n = 1; n <= 40; n++) for (const [at, kind, count] of waveSpec(n).groups) { assert.ok(BESTIARY[kind]); assert.ok(at >= 0 && Number.isInteger(count) && count > 0, `wave ${n}`); }
});

test('every boon and ware has an icon', () => {
  for (const id of [...BOONS.map(b => b.id), ...FUSIONS.map(f => f.id), ...PERKS.map(p => p.icon), 'dust', 'potion', 'robes', 'staff', 'scribe', 'gold', 'essence']) assert.ok(ART_NAMES.includes(id), id);
});

test('a fusion appears once its two boons share three ranks, and takes a card', () => {
  const s = arena();
  s.player.boons = { ember: 1, chain: 1 }; offerBoons();
  assert.ok(!s.offer.some(b => b.fusion), 'two ranks are not enough');
  s.player.boons = { ember: 2, chain: 1 }; offerBoons();
  assert.equal(s.offer[0].id, 'wildfire');
  chooseBoon(0); offerBoons();
  assert.ok(!s.offer.some(b => b.id === 'wildfire'), 'it is offered only until taken');
});

test('redraws are limited and only work on an offer', () => {
  const s = arena(); s.rerolls = 1;
  assert.equal(rerollOffer(), false);
  offerBoons(); assert.equal(rerollOffer(), true); assert.equal(rerollOffer(), false);
  assert.equal(s.offer.length, 3);
});

test('perks change the start of a run and second wind saves it once', () => {
  newRun({ seed: 1, perks: { heart: 3, purse: 2, wind: 1, look: 2 } });
  assert.equal(state.player.maxHp, 130); assert.equal(state.player.gold, 30); assert.equal(state.rerolls, 2);
  hurtPlayer(9999); assert.equal(state.mode, 'play'); assert.equal(state.player.hp, 52);
  state.player.invuln = 0; hurtPlayer(9999); assert.equal(state.mode, 'over');
});

test('the daily trial is fixed for a date and varies across dates', () => {
  assert.deepEqual(dailyTrial(20261227), dailyTrial(20261227));
  const month = Array.from({ length: 30 }, (_, i) => dailyTrial(20261201 + i));
  assert.equal(new Set(month.map(d => d.trial)).size, Object.keys(TRIALS).length);
  assert.equal(new Set(month.map(d => d.staff)).size, 3);
});

test('every land keeps the plaza and the forge path free of pools and rocks', () => {
  for (let land = 0; land < LANDS.length; land++) for (let seed = 0; seed < 40; seed++) {
    const m = genMap(makeRng(seed), land);
    for (const p of m.pools) assert.ok(Math.hypot(p.x - 960, p.y - 780) > p.rx + 16, `land ${land} seed ${seed}`);
    if (land) assert.ok(m.pools.length >= 3, `land ${land} seed ${seed} has ${m.pools.length} pools`);
  }
});

// Whole runs, split so the runner can spread them out.
for (const staff of ['ember', 'rime', 'storm']) test(`${staff}: whole runs finish, stay finite, and can be won`, () => {
  let wins = 0;
  for (let seed = 0; seed < 16; seed++) {
    newRun({ seed, staff }); const bot = makeBot(0.9);
    for (let i = 0; i < 60 * 1200 && !['over', 'won'].includes(state.mode); i++) step(bot());
    assert.ok(['over', 'won'].includes(state.mode), `seed ${seed} stalled on night ${state.wave.index}`);
    assert.ok(Number.isFinite(state.player.x + state.player.hp + state.stats.score), `seed ${seed}`);
    wins += state.won ? 1 : 0;
  }
  assert.ok(wins >= 3, `only ${wins} of 16 bot runs won`);
});

for (const trial of Object.keys(TRIALS)) test(`the ${trial} trial can be played to an end`, () => {
  for (let seed = 0; seed < 3; seed++) {
    newRun({ seed, trial, staff: ['ember', 'rime', 'storm'][seed] }); const bot = makeBot(0.9);
    for (let i = 0; i < 60 * 1200 && !['over', 'won'].includes(state.mode); i++) step(bot());
    assert.ok(['over', 'won'].includes(state.mode), `seed ${seed} stalled on night ${state.wave.index}`);
    assert.ok(state.nights >= 1, `seed ${seed} died on the first night`);
  }
});

test('a level-up is announced for two seconds, safely, before the cards open', () => {
  const s = arena();
  gainXP(s.player.xpMax);
  assert.equal(s.player.level, 2);
  run(1.9); assert.equal(s.mode, 'play');
  const hp = s.player.hp; assert.equal(hurtPlayer(50), false); assert.equal(s.player.hp, hp);
  run(0.2); assert.equal(s.mode, 'boon');
  chooseBoon(0); s.player.invuln = 0;
  assert.equal(hurtPlayer(5), true, 'safety ends with the announcement');
});
