// render.js: draw the world at art resolution, then scale it up by a whole number.
import { state } from './state.js';
import { fx, spark } from './fx.js';
import { paintScenery, paintGround, glow, silhouette, aura, canvas } from './paint.js';
import { wizardCenter, staffOrb } from './player.js';
import { wispPositions } from './combat.js';
import { atForge } from './forge.js';
import { BESTIARY } from './monsters.js';
import { STAFFS } from './staffs.js';
import { ART, WORLD_W, WORLD_H, EDGE, WIZARD_FOOT_OFFSET, SHOP_CENTER_X, SHOP_CENTER_Y, LEVEL_UP_TIME } from './constants.js';
import { clamp, lerp, makeRng, TAU } from './utils.js';

const NAMES = ['wizard', 'wizard_rime', 'wizard_storm', 'essence', ...Object.keys(BESTIARY)];
const wizardArt = () => STAFFS[state.player.staff].sprite;
const art = {}, white = {}, red = {}, ice = {}, elite = {};
let scenery, ground, groundKey, border = [];
const sceneryFor = [];
const view = { w: 0, h: 0, scale: 2, x: 0, y: 0, dpr: 1, t: 0 };
let scene, sc, dark, dc;

export async function loadArt() {
  await Promise.all(NAMES.map(n => new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => { art[n] = im; ok(); };
    im.onerror = () => fail(new Error(`Could not load assets/sprites/${n}.png`));
    im.src = `assets/sprites/${n}.png`;
  })));
  for (const n of NAMES) {
    white[n] = silhouette(art[n], '#ffffff'); red[n] = silhouette(art[n], '#ff4f6b');
    ice[n] = silhouette(art[n], '#7fd0ff'); elite[n] = aura(art[n], '#ffd257');
  }
  // A gem this small needs doubling to match its 48 px pickup box.
  const big = canvas(art.essence.width * 2, art.essence.height * 2), g = big.getContext('2d');
  g.imageSmoothingEnabled = false; g.drawImage(art.essence, 0, 0, big.width, big.height); art.essence = big;
  scene = canvas(8, 8); sc = scene.getContext('2d'); dark = canvas(8, 8); dc = dark.getContext('2d');
}

export function resize(cv) {
  view.dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(innerWidth * view.dpr); cv.height = Math.round(innerHeight * view.dpr);
  view.scale = Math.max(1, Math.round(Math.sqrt(cv.width * cv.height / (700 * 430))));
  view.w = Math.ceil(cv.width / view.scale) + 1; view.h = Math.ceil(cv.height / view.scale) + 1;
  for (const c of [scene, dark]) { c.width = view.w; c.height = view.h; }
}

export function screenToWorld(cx, cy) {
  return { x: (cx * view.dpr / view.scale + view.x) / ART, y: (cy * view.dpr / view.scale + view.y) / ART };
}

function prepareGround() {
  if (groundKey === state.map) return;
  groundKey = state.map;
  const { land } = state.map;
  scenery = sceneryFor[land] ||= paintScenery(land);
  ground = paintGround(state.seed + land * 101, state.map);
  const rng = makeRng(state.seed + 7); border = [];
  const add = (x, y) => border.push({ kind: 'tree', x: x + rng.range(-14, 14), y: y + rng.range(-12, 12), variant: rng.int(0, 3) });
  for (let x = 0; x <= WORLD_W; x += 46) { add(x, 22); add(x + 23, 62); add(x, 104); add(x, WORLD_H - EDGE + 86); add(x + 23, WORLD_H + 12); }
  for (let y = 130; y < WORLD_H - 40; y += 44) { add(14, y); add(54, y + 20); add(WORLD_W - 14, y); add(WORLD_W - 54, y + 20); }
}

let snap = true;
export function snapCamera() { snap = true; }

