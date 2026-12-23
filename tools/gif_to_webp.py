"""GIF sprite -> animated WebP obstacle.

When the original GIF exists, use it: GIFs carry a transparency index, so the
matte is exact. Keying a video conversion of the same sprite cannot recover dark
hair on a black background, which is why the originals matter.

Run:  python tools/gif_to_webp.py <in.gif> <out_dir> <name> [fps]
Out:  <out_dir>/<name>/f001.png ... frames with alpha
      <out_dir>/<name>/<name>.webp  looping animated webp
      <out_dir>/<name>/meta.json
"""

import os, sys, json, shutil, subprocess
import numpy as np
from PIL import Image

PAD = 2
MIN_FLIP_FPS = 8     # 2-4 frame pose flips need a floor or they look frozen
FILL_HOLES = True      # a GIF's alpha can have stray transparent pixels inside the art


MAX_HOLE = 30         # only holes smaller than this many px are filled


def clean_alpha(img):
    """Fill tiny transparent holes inside the art and drop stray opaque dots.

    GIF transparency is authoritative at the edge, but these files have the odd
    transparent pixel punched inside a solid shape (an eye, a lock of hair) which
    reads as a hole on screen. Only small enclosed regions are filled, using the
    colour around them: a big enclosed gap (between an arm and a body) is real
    transparency and must stay.
    """
    a = np.array(img).astype(np.uint8)
    al = a[:, :, 3] > 16
    h, w = al.shape
    from collections import deque

    def flood(mask):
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
                    seen[ny, nx] = True; q.append((ny, nx))
        return seen

    enclosed = ~al & ~flood(~al)
    filled = 0
    if enclosed.any():
        lab = np.zeros((h, w), np.int32); regions = []
        for y in range(h):
            for x in range(w):
                if enclosed[y, x] and lab[y, x] == 0:
                    q = deque([(y, x)]); lab[y, x] = len(regions) + 1; pts = []
                    while q:
                        cy, cx = q.popleft(); pts.append((cy, cx))
                        for dy in (-1, 0, 1):
                            for dx in (-1, 0, 1):
                                ny, nx = cy + dy, cx + dx
                                if 0 <= ny < h and 0 <= nx < w and enclosed[ny, nx] and lab[ny, nx] == 0:
                                    lab[ny, nx] = lab[y, x]; q.append((ny, nx))
                    regions.append(pts)
        opaque = np.argwhere(al)
        for pts in regions:
            if len(pts) > MAX_HOLE:
                continue
            ys = [p[0] for p in pts]; xs = [p[1] for p in pts]
            cy, cx = int(np.mean(ys)), int(np.mean(xs))
            # nearest opaque pixel's colour, so the fill matches the art
            d = np.abs(opaque[:, 0] - cy) + np.abs(opaque[:, 1] - cx)
            ny, nx = opaque[int(np.argmin(d))]
            a[ys, xs] = [a[ny, nx, 0], a[ny, nx, 1], a[ny, nx, 2], 255]
            filled += len(pts)
    return Image.fromarray(a, "RGBA"), filled


def load_frames(path):
    im = Image.open(path)
    frames = []
    for i in range(getattr(im, "n_frames", 1)):
        im.seek(i)
        frames.append(im.convert("RGBA").copy())
        if im.info.get("duration"):
            frames[-1].info["duration"] = im.info["duration"]
    durs = [f.info.get("duration", 100) for f in frames]
    dur_ms = sum(durs) if durs else len(frames) * 100
    return frames, dur_ms


def main(src, out, name, fps_override=None):
    frames, dur_ms = load_frames(src)
    filled_total = 0
    if FILL_HOLES:
        cleaned = []
        for f in frames:
            c, n = clean_alpha(f); cleaned.append(c); filled_total += n
        frames = cleaned
    if fps_override:
        fps = fps_override
    elif len(frames) <= 4:
        fps = MIN_FLIP_FPS
    else:
        # keep the GIF's own timing where it is sane; do not speed the art up
        fps = max(5, min(15, round(len(frames) / (dur_ms / 1000.0))))
    boxes = [f.split()[3].getbbox() for f in frames]
    x0 = max(0, min(b[0] for b in boxes) - PAD); y0 = max(0, min(b[1] for b in boxes) - PAD)
    x1 = min(frames[0].width, max(b[2] for b in boxes) + PAD)
    y1 = min(frames[0].height, max(b[3] for b in boxes) + PAD)
    if (x1 - x0) % 2: x1 += 1
    if (y1 - y0) % 2: y1 += 1

    d = os.path.join(out, name)
    shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for i, f in enumerate(frames, 1):
        f.crop((x0, y0, x1, y1)).save(os.path.join(d, f"f{i:03d}.png"))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps),
                    "-i", os.path.join(d, "f%03d.png"), "-vf", "format=rgba",
                    "-c:v", "libwebp_anim", "-lossless", "0", "-q:v", "90", "-loop", "0",
                    "-pix_fmt", "yuva420p", os.path.join(d, f"{name}.webp")], check=True)
    cw, ch = x1 - x0, y1 - y0
    alp = np.array(Image.open(os.path.join(d, "f001.png")))[:, :, 3]
    meta = {"name": name, "frames": len(frames), "fps": fps, "fw": cw, "fh": ch,
            "loop_seconds": round(len(frames) / fps, 2), "source": os.path.basename(src),
            "source_duration": round(dur_ms / 1000.0, 2),
            "opaque_fraction_frame1": round(float((alp > 16).mean()), 3),
            "enclosed_holes_filled": filled_total}
    json.dump(meta, open(os.path.join(d, "meta.json"), "w"), indent=1)
    print(f"{name:11s} {cw}x{ch}  {len(frames):2d} frames @ {fps:2d} fps  {len(frames)/fps:.2f}s  "
          f"{(os.path.getsize(os.path.join(d, f'{name}.webp')))/1e6:.2f} MB  source {dur_ms}ms")


if __name__ == "__main__":
    src, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
    fps = int(sys.argv[4]) if len(sys.argv) > 4 else None
    main(src, out, name, fps)
