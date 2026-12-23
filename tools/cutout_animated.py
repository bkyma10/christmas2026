"""Cut animated obstacles out of their source clips.

The obstacle clips arrive as small animations on a pure black background (they
were GIFs once). Black is the easy case, but the characters contain black too:
eyes, outlines, the catbus windows. So the background is found by flooding in
from the border through near-black pixels only, which keeps every interior black
intact. Edge pixels are half character over black, so alpha is estimated from
brightness and the colour is un-premultiplied, otherwise the cutout keeps a dark
rim.

Run:  python tools/cutout_animated.py <getframes_dir> <out_dir> [name=file.mp4 ...]
Out:  <out_dir>/<name>/f001.png ...  frames with alpha
      <out_dir>/<name>/<name>.webp   animated webp, looping
      <out_dir>/<name>/meta.json     frames, fps, size, loop length
"""

import os, sys, json, shutil, subprocess, tempfile
import numpy as np
from PIL import Image, ImageFilter
from collections import deque

SURE = 50            # brightness that is definitely character
GROW = 4             # dilate the sure pixels this far, to swallow black outlines
ERODE = 2            # trim back, removing the dark blend ring the source left
PAD = 4
MIN_BLOB = 12        # drop specks: a stray pixel off the art reads as dirt on the card


def _flood(mask):
    """Pixels of mask reachable from the border, 4-connected."""
    h, w = mask.shape
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if mask[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if mask[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    return seen


def _drop_specks(mask, min_px=MIN_BLOB):
    """Keep only blobs of at least min_px pixels; stray dots read as dirt."""
    h, w = mask.shape
    seen = np.zeros((h, w), bool)
    out = np.zeros((h, w), bool)
    for y0 in range(h):
        for x0 in range(w):
            if mask[y0, x0] and not seen[y0, x0]:
                q = deque([(y0, x0)]); seen[y0, x0] = True; pts = []
                while q:
                    y, x = q.popleft(); pts.append((y, x))
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = y + dy, x + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True; q.append((ny, nx))
                if len(pts) >= min_px:
                    for y, x in pts: out[y, x] = True
    return out


def key_frame(img):
    """Character out of a black background, for art drawn with black outlines.

    Flooding the black background does not work here: the outlines are black
    too, so the background is connected to every dark interior (the catbus
    windows, Nemo's stripes, Jasmine's hair) and they get punched out.

    Instead: take the bright pixels as certainly-character, grow them far enough
    to swallow the outlines, fill everything enclosed, then trim back. Enclosed
    dark areas come back as solid because they are holes in the grown mask, and
    thin bright features survive the trim.
    """
    a = np.array(img.convert("RGB")).astype(np.float64)
    bright = a.max(axis=2)
    sure = bright > SURE
    grown = np.array(Image.fromarray((sure * 255).astype(np.uint8))
                     .filter(ImageFilter.MaxFilter(GROW * 2 + 1))) > 127
    holes = ~grown & ~_flood(~grown)
    solid = grown | holes
    solid = _drop_specks(solid)
    masked = Image.fromarray((solid * 255).astype(np.uint8))
    if ERODE:
        masked = masked.filter(ImageFilter.MinFilter(ERODE * 2 + 1))
    alpha = np.array(masked).astype(np.float64) / 255
    alpha = np.clip((alpha - 0.2) / 0.6, 0, 1)
    am = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5))
    alpha = np.array(am).astype(np.float64) / 255
    al = alpha[..., None]
    rgb = np.clip(a / np.maximum(al, 0.08), 0, 255)
    out = np.dstack([np.where(al > 0.02, rgb, 0), alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def main(src_dir, out_dir, items):
    src_dir = os.path.abspath(src_dir)
    for name, fname in items:
        path = os.path.join(src_dir, fname)
        if not os.path.exists(path):
            print("MISSING", path); continue
        tmp = tempfile.mkdtemp()
        # -fps_mode passthrough: one PNG per real source frame. Without it ffmpeg
        # duplicates frames up to the container's nominal rate (EVE came out as 217
        # frames instead of 24).
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path,
                        "-fps_mode", "passthrough", os.path.join(tmp, "s%04d.png")], check=True)
        raw = sorted(os.listdir(tmp))
        frames = [key_frame(Image.open(os.path.join(tmp, f))) for f in raw]
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                    "-of", "csv=p=0", path], capture_output=True, text=True).stdout or 0)
        # keep the clip's own timing where it is sane, so the art does not speed up
        # 2-4 frame loops are pose flips: at their native 4-5 fps they look frozen
        if len(frames) <= 4:
            fps = 8
        else:
            fps = max(5, min(15, round(len(frames) / dur))) if dur else 12

        boxes = [f.split()[3].getbbox() for f in frames]
        x0 = max(0, min(b[0] for b in boxes) - PAD); y0 = max(0, min(b[1] for b in boxes) - PAD)
        x1 = min(frames[0].width, max(b[2] for b in boxes) + PAD)
        y1 = min(frames[0].height, max(b[3] for b in boxes) + PAD)
        if (x1 - x0) % 2: x1 += 1
        if (y1 - y0) % 2: y1 += 1

        d = os.path.join(out_dir, name)
        shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
        cropped = []
        for i, f in enumerate(frames, 1):
            c = f.crop((x0, y0, x1, y1))
            c.save(os.path.join(d, f"f{i:03d}.png"))
            cropped.append(c)
        cw, ch = cropped[0].size
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps),
                        "-i", os.path.join(d, "f%03d.png"), "-c:v", "libwebp_anim",
                        "-lossless", "0", "-q:v", "80", "-loop", "0", "-pix_fmt", "yuva420p",
                        os.path.join(d, f"{name}.webp")], check=True)
        meta = {"name": name, "frames": len(cropped), "fps": fps, "fw": cw, "fh": ch,
                "loop_seconds": round(len(cropped) / fps, 2), "source": fname,
                "source_duration": round(dur, 2)}
        with open(os.path.join(d, "meta.json"), "w") as fh:
            json.dump(meta, fh, indent=1)
        size = os.path.getsize(os.path.join(d, f"{name}.webp")) / 1e6
        print(f"{name:8s} {cw}x{ch}  {len(cropped):3d} frames @ {fps:2d} fps  "
              f"{len(cropped)/fps:.2f}s  {size:.2f} MB  crop={(x0,y0,x1,y1)}")
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    src = sys.argv[1]; out = sys.argv[2]
    items = [tuple(a.split("=", 1)) for a in sys.argv[3:]]
    main(src, out, items)