function moveCamera(dt, a) {
  const p = state.player, vw = view.w - 1, vh = view.h - 1;
  let fx_ = lerp(p.ox, p.x, a), fy = lerp(p.oy, p.y, a) - 36;
  if (!state.attract) { fx_ += Math.cos(p.aim) * 34; fy += Math.sin(p.aim) * 26; }
  const boss = state.monsters.find(m => m.boss) || state.portals.find(o => o.boss);
  if (boss) { const d = Math.hypot(boss.x - p.x, boss.y - p.y), k = d < 760 ? 0.36 : 0; fx_ += (boss.x - p.x) * k; fy += (boss.y - p.y) * k; }
  const tx = clamp(fx_ * ART - vw / 2, 0, Math.max(0, WORLD_W * ART - vw)), ty = clamp(fy * ART - vh / 2, 0, Math.max(0, WORLD_H * ART - vh));
  const k = snap ? 1 : 1 - Math.exp(-dt * 7);
  view.x = lerp(view.x, tx, k); view.y = lerp(view.y, ty, k); snap = false;
}

// Everything below works in art pixels relative to the camera's whole-pixel corner.
let ox = 0, oy = 0;
const X = x => Math.round(x * ART) - ox, Y = y => Math.round(y * ART) - oy;

function shadow(x, y, r) {
  sc.fillStyle = 'rgba(8,6,20,.42)';
  const h = Math.max(2, Math.round(r * 0.36));
  for (let j = -h; j <= h; j++) { const w = Math.round(r * Math.sqrt(1 - (j / (h + 0.5)) ** 2)); sc.fillRect(X(x) - w, Y(y) + j, w * 2, 1); }
}

/** Draw a one-frame sprite with life in it: hop, lean and squash, cut into strips to stay on the grid. */
function body(img, x, y, { flip = false, hop = 0, lean = 0, squash = 0, alpha = 1 } = {}) {
  const w = img.width, h = img.height, dh = Math.round(h * (1 - squash)), dw = Math.round(w * (1 + squash * 0.6));
  const left = X(x) - (dw >> 1), top = Y(y) - dh - Math.round(hop), strips = lean ? 13 : 1;
  sc.globalAlpha = alpha;
  if (flip) { sc.save(); sc.translate(left * 2 + dw, 0); sc.scale(-1, 1); }
  for (let i = 0; i < strips; i++) {
    const s0 = Math.round(i * h / strips), s1 = Math.round((i + 1) * h / strips), d0 = Math.round(s0 / h * dh), d1 = Math.round(s1 / h * dh);
    sc.drawImage(img, 0, s0, w, s1 - s0, left + Math.round(lean * (1 - i / strips)) * (flip ? -1 : 1), top + d0, dw, d1 - d0);
  }
  if (flip) sc.restore();
  sc.globalAlpha = 1;
}

function bar(x, y, w, k, color) {
  const l = X(x) - (w >> 1), t = Y(y);
  sc.fillStyle = '#0e0a1c'; sc.fillRect(l - 1, t - 1, w + 2, 4);
  sc.fillStyle = '#3a2030'; sc.fillRect(l, t, w, 2);
  sc.fillStyle = color; sc.fillRect(l, t, Math.ceil(w * clamp(k, 0, 1)), 2);
}

function ellipse(x, y, r, color, { fill = 0, width = 2, dash = 0, squash = 0.74 } = {}) {
  sc.save(); sc.translate(X(x), Y(y)); sc.scale(1, squash);
  if (fill > 0) { sc.globalAlpha = 0.28; sc.fillStyle = color; sc.beginPath(); sc.arc(0, 0, r * ART * fill, 0, TAU); sc.fill(); sc.globalAlpha = 1; }
  sc.strokeStyle = color; sc.lineWidth = width; if (dash) { sc.setLineDash([dash, dash]); sc.lineDashOffset = -view.t * 14; }
  sc.beginPath(); sc.arc(0, 0, r * ART, 0, TAU); sc.stroke(); sc.restore();
}

