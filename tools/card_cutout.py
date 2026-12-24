"""Cut the three characters out of Brendan's 3x3D-avatar render.

The source is one JPEG: three light grey panels on a dark surround. The grey is a
soft gradient, so a flat key leaves halo; this fits a quadratic surface to the
background pixels of each panel and keys on the residual instead.

Run: python tools/card_cutout.py <in.jpg> <out_dir>
"""

import pathlib, sys
import numpy as np
from PIL import Image, ImageFilter
from collections import deque

PANELS = [(24, 487), (511, 974), (998, 1461)]
TOP, BOT = 24, 724
NAMES = ["woman", "man", "dog"]


def comps(mask, min_px):
    h, w = mask.shape
    seen = np.zeros((h, w), bool)
    out = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not seen[y, x]:
                q = deque([(y, x)]); seen[y, x] = True; pts = []
                while q:
                    cy, cx = q.popleft(); pts.append((cy, cx))
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                                seen[ny, nx] = True; q.append((ny, nx))
                if len(pts) >= min_px:
                    out.append(pts)
    return out


def flood(mask):
    h, w = mask.shape
    seen = np.zeros((h, w), bool); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if mask[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if mask[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    return seen


def feats(ys, xs, h, w):
    y = ys / float(h); x = xs / float(w)
    return np.stack([np.ones_like(y), x, y, x * x, x * y, y * y], axis=1)


def cut_panel(sub):
    h, w, _ = sub.shape
    mx = sub.max(axis=2); mn = sub.min(axis=2); sat = mx - mn; lum = sub.mean(axis=2)
    cand = (sat <= 10) & (lum > 160) & (lum < 215)
    ys, xs = np.where(cand)
    F = feats(ys.astype(float), xs.astype(float), h, w)
    yy, xx = np.mgrid[0:h, 0:w]
    Fall = feats(yy.ravel().astype(float), xx.ravel().astype(float), h, w)
    est = np.zeros_like(sub)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(F, sub[:, :, c][ys, xs], rcond=None)
        est[:, :, c] = (Fall @ coef).reshape(h, w)
    diff = np.abs(sub - est).max(axis=2)
    art = (diff > 12) | (sat > 24) | (lum < 140) | (lum > 224)
    solid = np.zeros_like(art)
    for pts in comps(art, 300):
        ys2 = [p[0] for p in pts]; xs2 = [p[1] for p in pts]
        solid[ys2, xs2] = True
    inv = ~solid
    solid = solid | (inv & ~flood(inv))
    solid = np.array(Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 127
    al = Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5))
    rgba = np.dstack([sub, np.array(al)]).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def main(src, out):
    out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
    A = np.array(Image.open(src).convert("RGB")).astype(np.float64)
    for name, (x0, x1) in zip(NAMES, PANELS):
        m = cut_panel(A[TOP:BOT, x0:x1])
        bb = m.split()[3].getbbox()
        m.crop((max(0, bb[0] - 2), max(0, bb[1] - 2), bb[2] + 2, bb[3] + 2)).save(out / f"{name}.png")
        print(name, m.crop(bb).size)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
