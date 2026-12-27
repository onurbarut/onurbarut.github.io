"""Bake the source art onto one shared pixel grid (0.8 art px per world unit).

Run from games/wizardic_quest:  python3 tools/bake_sprites.py   (needs Pillow and numpy)
Reads assets/*.png, writes assets/sprites/*.png. The sources are never modified.
"""
from pathlib import Path
import colorsys
import numpy as np
from PIL import Image, ImageEnhance

SRC = Path('assets')
OUT = SRC / 'sprites'
OUTLINE = (14, 10, 28)


def flood_background(a, pockets=()):
    """Mask of near-white pixels connected to the border, so the white beard survives.

    `pockets` lists (x, y) seeds for background enclosed by the figure.
    """
    white = (a[..., :3] > 236).all(-1)
    seen = np.zeros(white.shape, bool)
    seen[0], seen[-1], seen[:, 0], seen[:, -1] = white[0], white[-1], white[:, 0], white[:, -1]
    for x, y in pockets:
        seen[y, x] = white[y, x]
    while True:
        grown = seen.copy()
        grown[1:] |= seen[:-1]; grown[:-1] |= seen[1:]
        grown[:, 1:] |= seen[:, :-1]; grown[:, :-1] |= seen[:, 1:]
        grown &= white
        if (grown == seen).all():
            return seen
        seen = grown


def regrid(a, opaque, cell):
    """Recover pixel art at its native resolution: median colour of each cell's middle."""
    ys, xs = np.where(opaque)
    y0, x0, y1, x1 = ys.min(), xs.min(), ys.max() + 1, xs.max() + 1
    h, w = round((y1 - y0) / cell), round((x1 - x0) / cell)
    out = np.zeros((h, w, 4), np.uint8)
    for j in range(h):
        for i in range(w):
            cy, cx = y0 + (j + .5) * (y1 - y0) / h, x0 + (i + .5) * (x1 - x0) / w
            s = np.s_[int(cy - 2):int(cy + 3), int(cx - 2):int(cx + 3)]
            if opaque[s].mean() > .5:
                out[j, i, :3] = np.median(a[s][..., :3].reshape(-1, 3), axis=0)
                out[j, i, 3] = 255
    return out


def add_outline(a):
    op = a[..., 3] > 0
    ring = np.zeros_like(op)
    ring[1:] |= op[:-1]; ring[:-1] |= op[1:]; ring[:, 1:] |= op[:, :-1]; ring[:, :-1] |= op[:, 1:]
    ring &= ~op
    a[ring] = (*OUTLINE, 255)
    return a


