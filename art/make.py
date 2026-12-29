"""Makes the big pictures of the game from art we already have, and paints the backdrops: python make.py
Dragons are cut from dragon-sweeper/art/source, mages come from magic-sweeper. Needs Pillow, numpy and opencv."""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "frontend" / "public"
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "dragon-sweeper" / "art"))
from paint import key  # noqa: E402

# Where each mage's face is, in shares of the picture.
HEAD = {"fire": (0.47, 0.31), "water": (0.49, 0.27), "earth": (0.50, 0.25), "wind": (0.46, 0.31), "light": (0.43, 0.32), "dark": (0.54, 0.31)}
KINDS = ["fire", "water", "earth", "wind", "light", "dark"]


def dragons():
    for k in KINDS:
        im = Image.open(ROOT / f"dragon-sweeper/art/source/{k}-adult-moods.jpeg").convert("RGB")
        a = key(im)
        h, w = a.shape[:2]
        _, lab, st, cen = cv2.connectedComponentsWithStats((a[..., 3] > 40).astype(np.uint8), connectivity=8)
        first = min((i for i in range(1, len(st)) if st[i][4] > 20000), key=lambda i: cen[i][0] / w + 4 * (cen[i][1] > h / 2))
        x, y, bw, bh = st[first][:4]
        keep = np.zeros(len(st), np.uint8)
        for i in range(1, len(st)):  # with the sparks around it
            keep[i] = i == first or (st[i][4] > 12 and st[i][4] < 9000 and x - 20 < cen[i][0] < x + bw + 6 and y - 20 < cen[i][1] < y + bh + 10)
        a[..., 3] = np.where(cv2.dilate(keep[lab], np.ones((5, 5))) > 0, a[..., 3], 0)
        p = 12
        c = Image.fromarray(a[max(0, y - p) : y + bh + p, max(0, x - p) : x + bw + p])
        c.save(OUT / "splash" / f"{k}-dragon.webp", quality=88, method=6)
        print(k, c.size)


# The four who fight with new weapons, painted for this game: <element>-arms is the big picture, <element>-poses the attack.
# For each: the middle of the face, the grid of the pose sheet, which pose each of the 16 frames shows, and the one of being hit.
ARMS = {
    "fire": ((0.49, 0.35), 4, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 14, 15, 15], 12),
    "earth": ((0.60, 0.33), 4, [0, 1, 2, 2, 4, 4, 6, 6, 8, 9, 9, 10, 10, 11, 14, 0], 12),
    "wind": ((0.53, 0.30), 4, [0, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 10, 11, 13, 14, 0], 12),
    "dark": ((0.46, 0.33), 4, [1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 13, 14, 1], 12),
}


def body(path):
    """The largest thing in a picture, cut out, with what floats close to it."""
    a = key(Image.open(path))
    n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 40).astype(np.uint8), connectivity=8)
    keep = np.array([0] + [st[i][4] > 60 for i in range(1, n)], np.uint8)
    a[..., 3] = np.where(cv2.dilate(keep[lab], np.ones((5, 5))) > 0, a[..., 3], 0)
    im = Image.fromarray(a)
    return im.crop(im.getchannel("A").point(lambda v: 255 * (v > 20)).getbbox())


def poses(path, grid):
    """Every pose of a sheet alone in a cell, feet and size as painted."""
    a = key(Image.open(path))
    if path.name.startswith("dark"):  # the thin light of his cuts goes grey on green
        thin = (a[..., 3] > 0) & (a[..., 3] < 235) & (a[..., :3].max(-1) > 90)
        a[..., 1][thin] = np.minimum(a[..., 1][thin], a[..., 2][thin] * 0.62)
        a[..., 0][thin] = np.maximum(a[..., 0][thin], a[..., 2][thin] * 0.8)
    n, lab, st, cen = cv2.connectedComponentsWithStats((a[..., 3] > 40).astype(np.uint8), connectivity=8)
    c = a.shape[0] / grid
    big = sorted(range(1, n), key=lambda i: -st[i][4])[: grid * grid]
    big.sort(key=lambda i: (int(cen[i][1] / c), cen[i][0]))
    # a spark belongs to the pose whose box is nearest
    gap = lambda i, b: max(st[b][0] - cen[i][0], cen[i][0] - st[b][0] - st[b][2], 0) + max(st[b][1] - cen[i][1], cen[i][1] - st[b][1] - st[b][3], 0)
    whose = np.full(n, -1)
    for i in range(1, n):
        if st[i][4] > 8:
            whose[i] = min(range(len(big)), key=lambda q: gap(i, big[q]))
    out = []
    for q in range(len(big)):
        m = cv2.dilate((whose[lab] == q).astype(np.uint8), np.ones((3, 3)))
        f = a.copy()
        f[..., 3] = np.where(m > 0, f[..., 3], 0)
        p = Image.fromarray(np.pad(f, ((200, 200), (200, 200), (0, 0))))
        x, y = q % grid * c + 200, q // grid * c + 200
        out.append(p.crop((round(x - c / 4), round(y - c / 4), round(x + c * 1.25), round(y + c * 1.25))))
    return out


