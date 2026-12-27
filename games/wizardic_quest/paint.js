// paint.js: scenery drawn in code, one art pixel at a time, to sit beside the baked sprites.
import { WORLD_W, WORLD_H, ART, SHOP_CENTER_X, SHOP_CENTER_Y } from './constants.js';
import { makeRng, clamp } from './utils.js';

const INK = [14, 10, 28];
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = list => list.map(hex);
const THEMES = [
  { grass: ['#13222f', '#182c3a', '#1e3745', '#274653', '#335a62'], earth: ['#2b2636', '#363043', '#433a4f', '#52475c'], stone: ['#262b3d', '#343b51', '#444d67', '#57617e', '#707b98'],
    leaf: ['#0f2a30', '#15403f', '#1d5a4e', '#2c7a5f', '#4c9f75'], bark: ['#2a1c2c', '#40293a', '#5a3b48', '#7a5358'], blade: ['#2f5560', '#3d6b6b'], bloom: ['#b9a7ff', '#ff9ec4', '#8fd9ff', '#ffe08a'] },
  { grass: ['#2c3a58', '#3a4c6e', '#4c6186', '#637ba0', '#8199ba'], earth: ['#2a3048', '#38405c', '#495273', '#5e688a'], stone: ['#232a40', '#313a56', '#434f70', '#5a688c', '#8192b4'],
    leaf: ['#1c3446', '#2f5166', '#6f8fb0', '#b4cbe2', '#eef6ff'], bark: ['#231c30', '#372c42', '#4f4058', '#6d5c72'], blade: ['#7c93b4', '#96abc8'], bloom: ['#cfe6ff', '#ffffff'] },
  { grass: ['#1d1519', '#291c20', '#372529', '#4a3031', '#613d38'], earth: ['#2a1a1a', '#3a2320', '#4f2f28', '#683f32'], stone: ['#1f1a24', '#2d2631', '#3f3540', '#554751', '#735f66'],
    leaf: ['#171218', '#251a20', '#38252a', '#5a3431', '#a3482f'], bark: ['#150f14', '#221820', '#33242b', '#4a3438'], blade: ['#5a3a34', '#7a4a3a'], bloom: ['#ff9a3c', '#c9502f'] },
];
const ICE = ramp(['#2f6a9c', '#4f93c4', '#86c4e6', '#c8efff']), LAVA = ramp(['#8a2a22', '#d8502a', '#ff9a3c', '#ffe08a']);
let GRASS, EARTH, STONE, LEAF, BARK, theme;
function setTheme(land) {
  theme = THEMES[land];
  [GRASS, EARTH, STONE, LEAF, BARK] = [theme.grass, theme.earth, theme.stone, theme.leaf, theme.bark].map(ramp);
}
const ROOF = ramp(['#2c1d47', '#3f2a63', '#563a82', '#7250a5']);
const WOOD = ramp(['#3a2430', '#573642', '#7a4e4c', '#a06f58']);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

export function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const top = hash(xi, yi, s) * (1 - a) + hash(xi + 1, yi, s) * a;
  const bot = hash(xi, yi + 1, s) * (1 - a) + hash(xi + 1, yi + 1, s) * a;
  return top * (1 - b) + bot * b;
}
/** Pick from a ramp by brightness 0..1, dithering between neighbours. */
function shade(colors, t, x, y, soft = 1) {
  const f = clamp(t, 0, 0.999) * colors.length - 0.5;
  const i = Math.floor(f);
  return colors[clamp(f - i > 0.5 + (bayer(x, y) - 0.5) * soft ? i + 1 : i, 0, colors.length - 1)];
}

/** Build a sprite from a per-pixel function, then ink its outline. */
function sprite(w, h, fn, outline = true) {
  const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const col = fn(x, y);
    if (col) { const i = (y * w + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; }
  }
  if (outline) {
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] === 255;
    const ring = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) ring.push((y * w + x) * 4);
    }
    for (const i of ring) { d[i] = INK[0]; d[i + 1] = INK[1]; d[i + 2] = INK[2]; d[i + 3] = 255; }
  }
  g.putImageData(im, 0, 0);
  return c;
}