def pixelate(path, size, colors=22, bright=1.35, sat=1.3, contrast=1.12):
    """Painted art: area-downsample the full frame, lift it, limit the palette, outline it."""
    im = Image.open(path).convert('RGBA')
    a = np.array(im).astype(float)
    a[..., :3] *= a[..., 3:] / 255
    pre = [Image.fromarray(a[..., c].astype(np.float32)).resize((size, size), Image.BOX) for c in range(4)]
    a = np.stack([np.array(p) for p in pre], -1)
    al = a[..., 3]
    rgb = np.where(al[..., None] > 0, a[..., :3] / np.maximum(al[..., None], 1) * 255, 0)
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    for enh, k in ((ImageEnhance.Brightness, bright), (ImageEnhance.Color, sat), (ImageEnhance.Contrast, contrast)):
        im = enh(im).enhance(k)
    im = im.quantize(colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    out = np.dstack([np.array(im), np.where(al > 110, 255, 0).astype(np.uint8)])
    out[out[..., 3] == 0] = 0
    return add_outline(out)


def recolor(a, shift, sat=1.0, val=1.0, only=None):
    out = a.copy()
    for j, i in zip(*np.where(a[..., 3] > 0)):
        h, s, v = colorsys.rgb_to_hsv(*(a[j, i, :3] / 255))
        if only and not (only[0] <= h <= only[1]):
            continue
        out[j, i, :3] = [round(255 * c) for c in colorsys.hsv_to_rgb((h + shift) % 1, min(1, s * sat), min(1, v * val))]
    return out


def save(name, a):
    Image.fromarray(a.astype(np.uint8)).save(OUT / f'{name}.png', optimize=True)
    print(name, a.shape[1], 'x', a.shape[0])


OUT.mkdir(exist_ok=True)
wiz = np.array(Image.open(SRC / 'wizard.png').convert('RGBA'))
save('wizard', regrid(wiz, ~flood_background(wiz, [(690, 540), (715, 560), (750, 550)]), 10.75))
ess = np.array(Image.open(SRC / 'essence.png').convert('RGBA'))
save('essence', regrid(ess, ess[..., 3] > 128, 10.72))

goblin = pixelate(SRC / 'monster_lv1.png', 77, bright=1.4, sat=1.6)
save('goblin', goblin)
save('hexer', recolor(goblin, .52, sat=.95, val=1.12, only=(.16, .45)))
howler = pixelate(SRC / 'monster_lv2.png', 78, bright=1.75, sat=1.45)
for ex in (29, 35):  # palette reduction drops the small red eyes, so put them back
    howler[27:30, ex:ex + 2, :3] = (255, 60, 50)
    howler[28, ex, :3] = (255, 214, 150)
save('howler', howler)
save('manticore', pixelate(SRC / 'monster_lv3.png', 80, bright=1.5))
save('boss', recolor(pixelate(SRC / 'monster_lv3.png', 160, colors=30, bright=1.5, sat=1.35), .16, sat=1.05, val=1.08, only=(.5, .9)))


# ---------------------------------------------------------------- wizard variants, bosses and painted-in-code creatures
wiz_px = np.array(Image.open(OUT / 'wizard.png'))
save('wizard_rime', recolor(recolor(wiz_px, -.07, sat=.62, val=1.25, only=(.5, .68)), .42, sat=.6, val=1.1, only=(.09, .17)))
save('wizard_storm', recolor(recolor(wiz_px, .19, sat=.85, val=.95, only=(.5, .68)), .62, sat=.7, val=1.1, only=(.09, .17)))

king = recolor(pixelate(SRC / 'monster_lv1.png', 154, colors=30, bright=1.4, sat=1.6), -.06, sat=1.1, val=1.05, only=(.16, .45))
for x in range(68, 97):                                   # a crown, slightly too big for him
    spike = 7 - abs((x - 68) % 7 - 3) * 2
    for y in range(36 - max(0, spike), 43):
        king[y, x] = (*((255, 236, 150) if y < 37 else (255, 210, 87) if (x + y) % 5 else (201, 120, 47)), 255)
for x in (72, 82, 92):
    king[38:41, x:x + 2] = (255, 79, 107, 255)
save('king', add_outline(king))

alpha = pixelate(SRC / 'monster_lv2.png', 157, colors=30, bright=1.9, sat=.5, contrast=1.2)
m = alpha[..., 3] > 0
grey = alpha[..., :3].astype(float).mean(-1, keepdims=True)
alpha[..., :3] = np.where(m[..., None], np.clip(grey * (.86, 1.02, 1.28) + (8, 12, 26), 0, 255), 0).astype(np.uint8)
for ex in (59, 71):
    alpha[55:59, ex:ex + 4, :3] = (110, 235, 255); alpha[56:58, ex + 1:ex + 3, :3] = (255, 255, 255)
save('alpha', add_outline(alpha))


def hx(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


BAYER = np.array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]).reshape(4, 4) / 16


def tone(ramp, t, x, y):
    f = min(.999, max(0, t)) * (len(ramp) - 1)
    i = int(f)
    return hx(ramp[min(len(ramp) - 1, i + (f - i > BAYER[y % 4, x % 4]))])


def draw(n, fn):
    a = np.zeros((n, n, 4), np.uint8)
    for y in range(n):
        for x in range(n):
            c = fn(x, y)
            if c:
                a[y, x] = (*c, 255)
    return add_outline(a)


rng = np.random.default_rng(7)


def slime(n):
    k = n / 77
    ramp = ['#3c5a1c', '#6d8f22', '#a5c93a', '#d9f06a', '#fbffc0']

    def fn(x, y):
        dx, dy = (x / k - 38) / 29, (y / k - 71) / 40
        if dy > 0 or dx * dx * (1 + .25 * -dy) + dy * dy > 1:
            return None
        X, Y = x / k, y / k
        for ex in (29, 48):
            if (X - ex) ** 2 + ((Y - 50) / 1.3) ** 2 < 17:
                return (255, 255, 255) if (X - ex + 1.5) ** 2 + (Y - 48) ** 2 < 2.6 else hx('#1b1230')
        if 33 < X < 44 and 59 < Y < 61 + (1 - ((X - 38.5) / 6) ** 2) * 3:
            return hx('#3c5a1c')
        if ((X - 24) / 6) ** 2 + ((Y - 39) / 3.5) ** 2 < 1:
            return hx('#fbffc0')
        core = max(0, 1 - ((X - 40) ** 2 + (Y - 58) ** 2) / 300)
        return tone(ramp, .5 - dx * .28 - (dy + .5) * .5 + core * .16, x, y)
    return draw(n, fn)