function groundMarks() {
  const w = state.wave, live = w.phase === 'fight';
  sc.globalAlpha = 0.35 + 0.15 * Math.sin(view.t * 2);
  ellipse(WORLD_W / 2, WORLD_H / 2, 92, live ? '#ff7a9c' : '#8fd9ff', { width: 1, dash: 5 });
  ellipse(WORLD_W / 2, WORLD_H / 2, 74, live ? '#ff7a9c' : '#8fd9ff', { width: 1 });
  sc.globalAlpha = 1;
  if (!live && w.index > 0 && !state.attract) ellipse(SHOP_CENTER_X, SHOP_CENTER_Y + 20, 128, atForge() ? '#ffd257' : '#a06f58', { width: 1, dash: 4 });
  for (const o of state.portals) {
    const k = o.age / o.delay, r = (o.boss ? 130 : 40) * Math.min(1, k * 1.6);
    ellipse(o.x, o.y, r, '#ff7ac0', { fill: k, dash: 4 }); ellipse(o.x, o.y, r * 0.62, '#ffb3dc', { width: 1 });
  }
  for (const z of state.zones) ellipse(z.x, z.y, z.r, z.friendly ? '#ffd257' : '#ff4f6b', { fill: z.age / z.delay });
  for (const m of state.monsters) {
    if (m.act !== 'aim') continue;
    const len = (m.boss ? 480 : 440) * ART, wd = (m.boss ? 100 : 48) * ART, k = 1 - m.timer / m.windup;
    sc.save(); sc.translate(X(m.x), Y(m.y + m.size * 0.36)); sc.rotate(m.aim);
    sc.globalAlpha = 0.22; sc.fillStyle = '#ff4f6b'; sc.fillRect(0, -wd / 2, len, wd);
    sc.globalAlpha = 0.45; sc.fillRect(0, -wd / 2, len * k, wd);
    sc.globalAlpha = 1; sc.fillRect(0, -wd / 2, len, 1); sc.fillRect(0, wd / 2, len, 1); sc.restore();
  }
}

function drawMonster(m, a) {
  const x = lerp(m.ox, m.x, a), y = lerp(m.oy, m.y, a), foot = y + m.size * 0.42, img = art[m.kind];
  const gait = m.age * (m.boss ? 6 : 10), wind = m.windup ? clamp(1 - m.timer / m.windup, 0, 1) : 0;
  const winding = !['roam', 'lunge', 'charge', 'stunned', 'roar', 'hop', 'vanish', 'soar'].includes(m.act);
  const o = { flip: m.dir > 0, hop: m.moving ? Math.abs(Math.sin(gait)) * (m.boss ? 5 : 4) : 0, lean: m.moving ? Math.sin(gait) * 2 : Math.sin(m.age * 2.4) * 0.8, squash: m.moving ? 0 : Math.sin(m.age * 2.4) * 0.015 };
  if (winding) { o.lean = -m.dir * wind * 7; o.squash = wind * 0.1; }
  if (m.act === 'lunge' || m.act === 'charge') { o.lean = m.dir * 9; o.squash = 0.06; }
  if (m.act === 'roar') { o.squash = -0.08 - Math.sin(view.t * 40) * 0.02; }
  if (m.act === 'stunned') { o.squash = 0.12; o.lean = Math.sin(view.t * 9) * 2; }
  if (m.age < 0.25) { o.squash = (0.25 - m.age) * 2; o.hop = 0; }
  const by = y + m.size / 2 - m.lift;
  if (m.type === 'turret') { o.lean = 0; o.squash = winding ? -0.04 * wind : 0; }
  if (m.act === 'hop') { o.lean = m.dir * 4; o.squash = -0.1; }
  if (m.ghost) { o.hop = 3 + Math.sin(m.age * 3) * 3; o.lean = Math.sin(m.age * 2) * 2.5; }
  if (m.frozen > 0) { o.lean = 0; o.squash = 0; o.hop = 0; }
  const seen = 1 - m.fade; o.alpha = seen;
  if (seen > 0.5) shadow(x, foot, m.size * (m.boss ? 0.26 : 0.25) * (1 - Math.min(0.5, m.lift / 460)));
  if (m.elite) body(elite[m.kind], x, by + 2, { ...o, alpha: seen * (0.65 + 0.35 * Math.sin(view.t * 7)) });
  body(img, x, by, o);
  // Rapid fire would strobe a boss-sized silhouette, so big monsters only lighten slightly.
  if (m.flash > 0) body(white[m.kind], x, by, { ...o, alpha: m.boss ? 0.16 : 0.75 });
  else if (m.frozen > 0) body(ice[m.kind], x, by, { ...o, alpha: 0.7 });
  else if (winding) body(red[m.kind], x, by, { ...o, alpha: 0.15 + 0.4 * wind * (0.5 + 0.5 * Math.sin(view.t * 38)) });
  else if (m.shielded) body(red[m.kind], x, by, { ...o, alpha: 0.4 });
  else if (m.slow > 0) body(ice[m.kind], x, by, { ...o, alpha: 0.4 });
  if (m.burn > 0 && Math.random() < 0.3) spark(x + (Math.random() - 0.5) * 40, foot - 20, 1, ['#ffd257', '#ff7a3c'], { speed: 10, up: 70, life: 0.4 });
  if (['chant', 'fan', 'burst'].includes(m.act)) { const r = 2 + wind * (m.boss ? 9 : 5); disc(X(x + m.dir * m.size * (m.boss ? 0.28 : 0)), Y(y + (m.boss ? 8 : 0)), r + 1, '#0e0a1c'); disc(X(x + m.dir * m.size * (m.boss ? 0.28 : 0)), Y(y + (m.boss ? 8 : 0)), r, '#ff4f6b'); disc(X(x + m.dir * m.size * (m.boss ? 0.28 : 0)), Y(y + (m.boss ? 8 : 0)), r * 0.5, '#fff0ea'); }
  if (!m.boss && seen > 0.5 && (m.hp < m.maxHp || m.elite)) bar(x, y - m.size * 0.36, 30, m.hp / m.maxHp, m.elite ? '#ffd257' : '#ff4f6b');
}