function conifer(v) {
  const w = 58, h = 88, cx = 29, tiers = 4 + (v % 2);
  return sprite(w, h, (x, y) => {
    for (let i = 0; i < tiers; i++) {                       // upper tiers overlap lower ones
      const top = 3 + i * (62 / tiers) * 0.88, tall = 25 + i * 3, k = (y - top) / tall;
      if (k < 0 || k > 1) continue;
      const jag = (hash(x >> 1, i, v) * 6 + Math.sin(x * 0.9 + i + v) * 2) * k;
      if (y > top + tall - 5 + jag - Math.abs(x - cx) * 0.16) continue;
      const half = 2 + (9 + i * 4.4) * k + (hash(y >> 1, i, v + 9) - 0.5) * 3;
      const dx = (x - cx - (hash(v, 3) - 0.5) * 3) / half;
      if (Math.abs(dx) > 1) continue;
      return shade(LEAF, 0.62 - dx * 0.34 - k * 0.42 + (noise(x / 3, y / 2.4, v) - 0.5) * 0.5, x, y);
    }
    if (y > 62 && y < 86 && Math.abs(x - cx) < 4 + (y > 82 ? y - 82 : 0)) return shade(BARK, 0.6 - (x - cx) * 0.09, x, y);
    return null;
  });
}

function rock(v) {
  const w = 74, h = 50, pts = Array.from({ length: 9 }, (_, i) => [hash(i, v, 1) * w, hash(i, v, 2) * h, hash(i, v, 3)]);
  return sprite(w, h, (x, y) => {
    const dx = (x - 37) / 34, dy = (y - 29) / (y < 29 ? 26 : 18), r = dx * dx + dy * dy + (noise(x / 7, y / 7, v) - 0.5) * 0.3;
    if (r > 1) return null;
    let near = 1e9, tone = 0;
    for (const p of pts) { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < near) { near = q; tone = p[2]; } }
    if (y < 20 + noise(x / 5, 0, v) * 9 && noise(x / 6, y / 5, v + 4) > 0.42) return shade(LEAF, 0.5 - dx * 0.25 - dy * 0.18, x, y);
    return shade(STONE, 0.42 - dx * 0.24 - dy * 0.32 + (tone - 0.5) * 0.34, x, y, 0.6);
  });
}

function pillar(v) {
  const w = 40, h = 78, cx = 20, top = 8 + hash(v, 1) * 18;
  return sprite(w, h, (x, y) => {
    const dx = x - cx;
    if (y >= 66 && y < 76 && Math.abs(dx) < 17) return shade(STONE, (y < 69 ? 0.78 : 0.4) - dx * 0.014, x, y, 0.6);
    if (y >= 60 && y < 66 && Math.abs(dx) < 14) return shade(STONE, (y < 62 ? 0.7 : 0.45) - dx * 0.016, x, y, 0.6);
    if (y < top + noise(x / 4, v, 6) * 13 || y >= 60 || Math.abs(dx) > 11) return null;
    if (noise(x / 5, y / 9, v + 7) > 0.8) return STONE[0];
    if (dx > 2 && noise(x / 4, y / 6, v + 2) > 0.66) return shade(LEAF, 0.5 - dx * 0.02, x, y);
    return shade(STONE, 0.6 - dx * 0.034 - (((x + 40) % 5) === 0 ? 0.24 : 0), x, y, 0.7);
  });
}

function grave(v) {
  const cross = v % 2;
  return sprite(40, 48, (x, y) => {
    const dx = x - 20;
    if (y > 40 && y < 46 && Math.abs(dx) < 15 - (y < 42 ? 3 : 0)) return shade(LEAF, 0.75 - dx * 0.02, x, y);
    if (cross) {
      if (y > 5 && y <= 41 && Math.abs(dx) < 4) return shade(STONE, 0.66 - dx * 0.07, x, y, 0.6);
      return y > 13 && y < 21 && Math.abs(dx) < 13 ? shade(STONE, 0.66 - dx * 0.02 - (y > 18 ? 0.2 : 0), x, y, 0.6) : null;
    }
    if (y > 41 || Math.abs(dx) > 11 || y < 18 - Math.sqrt(Math.max(0, 121 - dx * dx))) return null;
    if ((y === 20 || y === 25 || y === 30) && Math.abs(dx) < 7 - (y % 3)) return STONE[0];
    return shade(STONE, 0.7 - dx * 0.028 - (noise(x / 3, y / 3, v) > 0.72 ? 0.25 : 0), x, y, 0.7);
  });
}