def arms(k):
    """The pose sheet, the face and the big picture of a mage with a weapon."""
    (fx, fy), grid, order, hit = ARMS[k]
    im = body(HERE / "source" / f"{k}-arms.png")
    im = im.resize((round(im.width * 900 / im.height), 900), Image.LANCZOS) if im.height > im.width else im.resize((900, round(im.height * 900 / im.width)), Image.LANCZOS)
    cell = poses(HERE / "source" / f"{k}-poses.png", grid)
    box = [f.getchannel("A").point(lambda v: 255 * (v > 60)).getbbox() for f in cell]
    s = 226 / (box[0][3] - box[0][1])  # as tall as the others stand
    sheet = Image.new("RGBA", (1200, 1200))
    for n, i in enumerate([*order, hit]):
        f, b = cell[i], box[i]
        f = f.crop(f.getbbox())
        x0, y0 = cell[i].getbbox()[:2]
        f = f.resize((round(f.width * s), round(f.height * s)), Image.LANCZOS)
        spot = Image.new("RGBA", (300, 300))
        mid = cell[i].width / 2
        spot.paste(f, (round(150 + (x0 - mid) * s), round(271 - (b[3] - y0) * s)), f)
        if n == 16:
            spot.save(OUT / "heroes" / f"{k}-arms-hurt.webp", quality=88, method=6)
        else:
            sheet.paste(spot, (n % 4 * 300, n // 4 * 300))
    sheet.save(OUT / "heroes" / f"{k}-arms-skill.webp", quality=88, method=6)
    x, y = fx * im.width, fy * im.height
    im.crop((round(x - 205), round(y - 235), round(x + 205), round(y + 175))).resize((192, 192), Image.LANCZOS).save(OUT / "heroes" / f"{k}-arms-face.webp", quality=88, method=6)
    return im, (fx, fy)


def mages():
    for k in KINDS:
        if k in ARMS:
            im, (x, y) = arms(k)
        else:
            im, (x, y) = Image.open(ROOT / f"magic-sweeper/frontend/public/heroes/{k}.webp").convert("RGBA"), HEAD[k]
        name = k + ("-arms" if k in ARMS else "")
        im.save(OUT / "splash" / f"{name}-mage.webp", quality=88, method=6)
        x, y, w, h = x * im.width, y * im.height, 400, 520
        im.crop((round(x - w / 2), round(y - 215), round(x + w / 2), round(y - 215 + h))).resize((240, 312), Image.LANCZOS).save(OUT / "splash" / f"{name}-card.webp", quality=86, method=6)


# Where something of the boss shines, by pose: boxes on the painting.
GLOW = {
    "stand": [(150, 530, 345, 680), (415, 30, 720, 330)],
    "roar": [(385, 120, 700, 420), (1010, 325, 1200, 450)],
    "down": [(200, 370, 480, 560), (940, 600, 1140, 720)],
}


def boss():
    """The rainbow dragon, painted on plain grey: only the grey that hangs together in large pieces is taken away."""
    for k in ["stand", "roar", "down"]:
        a = np.asarray(Image.open(HERE / "source" / f"boss-{k}.png").convert("RGB")).astype(np.float32)
        a0 = a.copy()
        back = np.median(a[:12].reshape(-1, 3), 0)
        off = np.abs(a - back).max(-1)
        plain = np.ptp(a, axis=-1) < 14
        grey = (off < 13) | (plain & (off < 42) & (a.mean(-1) < back.mean()) & (k == "down"))  # it lies on a soft shadow
        grey = cv2.morphologyEx(grey.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
        n, lab, st, _ = cv2.connectedComponentsWithStats(grey, connectivity=4)
        out = np.isin(lab, [i for i in range(1, n) if st[i][4] > 260])
        n, lab, st, _ = cv2.connectedComponentsWithStats((~out).astype(np.uint8), connectivity=8)
        solid = np.isin(lab, [i for i in range(1, n) if st[i][4] > 400]).astype(np.uint8)
        smooth = (cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1.6) > 0.56).astype(np.float32)
        al = cv2.GaussianBlur(smooth, (0, 0), 0.8)
        rim = (al > 0) & (al < 0.98)
        a[rim] = np.clip((a[rim] - (1 - al[rim])[:, None] * back) / np.maximum(al[rim], 0.4)[:, None], 0, 255)
        # the light round its crystals and horns melts into the air; the dark outline keeps it out of the body
        tint = np.ptp(a0, axis=-1)
        soft = (off < 80) & (a0.mean(-1) > back.mean() - 6)
        box = np.zeros(out.shape, bool)
        for x0, y0, x1, y1 in GLOW[k]:
            box[y0:y1, x0:x1] = True
        n, lab, st, _ = cv2.connectedComponentsWithStats((out | (soft & box)).astype(np.uint8), connectivity=4)
        halo = np.isin(lab, np.unique(lab[out])) & ~out & box
        lit = np.clip((off + tint - 14) / 150, 0, 0.6)
        a[halo] = np.clip(back + (a0[halo] - back) / np.maximum(lit[halo], 0.25)[:, None], 0, 255)
        al = np.where(halo, lit, al)
        im = Image.fromarray(np.dstack([a, al * 255]).astype(np.uint8))
        # all three on the same sheet, so that nothing jumps when one follows the other
        im.crop((20, 40, 1324, 756)).resize((1040, round(716 * 1040 / 1304)), Image.LANCZOS).save(OUT / "splash" / f"boss-{k}.webp", quality=88, method=6)


R = np.random.default_rng(11)


def noise(h, w, power=2.0, sx=1.0):
    """Cloudy noise from 0 to 1."""
    fy, fx = np.fft.fftfreq(h)[:, None] * h, np.fft.rfftfreq(w)[None] * w * sx
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    n = np.fft.irfft2(np.fft.rfft2(R.standard_normal((h, w))) / f ** (power / 2 + 0.5), (h, w))
    lo, hi = np.percentile(n, [1, 99])
    return np.clip((n - lo) / (hi - lo), 0, 1)


def mix(a, b, t):
    return a + (np.asarray(b, float) - a) * t[..., None]


def ridge(w, rough, seed):
    r = np.random.default_rng(seed)
    x, y = np.arange(w) / w, np.zeros(w)
    amp, f = 1.0, 2.2
    for _ in range(9):
        p = np.interp(x * f, np.arange(int(f) + 3), r.random(int(f) + 3))
        y += amp * (1 - np.abs(2 * p - 1))
        amp *= rough
        f *= 2.03
    return (y - y.min()) / (y.max() - y.min())


def scene():
    """A valley of dark peaks under a great light; grey-violet, so that the page can tint it."""
    H, W = 1080, 1920
    Y, X = np.mgrid[0:H, 0:W].astype(float)
    y, x = Y / H, (X - W / 2) / H
    d = np.hypot(x, (y - 0.40) * 1.05)
    sky = mix(np.zeros((H, W, 3)) + [16, 17, 34], [54, 56, 92], np.clip(y * 1.5, 0, 1))
    c = noise(H, W, 3.1, 0.45)
    c2 = noise(H, W, 2.8, 0.5)
    lit = np.clip(c - np.roll(c, (9, 0), (0, 1)), -0.05, 0.05) * 10  # clouds are lit from the middle
    glow = np.exp(-((d / 0.34) ** 2)) + 0.45 * np.exp(-d / 0.45)
    im = mix(sky, [150, 152, 205], np.clip(glow * 0.75, 0, 1))
    im = mix(im, [214, 214, 246], np.clip((c - 0.45) * 1.6, 0, 1) * np.clip(glow * 0.8 + 0.08, 0, 1))
    im = mix(im, [12, 12, 28], np.clip((c2 - 0.5) * 1.8, 0, 0.75) * np.clip(d * 1.1, 0, 1))
    im += (lit * 40 * np.clip(glow + 0.25, 0, 1))[..., None]
    stars = (R.random((H, W)) > 0.99965) * np.clip(1 - y * 1.9, 0, 1) * np.clip(d - 0.25, 0, 1)
    im += (cv2.GaussianBlur(stars, (0, 0), 1.0) * 1500)[..., None]
    rock = noise(H, W, 1.9)
    slope = np.clip((rock - np.roll(rock, (4, 6), (0, 1))) * 5, -1, 1)
    for base, tall, rough, seed, body, haze in [(0.60, 0.26, 0.5, 3, [70, 72, 116], 0.75), (0.72, 0.28, 0.52, 8, [44, 45, 80], 0.6), (0.86, 0.30, 0.5, 21, [24, 24, 48], 0.42)]:
        side = np.abs(np.arange(W) / W - 0.5) * 2
        top = base - tall * ridge(W, rough, seed) * (0.28 + 0.9 * side**1.3)
        depth = y - top[None]
        m = np.clip(depth * H / 1.5, 0, 1)
        face = np.zeros((H, W, 3)) + body
        toward = np.sign(-x)  # the faces turned to the middle catch the light
        edge = np.gradient(cv2.GaussianBlur(top[None].astype(np.float32), (0, 0), 5)[0]) * W
        shade = np.clip(edge[None] * toward * -0.10, -0.6, 0.9) * np.exp(-depth / 0.12) + slope * 0.35
        face += (shade * 26)[..., None]
        face = mix(face, [150, 152, 205], np.clip(np.exp(-np.abs(depth) / 0.006) * np.exp(-np.abs(x) / 0.7) * 0.7, 0, 1))
        fog = np.clip((y - base + 0.17) / 0.2, 0, 1) * haze * (0.6 + 0.6 * c) * np.exp(-np.abs(x) / 1.1)
        im = mix(im, face, m)
        im = mix(im, [128, 130, 184], np.clip(fog, 0, 0.85))
    im = mix(im, [9, 9, 22], np.clip((y - 0.72) / 0.26, 0, 1) ** 1.2 * 0.93)
    im = mix(im, [6, 6, 18], np.clip(np.hypot(x / 0.98, (y - 0.45) / 0.72) - 0.62, 0, 1) * 1.1 * 0.8)
    im += (R.random((H, W)) - 0.5)[..., None] * 5
    Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(OUT / "splash" / "valley.webp", quality=84, method=6)


def floor():
    """Worn flagstones, seen from above and pressed flat like the board."""
    N = 1200
    pts = R.random((620, 2)) * N
    Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
    wob = (noise(N, N, 2.2) - 0.5) * 46
    a = np.full((N, N), 1e9, np.float32)
    b = a.copy()
    who = np.zeros((N, N), int)
    for i, (px, py) in enumerate(pts):
        e = np.hypot(X + wob - px, Y + wob.T - py)
        near = e < a
        b = np.where(near, a, np.minimum(b, e))
        a = np.where(near, e, a)
        who = np.where(near, i, who)
    gap = b - a
    grain, big = noise(N, N, 0.9), noise(N, N, 2.4)
    tone = R.random(len(pts))[who]
    v = 104 + tone * 26 + (grain - 0.5) * 46 + (big - 0.5) * 36
    rim = np.clip(1 - gap / 9, 0, 1)
    g = cv2.GaussianBlur(gap, (0, 0), 1.5)
    v += np.clip((g - np.roll(g, (3, 3), (0, 1))), -4, 4) * 5 * (gap < 24)  # bevelled edges
    v = v * (1 - 0.72 * rim)
    im = np.stack([v * 0.96, v * 0.94, v * 1.06], -1)
    im = cv2.resize(np.clip(im, 0, 255).astype(np.uint8), (1200, 760), interpolation=cv2.INTER_AREA)
    Image.fromarray(im).save(OUT / "splash" / "floor.webp", quality=80, method=6)


if __name__ == "__main__":
    (OUT / "splash").mkdir(exist_ok=True)
    for f in [dragons, mages, boss, scene, floor] if len(sys.argv) < 2 else [globals()[n] for n in sys.argv[1:]]:
        f()