function disc(x, y, r, color) {
  sc.fillStyle = color; r = Math.max(1, r);
  for (let j = -Math.floor(r); j <= Math.floor(r); j++) { const w = Math.round(Math.sqrt(Math.max(0, (r + 0.3) ** 2 - j * j))); sc.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2 + 1, 1); }
}

function drawWizard(a) {
  const p = state.player, x = lerp(p.ox, p.x, a), y = lerp(p.oy, p.y, a) + WIZARD_FOOT_OFFSET;
  const v = Math.hypot(p.vx, p.vy), run = v > 30, gait = state.time * 11;
  if (state.mode === 'over') { body(art[wizardArt()], x, y, { flip: p.dir < 0, squash: 0.55, alpha: 0.9 }); return; }
  const o = { flip: p.dir < 0, hop: run ? Math.abs(Math.sin(gait)) * 4 : 0, lean: run ? p.vx / 205 * 4 + Math.sin(gait) : Math.sin(view.t * 2) * 0.9, squash: run ? 0 : Math.sin(view.t * 2) * 0.012 };
  if (p.cast > 0) o.lean -= p.dir * 3 * (p.cast / 0.12);
  shadow(x, y - 4, 24);
  if (state.levelUp > 0) ellipse(x, y - 4, 58 + Math.sin(view.t * 6) * 4, '#ffd257', { fill: 0.5 });
  if (p.blinking > 0) {
    for (let i = 3; i > 0; i--) body(ice[wizardArt()], x - p.blinkX * i * 26, y - p.blinkY * i * 26, { ...o, alpha: 0.5 / i });
    body(white[wizardArt()], x, y, { ...o, squash: 0.1, alpha: 0.85 }); return;
  }
  if (p.invuln > 0 && p.hurt <= 0 && state.stats.taken && Math.sin(view.t * 45) > 0.2) o.alpha = 0.45;
  body(art[wizardArt()], x, y, o);
  if (p.hurt > 0.22) body(red[wizardArt()], x, y, { ...o, alpha: 0.85 });
}