function stump(v) {
  return sprite(46, 34, (x, y) => {
    const dx = (x - 23) / 17, e = dx * dx + ((y - 11) / 7) ** 2;
    if (e < 1) return shade(WOOD, 0.95 - (Math.floor(Math.sqrt(e) * 5 + noise(x / 4, y / 4, v) * 0.6) % 2) * 0.3, x, y, 0.3);
    const flare = y > 24 ? (y - 24) * 0.05 + (hash(x >> 2, v) > 0.5 ? 0.12 : 0) : 0;
    if (y > 10 && y < 32 && Math.abs(dx) < 1 + flare) return shade(BARK, 0.55 - dx * 0.35 - (hash(x >> 1, v, 5) > 0.7 ? 0.25 : 0), x, y);
    return null;
  });
}

function brazier() {
  return sprite(30, 36, (x, y) => {
    const dx = x - 15;
    if (y > 12 && y < 16 && Math.abs(dx) < 12) return shade(STONE, 0.9 - dx * 0.02, x, y, 0.5);
    if (y >= 16 && y < 23 && Math.abs(dx) < 11 - (y - 16) * 1.1) return shade(STONE, 0.5 - dx * 0.03, x, y, 0.5);
    if (y >= 23 && y < 30 && Math.abs(dx) < 3) return shade(STONE, 0.55 - dx * 0.1, x, y, 0.5);
    if (y >= 30 && y < 34 && Math.abs(dx) < 8) return shade(STONE, 0.6 - dx * 0.03, x, y, 0.5);
    return null;
  });
}

function hut() {
  const w = 152, h = 134, cx = 76, eave = 66, base = 128;
  const GLOW = ramp(['#7c2a2c', '#c9502f', '#ff9a3c', '#ffd257', '#fff2b0']);
  return sprite(w, h, (x, y) => {
    const dx = x - cx, ax = Math.abs(dx);
    if (dx > 28 && dx < 42 && y > 4 && y < 44) {                            // chimney
      if (y < 9) return shade(STONE, 0.8, x, y);
      return ((y % 6) === 0 || ((x + (Math.floor(y / 6) % 2) * 4) % 8) === 0) ? STONE[0] : shade(STONE, 0.62 - (dx - 35) * 0.04, x, y);
    }
    const roof = 14 + (y - 14) * 1.12;                                      // sagging witch-hat roof
    if (y >= 14 && y < eave + 4 + Math.sin(x * 0.7) * 1.5 && ax < roof * (0.86 + 0.14 * ((y - 14) / 52)) + 2) {
      const row = Math.floor(y / 6), seam = (x + row * 5) % 10 === 0 || y % 6 === 5;
      return shade(ROOF, 0.66 - dx * 0.0052 - (seam ? 0.36 : 0) + (hash(Math.floor((x + row * 5) / 10), row) - 0.5) * 0.22, x, y, 0.7);
    }
    if (y < eave || y > base || ax > 60) return null;
    const door = y > 88 - Math.sqrt(Math.max(0, 1 - (dx / 17) ** 2)) * 12 && ax < 17;
    if (door) {                                                              // the furnace mouth
      if (ax > 14 || y < 90 - Math.sqrt(Math.max(0, 1 - (dx / 14) ** 2)) * 12) return STONE[4];
      return shade(GLOW, 0.15 + (y - 74) / 58 - ax * 0.012 + (noise(x / 4, y / 4, 3) - 0.5) * 0.4, x, y);
    }
    const wx = ax - 40;
    if (Math.abs(wx) < 9 && y > 82 && y < 101) {                             // windows
      if (Math.abs(wx) > 6 || y < 85 || y > 98 || Math.abs(wx) < 1 || y === 91) return WOOD[0];
      return shade(GLOW, 0.62 - (y - 85) * 0.012, x, y);
    }
    if (y < eave + 9) return shade(WOOD, 0.35 - (y - eave) * 0.01, x, y);
    if (ax > 55 || (ax > 22 && ax < 26)) return shade(WOOD, 0.62 - dx * 0.002, x, y, 0.6);
    const row = Math.floor(y / 7), off = (row % 2) * 6;
    if (y % 7 === 0 || (x + off) % 12 === 0) return STONE[0];
    return shade(STONE, 0.5 - dx * 0.002 - (y > 118 ? 0.12 : 0) + (hash(Math.floor((x + off) / 12), row, 2) - 0.5) * 0.3, x, y, 0.6);
  });
}

