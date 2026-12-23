"""Turn a green-screen clip into a transparent sprite sequence.

The results-card wave is generated as video (Seedance, image-to-video) on a flat
chroma background, then cut out here. Keying a graded cream background was tried
first and left a halo, so the clip is generated on green instead: the matte is
then a plain distance-to-colour test with a one pixel choke and a green despill.

Frames are cropped to ONE fixed box (the median of the per-frame boxes) so the
characters cannot shift or breathe between frames.

Run:  python tools/cutout_video.py input.mp4 outdir [--fps 24]
Out:  <outdir>/frames/f0001.png ...   transparent PNG sequence
      <outdir>/atlas.png + atlas.json  one sheet, 8 columns
      <outdir>/preview_cream.mp4       how it looks on the card colour
"""

import os, sys, json, subprocess, shutil, tempfile
import numpy as np
from PIL import Image, ImageFilter

GREEN = np.array([0, 171, 58])
LO, HI = 60, 170          # distance-to-green ramp, in summed RGB units
CHOKE = 1                 # pixels of shrink, kills the green rim
PAD = 14
COLS = 8


def key(img, lo=LO, hi=HI, choke=CHOKE):
    a = np.array(img.convert("RGB")).astype(np.float64)
    dist = np.abs(a - GREEN).sum(axis=2)
    al = np.clip((dist - lo) / (hi - lo), 0, 1)
    am = Image.fromarray((al * 255).astype(np.uint8))
    if choke:
        am = am.filter(ImageFilter.MinFilter(choke * 2 + 1))
    am = am.filter(ImageFilter.GaussianBlur(0.5))
    al = np.array(am).astype(np.float64) / 255
    rgb = a.copy()
    spill = np.clip(rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2]), 0, None)
    edge = (al > 0.02) & (al < 0.99)
    rgb[:, :, 1] = np.where(edge, rgb[:, :, 1] - spill * 0.95, rgb[:, :, 1])
    out = np.dstack([np.where(al[..., None] > 0.02, rgb, 0), al * 255])
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def main(src, outdir, fps=24):
    os.makedirs(outdir, exist_ok=True)
    tmp = tempfile.mkdtemp(dir=outdir)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src,
                    os.path.join(tmp, "f%04d.png")], check=True)
    raw = sorted(f for f in os.listdir(tmp))
    frames = [key(Image.open(os.path.join(tmp, f))) for f in raw]
    print("frames:", len(frames))

    boxes = [f.split()[3].getbbox() for f in frames]
    # crop to the WIDEST frame, not the typical one: the hands swing out on a few
    # frames, and a median box clips them at the edges of the sheet.
    xs0 = min(b[0] for b in boxes); ys0 = min(b[1] for b in boxes)
    xs1 = max(b[2] for b in boxes); ys1 = max(b[3] for b in boxes)
    x0, y0 = max(0, xs0 - PAD), max(0, ys0 - PAD)
    x1, y1 = min(frames[0].width, xs1 + PAD), min(frames[0].height, ys1 + PAD)
    if (x1 - x0) % 2: x1 += 1          # even width: yuv420p in the preview needs it
    if (y1 - y0) % 2: y1 += 1
    print("fixed crop:", (x0, y0, x1, y1), "cell", (x1 - x0, y1 - y0))

    out_frames = os.path.join(outdir, "frames")
    shutil.rmtree(out_frames, ignore_errors=True)
    os.makedirs(out_frames)
    cropped = []
    for i, f in enumerate(frames, 1):
        c = f.crop((x0, y0, x1, y1))
        c.save(os.path.join(out_frames, f"f{i:03d}.png"))
        cropped.append(c)

    cw, ch = cropped[0].size
    rows = (len(cropped) + COLS - 1) // COLS
    atlas = Image.new("RGBA", (cw * COLS, ch * rows), (0, 0, 0, 0))
    for i, c in enumerate(cropped):
        atlas.paste(c, ((i % COLS) * cw, (i // COLS) * ch))
    atlas.save(os.path.join(outdir, "atlas.png"))
    with open(os.path.join(outdir, "atlas.json"), "w") as fh:
        json.dump({"frame_w": cw, "frame_h": ch, "cols": COLS, "rows": rows,
                   "frames": len(cropped), "fps": fps,
                   "note": "fixed cell size; index = row * cols + col, left to right"}, fh, indent=1)

    # preview on the card colour, so the cutout can be judged where it will live
    prev = os.path.join(outdir, "preview_cream.mp4")
    tc = tempfile.mkdtemp(dir=outdir)
    for i, c in enumerate(cropped, 1):
        bg = Image.new("RGBA", c.size, (253, 248, 240, 255))
        bg.alpha_composite(c)
        bg.convert("RGB").save(os.path.join(tc, f"p{i:03d}.png"))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps),
                    "-i", os.path.join(tc, "p%03d.png"), "-vf", "scale=720:-2:flags=lanczos",
                    "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", prev], check=True)
    shutil.rmtree(tmp, ignore_errors=True); shutil.rmtree(tc, ignore_errors=True)
    print("atlas:", atlas.size, "preview:", prev)


if __name__ == "__main__":
    src = sys.argv[1]
    outdir = sys.argv[2]
    fps = int(sys.argv[sys.argv.index("--fps") + 1]) if "--fps" in sys.argv else 24
    main(src, outdir, fps)