function drawShots(a) {
  for (const s of state.projectiles) {
    const x = lerp(s.ox, s.x, a), y = lerp(s.oy, s.y, a), px = X(x), py = Y(y);
    if (px < -20 || py < -20 || px > view.w + 20 || py > view.h + 20) continue;
    const v = Math.hypot(s.vx, s.vy), ux = s.vx / v, uy = s.vy / v;
    if (s.fromMonster) {
      const r = 4 + Math.sin(view.t * 18 + s.life * 9) * 0.6;
      disc(px - ux * 5, py - uy * 5, r - 1.5, '#8a1f4a'); disc(px, py, r + 1, '#0e0a1c'); disc(px, py, r, '#ff4f6b'); disc(px, py, r - 2, '#ffe9e0');
    } else if (s.kind === 'rime') {
      sc.save(); sc.translate(px, py); sc.rotate(Math.atan2(s.vy, s.vx));
      sc.fillStyle = '#2f6a9c'; sc.fillRect(-9, -2, 14, 4); sc.fillStyle = '#8fd9ff'; sc.fillRect(-6, -1, 12, 3); sc.fillStyle = '#ffffff'; sc.fillRect(1, 0, 6, 1); sc.restore();
    } else if (s.kind === 'wisp') {
      disc(px - ux * 4, py - uy * 4, 1.6, '#3a7bff'); disc(px, py, 2.4, '#8fd9ff'); disc(px, py, 1, '#ffffff');
    } else {
      for (let i = 4; i > 0; i--) disc(px - ux * i * 4, py - uy * i * 4, 3.4 - i * 0.7, i > 2 ? '#c9502f' : '#ff9a3c');
      disc(px, py, 3.4, '#ffd257'); disc(px, py, 1.8, '#ffffff');
    }
  }
}

function drawDrop(d, a) {
  const x = lerp(d.ox, d.x, a), y = lerp(d.oy, d.y, a), bob = Math.round(Math.sin(d.age * 4) * 2);
  if (d.type === 'essence') {
    shadow(x, y + 22, 12);
    sc.drawImage(art.essence, X(x) - 14, Y(y) - 18 + bob);
    if (Math.random() < 0.12) spark(x + (Math.random() - 0.5) * 30, y, 1, ['#fff', '#cbb8ff'], { speed: 8, up: 40, life: 0.6, size: 1.4 });
  } else if (d.type === 'gold') {
    const w = Math.abs(Math.round(Math.sin(d.age * 7) * 2));
    sc.fillStyle = '#0e0a1c'; sc.fillRect(X(x) - w - 1, Y(y) - 4 + bob, w * 2 + 3, 7); sc.fillStyle = '#ffd257'; sc.fillRect(X(x) - w, Y(y) - 3 + bob, w * 2 + 1, 5); sc.fillStyle = '#fff6c8'; sc.fillRect(X(x) - w, Y(y) - 3 + bob, 1, 2);
  } else { disc(X(x), Y(y) + bob, 2.4, '#1c4a7a'); disc(X(x), Y(y) + bob, 1.4, '#a9ecff'); }
}

function drawProp(o) {
  const img = scenery[o.kind][o.variant % scenery[o.kind].length], sink = { tree: 4, rock: 14, pillar: 8, stump: 8, grave: 6, brazier: 5, hut: 0, anvil: 4 }[o.kind];
  const x = X(o.x) - (img.width >> 1), y = Y(o.y) - img.height + sink;
  if (x > view.w || y > view.h || x + img.width < 0 || y + img.height < 0) return;
  // Scenery in front of the wizard goes translucent so he is never lost behind it.
  const p = state.player, hides = o.kind === 'tree' && o.y > p.y && o.y - p.y < 100 && Math.abs(o.x - p.x) < 48;
  sc.globalAlpha = hides ? 0.45 : 1; sc.drawImage(img, x, y); sc.globalAlpha = 1;
  if (o.kind === 'brazier' && Math.random() < 0.5) spark(o.x + (Math.random() - 0.5) * 14, o.y - 24, 1, ['#fff2b0', '#ffd257', '#ff9a3c', '#c9502f'], { speed: 12, up: 80, life: 0.5, size: 3 });
  if (o.kind === 'hut' && Math.random() < 0.12) spark(o.x + 44, o.y - 158, 1, ['#57617e', '#444d67'], { speed: 10, up: 46, life: 1.9, size: 4 });
}