function anvil() {
  return sprite(34, 28, (x, y) => {
    if (y > 5 && y < 9 && x > 3 && x < 30) return STONE[4];
    if (y >= 9 && y < 13 && x > 9 && x < 28) return STONE[3];
    if (y >= 13 && y < 17 && x > 14 && x < 23) return STONE[2];
    if (y >= 17 && y < 26 && x > 8 && x < 29) return shade(WOOD, 0.6 - (x - 18) * 0.02 - (y === 21 ? 0.3 : 0), x, y);
    return null;
  });
}

export function paintScenery(land = 0) {
  setTheme(land);
  const each = f => [0, 1, 2, 3].map(f);
  return {
    tree: each(conifer), rock: each(rock), pillar: each(pillar), stump: each(stump), grave: each(grave),
    brazier: [brazier()], hut: [hut()], anvil: [anvil()],
  };
}

/** The whole clearing as one bitmap: grass, the path from the forge, and the rune plaza. */
export function paintGround(seed, map) {
  setTheme(map.land);
  const POOL = map.land === 1 ? ICE : LAVA;
  const W = WORLD_W * ART, H = WORLD_H * ART, c = canvas(W, H), g = c.getContext('2d');
  const im = g.createImageData(W, H), d = im.data, s = seed % 9973;
  const cx = W / 2, cy = H / 2, fx = SHOP_CENTER_X * ART, fy = SHOP_CENTER_Y * ART;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const broad = noise(x / 90, y / 70, s), fine = noise(x / 11, y / 8, s + 1);
    let col = shade(GRASS, 0.12 + broad * 0.5 + fine * 0.26, x, y, 0.9);
    const px = (x - cx) / 176, py = (y - cy) / 134, r = Math.hypot(px, py) + (noise(x / 13, y / 13, s + 2) - 0.5) * 0.13;
    const wander = Math.sin(y / 34) * 9 + (noise(x / 16, y / 16, s + 3) - 0.5) * 22;
    const lane = Math.abs(x - fx - wander);
    if (y > fy - 10 && y < cy && lane < 21) col = shade(EARTH, 0.72 - lane / 30 + (fine - 0.5) * 0.6, x, y);
    if (r < 1) {
      const rad = Math.hypot(px, py), ring = Math.floor(rad * 6.2), count = Math.max(1, ring * 7);
      const ang = (Math.atan2(py, px) / (Math.PI * 2) + 1.5 + ring * 0.137) * count, slab = Math.floor(ang);
      const edge = (rad * 6.2) % 1 < 0.13 || (ang % 1) * (rad * 6.2) / count * 14 < 0.32 * 1.5;
      const worn = hash(slab, ring, s) < 0.05 + rad * 0.13;
      if (!worn) col = edge ? STONE[0] : shade(STONE, 0.36 + (hash(slab, ring, s + 5) - 0.5) * 0.22 + (fine - 0.5) * 0.22 - rad * 0.06, x, y, 0.8);
      else col = shade(EARTH, 0.4 + fine * 0.3, x, y);
    }
    for (const p of map.pools) {
      const ex = (x / ART - p.x) / p.rx, ey = (y / ART - p.y) / p.ry;
      if (Math.abs(ex) > 1.2 || Math.abs(ey) > 1.2) continue;
      const q = ex * ex + ey * ey + (noise(x / 9, y / 7, s + 6) - 0.5) * 0.34;
      if (q > 1) continue;
      if (q > 0.88) col = map.land === 1 ? hex('#dff4ff') : hex('#2a1216');
      else if (map.land === 1) col = Math.abs(noise(x / 13, y / 10, s + 8) - 0.5) < 0.022 ? hex('#f4fdff') : shade(POOL, 0.35 + fine * 0.4 - ey * 0.2, x, y);
      else col = shade(POOL, 0.2 + Math.abs(noise(x / 10, y / 7, s + 9) - 0.5) * 2 + (1 - q) * 0.25, x, y);
      break;
    }
    const i = (y * W + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);

  const rng = makeRng(seed ^ 0x5eed);
  const dot = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); };
  for (let i = 0; i < 2600; i++) {
    const x = rng.range(4, W - 4), y = rng.range(4, H - 4);
    if (Math.hypot((x - cx) / 184, (y - cy) / 142) < 1 || (Math.abs(x - fx) < 26 && y > fy && y < cy)) continue;
    if (map.pools.some(p => ((x / ART - p.x) / p.rx) ** 2 + ((y / ART - p.y) / p.ry) ** 2 < 1.3)) continue;
    const k = rng.next();
    if (k < 0.8) {                                                         // grass blades
      const col = theme.blade[k < 0.35 ? 0 : 1];
      dot(x, y - 2, col, 1, 3); dot(x - 2, y - 1, col, 1, 2); dot(x + 2, y - 1, col, 1, 2);
      dot(x - 1, y + 1, theme.grass[0], 4, 1);
    } else if (k < 0.93) {                                                 // night flowers
      const col = rng.pick(theme.bloom);
      dot(x, y, theme.blade[0], 1, 3); dot(x - 1, y - 1, col, 3, 1); dot(x, y - 2, col, 1, 3); dot(x, y - 1, '#fff6d8');
    } else {                                                               // pebbles
      dot(x, y, theme.stone[3], 3, 1); dot(x - 1, y + 1, theme.stone[2], 5, 1); dot(x - 1, y + 2, theme.grass[0], 5, 1);
    }
  }
  return c;
}

