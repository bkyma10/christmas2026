"""Build the results-card wave from ONE master frame, by bending, not cutting.

The old strip was four separate generated drawings: the bodies drifted a few
pixels and the faces changed, which is what read as glitchy. This tool keeps a
single master and moves only two things, so nothing can jump:

  * each raised arm, bent about its shoulder by a smooth displacement field
    (no cutting, no pasting, so the arm stays attached to the body)
  * the dog's mouth, drawn open and closed in the master's own palette

Run:  python tools/wave_rig.py [--test]
Out:  assets/sprites/couple_wave.png    N frames of 480x380
      assets/sprites/couple_wave.mp4    looping preview
"""

import os, sys, subprocess, shutil
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPR = os.path.join(ROOT, "assets", "sprites")
SRC = os.path.join(SPR, "couple_wave.png")
MASTER = 2
CELL = (480, 380)

FRAMES = 16
FPS = 12

DARK = (21, 31, 43)
TONGUE = (196, 92, 96)
TONGUE_LINE = (150, 62, 70)
FUR = (224, 164, 81)      # muzzle mid tone, painted under the mouth to clear the closed line

# hand, shoulder, corridor half widths (inner = full bend, outer = no bend), amp
ARMS = [
    ("woman", (90, 62),  (146, 138), 22, 36, 7.0),
    ("man_l", (197, 30), (232, 104), 20, 34, 6.5),
    ("man_r", (331, 31), (296, 104), 20, 34, 6.0),
]

# dog mouth: hinge at the top of the opening, jaw drops from there
MOUTH = dict(x=197, y=273, w=18, drop=12)


def load_master():
    im = Image.open(SRC).convert("RGBA")
    return im.crop((MASTER * CELL[0], 0, (MASTER + 1) * CELL[0], CELL[1]))


def smoothstep(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def bend(rgba, angle_deg, hand, shoulder, half_in, half_out):
    """Rotate the arm about the shoulder with a weight that falls to zero."""
    h, w = rgba.shape[:2]
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    ax, ay = float(hand[0]), float(hand[1])
    bx, by = float(shoulder[0]), float(shoulder[1])
    vx, vy = ax - bx, ay - by
    L2 = vx * vx + vy * vy
    L = float(np.sqrt(L2))

    def weight(px, py):
        t = ((px - bx) * vx + (py - by) * vy) / L2
        along = smoothstep(t)
        perp = np.abs((px - bx) * (-vy) + (py - by) * vx) / L
        across = 1.0 - smoothstep((perp - half_in) / max(1e-6, half_out - half_in))
        near = (t > -0.05) & (t < 1.15)
        return along * across * near

    th = np.radians(angle_deg)
    sx, sy = xs.copy(), ys.copy()
    for _ in range(3):
        a = th * weight(sx, sy)
        ca, sa = np.cos(a), np.sin(a)
        rx, ry = sx - bx, sy - by
        sx = bx + ca * rx + sa * ry
        sy = by - sa * rx + ca * ry

    x0 = np.floor(sx).astype(np.int32); y0 = np.floor(sy).astype(np.int32)
    fx = (sx - x0)[..., None]; fy = (sy - y0)[..., None]
    x1 = np.clip(x0 + 1, 0, w - 1); y1 = np.clip(y0 + 1, 0, h - 1)
    x0 = np.clip(x0, 0, w - 1); y0 = np.clip(y0, 0, h - 1)
    src = rgba.astype(np.float32)
    out = np.zeros_like(src)
    for yy, xx, ww in ((y0, x0, (1 - fx) * (1 - fy)), (y0, x1, fx * (1 - fy)),
                       (y1, x0, (1 - fx) * fy), (y1, x1, fx * fy)):
        out += src[yy, xx] * ww
    return out


def draw_mouth(draw, openness, mouth=MOUTH):
    if openness <= 0.03:
        return
    x, y, w, drop = mouth["x"], mouth["y"], mouth["w"], mouth["drop"]
    hh = max(1, int(round(drop * openness)))
    # cover the master's closed-mouth line first, so no dark specks survive at
    # the corners of the open shape
    draw.rounded_rectangle([x - 1, y - 1, x + w + 1, y + hh + 1],
                           radius=max(2, (hh + 2) // 2), fill=FUR)
    # flatter top, rounder bottom: a jaw opening rather than a circle
    draw.rounded_rectangle([x, y, x + w, y + hh], radius=max(1, hh // 3), fill=DARK)
    if hh >= 7:
        tw, th = int(w * 0.5), max(2, int(hh * 0.42))
        tx = x + (w - tw) // 2
        draw.rounded_rectangle([tx, y + hh - th, tx + tw, y + hh - 1],
                               radius=max(1, th // 2), fill=TONGUE)
        draw.line([tx + 1, y + hh - th + 1, tx + tw - 1, y + hh - th + 1], fill=TONGUE_LINE)
    # corners, so the opening reads as a jaw rather than a hole
    for cx in (x - 2, x + w + 1):
        draw.point((cx, y + hh - 1), fill=DARK)


def build(test=False):
    master = load_master()
    frames = []
    for i in range(FRAMES):
        t = i / FRAMES
        buf = np.array(master).astype(np.float32)
        for k, (name, hand, shoulder, hi, ho, amp) in enumerate(ARMS):
            if test:
                ang = (-amp, 0.0, amp)[i % 3]
            else:
                phase = 0.0 if k == 0 else (0.10 if k == 1 else 0.20)
                ang = amp * np.sin(2 * np.pi * (t + phase))
            buf = bend(buf, ang, hand, shoulder, hi, ho)
        img = Image.fromarray(np.clip(buf, 0, 255).astype(np.uint8))
        if test:
            openness = (0.0, 0.55, 1.0)[i % 3]
        else:
            openness = float(np.clip((0.5 - 0.5 * np.cos(2 * np.pi * 3 * t)) * 1.15, 0, 1))
        if openness > 0.03:
            layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
            draw_mouth(ImageDraw.Draw(layer), openness)
            img.alpha_composite(layer)
        frames.append(img)
    strip = Image.new("RGBA", (CELL[0] * len(frames), CELL[1]), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        strip.paste(f, (i * CELL[0], 0))
    return strip, frames


def preview(frames, path):
    tmp = os.path.join(ROOT, "cache_wave")
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp, exist_ok=True)
    for i, f in enumerate(frames):
        f.save(os.path.join(tmp, f"w{i:03d}.png"))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS),
                    "-i", os.path.join(tmp, "w%03d.png"), "-vf", "scale=720:-1",
                    "-pix_fmt", "yuv420p", "-loop", "0", path], check=True)
    print("preview:", path)


if __name__ == "__main__":
    test = "--test" in sys.argv
    strip, frames = build(test=test)
    if test:
        strip.save("/tmp/wave_test.png")
        for i, f in enumerate(frames[:3]):
            f.save(f"/tmp/wave_test_f{i}.png")
        print("test: /tmp/wave_test.png", strip.size)
    else:
        strip.save(SRC)
        print("sheet:", SRC, strip.size)
        preview(frames, os.path.join(SPR, "couple_wave.mp4"))