function lighting(a) {
  const boss = state.wave.boss && state.wave.phase === 'fight';
  dc.globalCompositeOperation = 'source-over'; dc.clearRect(0, 0, view.w, view.h);
  dc.fillStyle = [boss ? 'rgba(30,6,34,.54)' : 'rgba(9,10,38,.46)', boss ? 'rgba(10,10,60,.56)' : 'rgba(14,18,56,.44)', boss ? 'rgba(48,4,16,.56)' : 'rgba(34,8,20,.46)'][state.map.land]; dc.fillRect(0, 0, view.w, view.h);
  const lamps = [], p = state.player, orb = staffOrb(p), flick = Math.sin(view.t * 11) * 4 + Math.sin(view.t * 17) * 3;
  lamps.push([p.x, p.y - 40, 190 + (p.cast > 0 ? 16 : 0), '#ffcf7a', 0.2], [orb.x, orb.y, 34 + p.cast * 90, { ember: '#ffe9a0', rime: '#8fd9ff', storm: '#d59aff' }[p.staff], 0.5]);
  for (const o of state.map.props) if (o.kind === 'brazier') lamps.push([o.x, o.y - 26, 130 + flick, '#ff9a3c', 0.3]);
  lamps.push([SHOP_CENTER_X, SHOP_CENTER_Y + 6, 190 + flick, '#ff8a3c', 0.3]);
  for (const s of state.projectiles) lamps.push([lerp(s.ox, s.x, a), lerp(s.oy, s.y, a), s.fromMonster ? 34 : 46, s.fromMonster ? '#ff4f6b' : s.kind === 'ember' ? '#ffb84d' : '#8fd9ff', 0.45]);
  if (state.map.land === 2) for (const o of state.map.pools) for (const k of [-0.45, 0.45]) lamps.push([o.x + o.rx * k, o.y, o.rx * 1.05 + flick, '#ff6a2c', 0.34]);
  for (const o of state.portals) lamps.push([o.x, o.y, o.boss ? 200 : 70, '#ff7ac0', 0.35]);
  for (const d of state.drops) if (d.type === 'essence') lamps.push([d.x, d.y, 48, '#a98aff', 0.45]);
  for (const z of state.zones) lamps.push([z.x, z.y, z.r, z.friendly ? '#ffd257' : '#ff4f6b', 0.2]);
  for (const m of state.monsters) if (m.boss) lamps.push([m.x, m.y, 190, m.raged ? '#ff4f6b' : '#9a6bff', 0.25]);
  if (p.wisps) for (const w of wispPositions(p)) lamps.push([w.x, w.y, 44, '#8fd9ff', 0.5]);
  for (const r of fx.rings) lamps.push([r.x, r.y, r.r * 0.8 * (r.life / r.max), r.color, 0.3]);
  dc.globalCompositeOperation = 'destination-out';
  const seen = lamps.filter(([x, y, r]) => { const px = X(x), py = Y(y), q = r * ART; return px > -q && py > -q && px < view.w + q && py < view.h + q; });
  // Every monster carries a little light of its own, so nothing attacks from pitch black.
  for (const m of state.monsters) { const g = glow(m.size * 0.8 * ART, '#ffffff', 0.75); dc.drawImage(g, X(m.x) - g.width / 2, Y(m.y) - g.height / 2); }
  for (const [x, y, r] of seen) { const g = glow(r * ART * 1.25); dc.drawImage(g, X(x) - g.width / 2, Y(y) - g.height / 2); }
  sc.drawImage(dark, 0, 0);
  sc.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c, power] of seen) { const g = glow(r * ART * 0.8, c, power); sc.drawImage(g, X(x) - (g.width >> 1), Y(y) - (g.height >> 1)); }
  sc.globalCompositeOperation = 'source-over';
}

function particles() {
  for (const r of fx.rings) { const k = 1 - r.life / r.max; sc.globalAlpha = 1 - k; ellipse(r.x, r.y, r.r * (0.25 + 0.75 * (1 - (1 - k) ** 3)), r.color, { width: Math.max(1, r.width * (1 - k)) }); }
  for (const p of fx.parts) { sc.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1); sc.fillStyle = p.color; const s = Math.max(1, Math.round(p.size * (0.4 + 0.6 * p.life / p.max))); sc.fillRect(X(p.x) - (s >> 1), Y(p.y) - (s >> 1), s, s); }
  sc.globalAlpha = 1;
  for (const b of fx.bolts) {
    for (const [color, w] of [[b.color || '#3a7bff', 3], ['#ffffff', 1]]) {
      sc.strokeStyle = color; sc.lineWidth = w; sc.beginPath(); sc.moveTo(X(b.x), Y(b.y));
      for (let i = 1; i < 6; i++) sc.lineTo(X(lerp(b.x, b.tx, i / 6)) + Math.sin(i * 7 + view.t * 60) * 6, Y(lerp(b.y, b.ty, i / 6)) + Math.cos(i * 5 + view.t * 60) * 6);
      sc.lineTo(X(b.tx), Y(b.ty)); sc.stroke();
    }
  }
}