const glowCache = new Map();
/** A soft disc quantised into dithered bands, so light falls in pixels too. */
export function glow(radius, color = '#ffffff', power = 1) {
  const r = Math.max(4, Math.round(radius / 4) * 4), key = `${r}|${color}|${power}`;
  let c = glowCache.get(key);
  if (c) return c;
  c = canvas(r * 2, r * 2);
  const g = c.getContext('2d'), im = g.createImageData(r * 2, r * 2), [cr, cg, cb] = hex(color);
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const t = 1 - Math.hypot(x - r + 0.5, y - r + 0.5) / r;
    if (t <= 0) continue;
    const bands = 7, f = t * t * (3 - 2 * t) * bands, a = Math.floor(f + bayer(x, y)) / bands;
    const i = (y * r * 2 + x) * 4; im.data[i] = cr; im.data[i + 1] = cg; im.data[i + 2] = cb; im.data[i + 3] = clamp(a * power, 0, 1) * 255;
  }
  g.putImageData(im, 0, 0);
  glowCache.set(key, c);
  return c;
}

/** Flat-coloured copy of a sprite, for hit flashes and status tints. */
export function silhouette(img, color) {
  const c = canvas(img.width, img.height), g = c.getContext('2d');
  g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
/** One pixel larger on every side: drawn behind an elite as its aura. */
export function aura(img, color) {
  const s = silhouette(img, color), c = canvas(img.width + 4, img.height + 4), g = c.getContext('2d');
  for (const [x, y] of [[0, 2], [4, 2], [2, 0], [2, 4], [1, 1], [3, 1], [1, 3], [3, 3]]) g.drawImage(s, x, y);
  return c;
}