save('slime', slime(77))
save('slimelet', slime(46))

rag = rng.random(40)


def wraith(x, y):
    dx = x - 39
    hood = (dx / 15) ** 2 + ((y - 22) / 17) ** 2
    if hood < 1:
        face = (dx / 9) ** 2 + ((y - 25) / 11) ** 2
        if face < 1:
            for ex in (-4, 4):
                if abs(dx - ex) < 2 and abs(y - 24) < 1.6:
                    return (232, 255, 255) if abs(dx - ex) < 1 else hx('#5fe0ff')
            return hx('#120c22')
        return tone(['#2b2350', '#46397a', '#6a5aa8', '#9c8fd6'], .6 - dx * .025 - (y - 22) * .02, x, y)
    half = 11 + (y - 30) * .34
    if 28 < y < 73 - rag[int(x) // 3] * 17 and abs(dx) < half:
        fold = np.sin(x * .8 + y * .06) * .16
        return tone(['#1d1738', '#33295f', '#51448a', '#7a6cbd'], .62 - dx * .018 - (y - 30) * .011 + fold, x, y)
    for side in (-1, 1):
        t = (dx * side - 11) / 19
        if 0 < t < 1 and abs(y - (39 + t * 9)) < 5.5 - t * 1.5:
            return tone(['#33295f', '#51448a', '#7a6cbd'], .8 - t * .5, x, y)
        if 1 <= t < 1.42 and any(abs(y - (48 + c * 4 + (t - 1) * 9)) < 1 for c in (-1, 0, 1)):
            return hx('#bdf3ff')
    return None


save('wraith', draw(78, wraith))

SHARDS = [(39, 72, 12, 62, 0), (25, 73, 8, 40, -.28), (54, 73, 8, 44, .26), (15, 73, 5, 22, -.5), (64, 73, 5, 25, .46)]


def idol(x, y):
    for cx, base, w, h, lean in SHARDS:
        up = base - y
        if up < 0 or up > h:
            continue
        dx = x - (cx + lean * up)
        half = w * min(1, (h - up) / (h * .3), .7 + up / h)
        if abs(dx) > half:
            continue
        if cx == 39 and abs(dx) + abs(up - 30) * .7 < 6:
            return (255, 255, 255) if abs(dx) + abs(up - 30) * .7 < 3 else hx('#ff7ac0')
        if abs(dx - half * .15) < .6:
            return hx('#effcff')
        return tone(['#1f3f7a', '#3672b8', '#5fb4e6', '#a6e8ff', '#effcff'], (.72 if dx < half * .15 else .32) + (up / h - .5) * .3, x, y)
    return None


save('idol', draw(77, idol))

cells = rng.random((16, 2)) * (52, 46) + (13, 22)


def cinder(x, y):
    dx, dy = (x - 38) / 23, (y - 45) / 21
    for side in (-1, 1):
        hx_ = (x - 38) * side - 12
        if 0 <= hx_ < 9 and abs(y - (27 - hx_ * 1.6)) < 4.4 - hx_ * .4:
            return tone(['#8a5a3c', '#d8a868', '#fff0c0'], hx_ / 9, x, y)
        if 5 < (x - 38) * side < 15 and 63 < y < 73:
            return hx('#2a1a22') if y < 70 else hx('#573642')
    if dx * dx + dy * dy > 1:
        return None
    for ex in (30, 46):
        if abs(x - ex) + abs(y - 41) * 1.2 < 5.4:
            return (255, 255, 230) if abs(x - ex) + abs(y - 41) < 3 else hx('#ffd257')
    if abs(x - 38) < 11 and 0 < y - 51 + abs(((x + 2) % 6) - 3) * .9 < 5:
        return hx('#ffd257')
    d = np.sort(np.hypot(cells[:, 0] - x, cells[:, 1] - y))
    face = abs(x - 38) < 15 and 34 < y < 57
    if d[1] - d[0] < 1.7 and not face:
        return tone(['#c9502f', '#ff9a3c', '#ffd257'], .9 - dy * .3 - .4 * (dx * dx + dy * dy), x, y)
    return tone(['#1c1220', '#33212f', '#54343f', '#7a4a4c'], .6 - dx * .3 - dy * .35, x, y)


save('cinder', draw(77, cinder))