/** Fireflies, snow or embers: one cheap layer that tells you where you are. */
function weather() {
  const { land } = state.map, t = view.t;
  for (let i = 0; i < 70; i++) {
    const a = (i * 0.6180339) % 1, b = (i * 0.7548777) % 1, wrap = (v, n) => ((v % n) + n) % n;
    if (land === 0) {
      if (i > 26) break;
      const x = wrap(a * 900 + Math.sin(t * 0.4 + i) * 26 - ox, view.w), y = wrap(b * 700 + Math.cos(t * 0.5 + i * 2) * 18 - oy, view.h), k = Math.sin(t * 1.7 + i * 1.9);
      if (k > 0) { sc.globalAlpha = k * 0.8; sc.fillStyle = '#e6ff8a'; sc.fillRect(x | 0, y | 0, 1 + (k > 0.7), 1 + (k > 0.7)); }
    } else {
      const up = land === 2 ? -1 : 1, v = 16 + b * 26;
      const x = wrap(a * 1300 + Math.sin(t + i) * 10 + t * 9 * up - ox, view.w), y = wrap(b * 900 + t * v * up - oy, view.h);
      sc.globalAlpha = land === 1 ? 0.35 + a * 0.5 : 0.4 + 0.4 * Math.sin(t * 5 + i);
      sc.fillStyle = land === 1 ? '#eaf4ff' : i % 3 ? '#ff9a3c' : '#ffd257'; sc.fillRect(x | 0, y | 0, 1 + (i % 4 === 0), 1 + (i % 4 === 0));
    }
  }
  sc.globalAlpha = 1;
}

/** "Level up!" rises over the wizard and follows, so the boon cards that come next make sense. */
function levelUp(ctx, cv, a, camX, camY) {
  const p = state.player, s = view.scale, age = LEVEL_UP_TIME - state.levelUp, pop = 1 + Math.max(0, 0.18 - age) * 3;
  const size = Math.min(34 * s, cv.width / 7), x = clamp((lerp(p.ox, p.x, a) * ART - camX) * s, size * 2.4, cv.width - size * 2.4);
  const y = Math.max(size * 2.6, (lerp(p.oy, p.y, a) * ART - camY) * s - (84 + Math.min(1, age * 2.5) * 16) * s);
  const line = (str, font, dy, color) => { ctx.font = font; ctx.lineWidth = size / 6; ctx.strokeStyle = '#0e0a1c'; ctx.strokeText(str, x, y + dy); ctx.fillStyle = color; ctx.fillText(str, x, y + dy); };
  ctx.globalAlpha = clamp(Math.min(age * 8, state.levelUp * 5), 0, 1);
  line('Level up!', `${Math.round(size * pop)}px "Jacquard 24", serif`, 0, '#ffd257');
  line(`You reached level ${p.level}`, `${Math.round(size * 0.44)}px "Jersey 15", monospace`, size * 0.55, '#f4eeff');
  ctx.globalAlpha = 1;
}

/** Arrows at the screen edge for the last few monsters, and for the forge between waves. */
function pointers(ctx, cv) {
  if (state.attract || state.mode !== 'play') return;
  const marks = [];
  const boss = state.monsters.find(m => m.boss);
  if (state.wave.phase === 'fight' && (boss || (!state.wave.queue.length && state.monsters.length <= 6))) for (const m of state.monsters) if (m === boss || !boss) marks.push([m.x, m.y, '#ff4f6b']);
  if (state.wave.phase === 'rest' && state.wave.index && !atForge()) marks.push([SHOP_CENTER_X, SHOP_CENTER_Y - 30, '#ffd257']);
  const s = view.scale, pad = 26 * s;
  for (const [wx, wy, color] of marks) {
    const x = (wx * ART - view.x) * s, y = (wy * ART - view.y) * s;
    if (x > 0 && y > 0 && x < cv.width && y < cv.height) continue;
    const a = Math.atan2(y - cv.height / 2, x - cv.width / 2);
    ctx.save(); ctx.translate(clamp(x, pad, cv.width - pad), clamp(y, pad + 40 * view.dpr, cv.height - pad)); ctx.rotate(a);
    ctx.fillStyle = '#0e0a1c'; for (let i = 0; i < 8; i++) ctx.fillRect((i - 5) * s, (i - 8) * s, 2 * s, (17 - i * 2) * s);
    ctx.fillStyle = color; for (let i = 0; i < 6; i++) ctx.fillRect((i - 4) * s, (i - 6) * s, s, (13 - i * 2) * s);
    ctx.restore();
  }
}

