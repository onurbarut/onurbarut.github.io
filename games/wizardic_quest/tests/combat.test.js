import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, place, run } from './helpers.js';
import { hitsMonster, canCollect, strike, PICKUP_DISTANCE } from '../combat.js';
import { wizardCenter } from '../player.js';
import { enemyShot } from '../projectiles.js';
import { monsterSize } from '../constants.js';

const box = level => ({ x: 0, y: 0, size: monsterSize(level) });

test('hitbox matches the drawn square, as described in the blog post', () => {
  assert.equal(monsterSize(1), 96);
  assert.ok(hitsMonster({ x: 0, y: -48 }, box(1)), 'top edge midpoint hits');
  assert.ok(!hitsMonster({ x: 0, y: -49 }, box(1)), 'one pixel above misses');
  assert.ok(hitsMonster({ x: 0, y: -49 }, box(2)), 'a level 2 monster is one pixel taller on each side');
  assert.ok(hitsMonster({ x: 48, y: -48 }, box(1)), 'moving along the edge to the corner still hits');
});

test('pickup is a circle: contact at 67.2 px, lost by moving sideways from the top', () => {
  const { player } = arena(), c = wizardCenter(player);
  assert.ok(Math.abs(PICKUP_DISTANCE - 67.2) < 1e-9);
  assert.ok(canCollect({ x: c.x, y: c.y - 67.2 }, player));
  assert.ok(!canCollect({ x: c.x + 5, y: c.y - 67.2 }, player));
});

test('spells fly toward the aim point in any direction', () => {
  const s = arena(), p = s.player;
  const above = place('manticore', p.x, p.y - 300), hp = above.hp;
  above.speed = 0;
  run(0.8, { fire: true, aimX: above.x, aimY: above.y });
  assert.ok(above.hp < hp, 'a monster straight above takes damage');
});

test('enemy shots travel vertically as well as horizontally', () => {
  const s = arena();
  enemyShot(s.player.x, s.player.y - 300, Math.PI / 2, 300, 9);
  run(1.2);
  assert.equal(s.player.hp, 91);
});

test('one bolt damages one monster unless it pierces', () => {
  for (const [pierce, expected] of [[0, 1], [1, 2]]) {
    const s = arena(); s.player.pierce = pierce; s.player.castDelay = 99;
    const pack = [0, 1, 2].map(() => { const m = place('howler', s.player.x + 200, s.player.y - 50); m.radius = 0; m.timer = 99; return m; });
    run(0.6, { fire: true, aimX: s.player.x + 200, aimY: s.player.y - 50 });
    assert.equal(pack.filter(m => m.hp < m.maxHp).length, expected, `pierce ${pierce}`);
  }
});

test('blink avoids damage and cannot be repeated until it recharges', () => {
  const s = arena(), x = s.player.x;
  run(1 / 60, { blink: true, mx: 1 });
  enemyShot(s.player.x, s.player.y - 40, 0, 1, 9);
  run(0.16);
  assert.equal(s.player.hp, 100);
  assert.ok(s.player.x - x > 150);
  const after = s.player.x; s.projectiles.length = 0;
  run(0.2, { blink: true });
  assert.ok(Math.abs(s.player.x - after) < 5);
});

test('nova hurts nearby monsters and clears enemy shots', () => {
  const s = arena(), m = place('howler', s.player.x + 90, s.player.y - 30);
  enemyShot(s.player.x - 120, s.player.y - 40, Math.PI, 1, 9);
  run(1 / 60, { nova: true });
  assert.ok(m.hp < m.maxHp);
  assert.equal(s.projectiles.length, 0);
});

test('a charging howler stuns itself on a rock', () => {
  const s = arena(), m = place('howler', s.player.x + 200, s.player.y - 41);
  s.map.solids.push({ x: s.player.x + 100, y: s.player.y, r: 30 });
  m.act = 'charge'; m.timer = 1; m.aim = Math.PI;
  run(0.4);
  assert.equal(m.act, 'stunned');
  assert.equal(s.player.hp, 100);
});

test('a slime splits in two, and the pieces do not split again', () => {
  const s = arena(), m = place('slime', s.player.x + 300, s.player.y);
  strike(m, 999); run(1 / 60);
  assert.equal(s.monsters.filter(o => o.kind === 'slimelet').length, 2);
  for (const o of [...s.monsters]) strike(o, 999);
  run(1 / 60); assert.equal(s.monsters.length, 0);
});

test('a cinder hurts its neighbours when it goes off', () => {
  const s = arena(), c = place('cinder', s.player.x + 400, s.player.y), g = place('goblin', s.player.x + 440, s.player.y);
  c.act = 'fuse'; c.timer = 0.01; run(0.05);
  assert.ok(!s.monsters.includes(c)); assert.ok(g.hp < g.maxHp); assert.equal(s.player.hp, 100);
});

test('nothing touches Grubnak while he is in the air, and his landing hurts', () => {
  const s = arena(), k = place('king', s.player.x + 250, s.player.y - 80);
  k.act = 'leap'; k.timer = 0; run(0.3);
  assert.ok(k.airborne); strike(k, 50); assert.equal(k.hp, k.maxHp);
  run(1); assert.ok(!k.airborne); assert.ok(s.player.hp < 100);
});

test('lava burns the wizard and monsters, ice only makes you slide', () => {
  for (const land of [1, 2]) {
    const s = arena(), pool = { x: s.player.x, y: s.player.y, rx: 100, ry: 62 };
    s.map = { land, props: [], solids: [], pools: [pool] };
    const g = place('goblin', pool.x + 30, pool.y - 40); g.speed = 0; g.timer = 99;
    run(0.2);
    assert.equal(s.player.hp < 100, land === 2); assert.equal(g.hp < g.maxHp, land === 2);
  }
});

test('each staff casts in its own way', () => {
  for (const [staff, shots] of [['ember', 1], ['rime', 5], ['storm', 0]]) {
    const s = arena(1, staff), m = place('howler', s.player.x + 200, s.player.y - 50), n = place('howler', s.player.x + 330, s.player.y - 50);
    for (const o of [m, n]) { o.speed = 0; o.timer = 99; }
    run(1 / 60, { fire: true, aimX: m.x, aimY: m.y });
    assert.equal(s.projectiles.length, shots, staff);
    if (staff === 'storm') { assert.ok(m.hp < m.maxHp); assert.ok(n.hp < n.maxHp, 'lightning leaps'); }
  }
});