export function draw(ctx, cv, dt, a) {
  prepareGround();
  view.t += dt;
  moveCamera(dt, a);
  const jx = fx.shake ? (Math.random() - 0.5) * fx.shake : 0, jy = fx.shake ? (Math.random() - 0.5) * fx.shake : 0;
  const camX = view.x + jx, camY = view.y + jy;
  ox = Math.floor(camX); oy = Math.floor(camY);
  sc.imageSmoothingEnabled = false;
  sc.fillStyle = '#0e1a26'; sc.fillRect(0, 0, view.w, view.h);
  sc.drawImage(ground, -ox, -oy);
  groundMarks();

  const p = state.player, list = [];
  for (const o of state.map.props) list.push([o.y, () => drawProp(o)]);
  for (const o of border) list.push([o.y, () => drawProp(o)]);
  list.push([SHOP_CENTER_Y - 4, () => drawProp({ kind: 'hut', x: SHOP_CENTER_X, y: SHOP_CENTER_Y, variant: 0 })]);
  list.push([SHOP_CENTER_Y + 12, () => drawProp({ kind: 'anvil', x: SHOP_CENTER_X + 74, y: SHOP_CENTER_Y + 14, variant: 0 })]);
  for (const m of state.monsters) list.push([m.y + m.size * 0.42, () => drawMonster(m, a)]);
  for (const c of fx.corpses) list.push([c.m.y + c.m.size * 0.42, () => { const k = c.life / c.max; body(white[c.m.kind], c.m.x, c.m.y + c.m.size / 2, { flip: c.m.dir > 0, squash: (1 - k) * 0.6, alpha: k * (c.m.boss ? 0.5 + 0.5 * Math.sin(view.t * 50) : 0.9) }); }]);
  for (const d of state.drops) list.push([d.y, () => drawDrop(d, a)]);
  list.push([lerp(p.oy, p.y, a), () => drawWizard(a)]);
  list.sort((m, n) => m[0] - n[0]);
  for (const [, paint] of list) paint();
  if (p.wisps && state.mode !== 'over') for (const w of wispPositions(p)) { disc(X(w.x), Y(w.y), 4.4, '#1c4a7a'); disc(X(w.x), Y(w.y), 3.2, '#8fd9ff'); disc(X(w.x), Y(w.y), 1.4, '#ffffff'); }
  drawShots(a);
  lighting(a);
  weather();
  particles();
  if (fx.flash > 0 && !fx.calm) { sc.globalAlpha = fx.flash; sc.fillStyle = '#fff6e0'; sc.fillRect(0, 0, view.w, view.h); sc.globalAlpha = 1; }

  // Whole-number upscale, with the camera's leftover fraction applied so scrolling stays smooth.
  const s = view.scale;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene, Math.round((ox - camX) * s), Math.round((oy - camY) * s), view.w * s, view.h * s);
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (const t of fx.texts) {
    const x = (t.x * ART - camX) * s, y = (t.y * ART - camY) * s, k = t.life / t.max, pop = 1 + Math.max(0, k - 0.85) * 3;
    ctx.globalAlpha = clamp(k * 2.5, 0, 1); ctx.font = `${Math.round(t.size * 1.35 * s * pop)}px "Jersey 15", monospace`;
    ctx.lineWidth = 3 * s; ctx.strokeStyle = '#0e0a1c'; ctx.strokeText(t.str, x, y); ctx.fillStyle = t.color; ctx.fillText(t.str, x, y);
  }
  ctx.globalAlpha = 1;
  if (state.levelUp > 0 && !state.attract) levelUp(ctx, cv, a, camX, camY);
  pointers(ctx, cv);
}
