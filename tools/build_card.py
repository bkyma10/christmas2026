"""Build the Christmas greeting card: the three characters, snow, type, loop.

Source art: /opt/data/cache/scratch/card/{woman,man,dog}.png (cut out by
tools/card_cutout.py from Brendan's 3D avatar render).

Run: python tools/build_card.py [--size 900] [--seconds 3] [--fps 12]
Out: build/card/*.png frames, greeting.gif (palettised, small), greeting.mp4

Everything is drawn at SS times the output size and downsampled, so type and the
cut-out edges stay crisp. Every motion is periodic over the run length, so the
loop is seamless.
"""

import argparse, math, pathlib, subprocess, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = pathlib.Path(__file__).resolve().parent.parent
CARD = HERE / "assets" / "fonts"
SPRITES = pathlib.Path("/opt/data/cache/scratch/card2")

CREAM = (253, 248, 240)
SAND = (237, 228, 211)
SAGE = (201, 214, 228)
SLATE = (143, 163, 184)
INK = (58, 74, 92)
TERRA = (179, 58, 58)
GOLD = (164, 128, 70)
GREEN = (47, 107, 82)

SS = 2.0


def vgrad(size, top, bottom, power=1.0):
    w, h = size
    t = (np.linspace(0, 1, h) ** power)[:, None]
    arr = np.zeros((h, w, 3), np.float32)
    for c in range(3):
        arr[:, :, c] = top[c] + (bottom[c] - top[c]) * t
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255))).convert("RGBA")


def glow(size, colour, radius, strength=1.0, centre=(0.5, 0.52)):
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt((xx - w * centre[0]) ** 2 + (yy - h * centre[1]) ** 2) / radius
    a = np.clip(1 - d, 0, 1) ** 2 * strength
    img = Image.new("RGBA", size, colour + (255,))
    img.putalpha(Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255), "L"))
    return img


def sticker(fig, pad, outline=(255, 253, 249), grow=5, blur=0.35):
    """Thin near-white rim behind a cut-out: hides the matte fringe at card size."""
    w, h = fig.size
    canvas = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    canvas.paste(fig, (pad, pad), fig)
    rim = Image.new("RGBA", canvas.size, outline + (255,))
    rim.putalpha(canvas.split()[3].filter(ImageFilter.MaxFilter(grow)))
    if blur:
        rim = rim.filter(ImageFilter.GaussianBlur(blur))
    out = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    out.alpha_composite(rim)
    out.alpha_composite(canvas)
    return out


def soft_ellipse(size, colour, alpha=55, power=1.35):
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = ((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2
    img = Image.new("RGBA", size, colour + (0,))
    img.putalpha(Image.fromarray(np.uint8(np.clip(1 - d, 0, 1) ** power * alpha), "L"))
    return img


def flakes(n, size, seed=7, rmin=1.8, rmax=5.0):
    rng = np.random.default_rng(seed)
    w, h = size
    return [dict(x=float(rng.uniform(-40, w + 40)), y=float(rng.uniform(0, h)),
                 r=float(rng.uniform(rmin, rmax)) * SS, spd=float(rng.uniform(0.30, 0.85)),
                 amp=float(rng.uniform(6, 24)) * SS, ph=float(rng.uniform(0, 6.28)),
                 a=int(rng.uniform(80, 200)))
            for _ in range(n)]


def draw_flakes(target, fl, t, H, fade=1.0):
    d = ImageDraw.Draw(target)
    for f in fl:
        y = (f["y"] + f["spd"] * t * H * 1.7) % (H + 60) - 30
        x = f["x"] + f["amp"] * math.sin(2 * math.pi * t + f["ph"])
        r = f["r"]
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, int(f["a"] * fade)))


def build(args):
    out = HERE / "build" / "card"
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True, exist_ok=True)
    W = H = int(args.size * SS)
    n = int(args.seconds * args.fps)

    # ---------- static background ----------
    sky = vgrad((W, H), CREAM, SAND, power=1.15)
    sky.alpha_composite(glow((W, H), (253, 244, 222), W * 0.58, 0.9, (0.5, 0.50)))

    hills = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(hills)
    d.ellipse([-W * 0.40, H * 0.760, W * 0.70, H * 1.30], fill=SAGE + (85,))
    d.ellipse([W * 0.44, H * 0.795, W * 1.40, H * 1.32], fill=SLATE + (55,))
    sky.alpha_composite(hills.filter(ImageFilter.GaussianBlur(W * 0.006)))

    # a few small firs at the horizon, to close the empty band under the type
    firs = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(firs)
    for cx, hh, op in ((0.055, 0.100, 150), (0.115, 0.066, 115),
                       (0.940, 0.108, 150), (0.882, 0.064, 112)):
        base = H * 0.878
        top = base - H * hh
        wd = H * hh * 0.38
        fd.polygon([(W * cx, top), (W * cx - wd, base), (W * cx + wd, base)], fill=GREEN + (op,))
        fd.polygon([(W * cx, top + H * 0.008), (W * cx - wd * 0.5, top + H * hh * 0.34),
                    (W * cx + wd * 0.5, top + H * hh * 0.34)], fill=(255, 255, 255, 80))
    sky.alpha_composite(firs.filter(ImageFilter.GaussianBlur(W * 0.0010)))

    ground_y = int(H * 0.850)
    ground = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(ground)
    gd.ellipse([-W * 0.30, ground_y - H * 0.048, W * 0.74, H * 1.10], fill=(255, 255, 255, 255))
    gd.ellipse([W * 0.34, ground_y - H * 0.038, W * 1.32, H * 1.10], fill=(255, 255, 255, 255))
    gd.rectangle([0, ground_y + H * 0.032, W, H], fill=(255, 255, 255, 255))
    sky.alpha_composite(ground.filter(ImageFilter.GaussianBlur(W * 0.0014)))

    # ---------- figures ----------
    figs = {}
    for name, th in (("woman", 0.487), ("man", 0.491), ("dog", 0.246)):
        im = Image.open(SPRITES / f"{name}.png").convert("RGBA")
        hh = int(H * th)
        im = im.resize((max(1, round(im.width * hh / im.height)), hh), Image.LANCZOS)
        figs[name] = sticker(im, pad=max(4, int(W * 0.004)), grow=3, blur=0.3)

    baseline = ground_y + H * 0.052          # feet sit inside the snow
    cx = {"woman": 0.278, "man": 0.505, "dog": 0.712}
    ph0 = {"woman": 0.0, "man": 1.9, "dog": 3.6}
    bob = {"woman": H * 0.0060, "man": H * 0.0060, "dog": H * 0.0090}

    # ---------- type ----------
    script = ImageFont.truetype(str(CARD / "GreatVibes-Regular.ttf"), int(H * 0.122))
    small = ImageFont.truetype(str(CARD / "CormorantGaramond-Regular.ttf"), int(H * 0.030))
    text = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    td = ImageDraw.Draw(text)
    title = "Merry Christmas"
    bb = td.textbbox((0, 0), title, font=script)
    td.text(((W - (bb[2] - bb[0])) / 2 - bb[0], H * 0.072 - bb[1]), title, font=script, fill=TERRA + (255,))
    ry = H * 0.222
    rw = W * 0.085
    td.line([(W / 2 - rw / 2, ry), (W / 2 + rw / 2, ry)], fill=GOLD + (255,),
            width=max(2, int(H * 0.0020)))
    sub = "f r o m   t h e   t h r e e   o f   u s"
    bb2 = td.textbbox((0, 0), sub, font=small)
    td.text(((W - (bb2[2] - bb2[0])) / 2 - bb2[0], ry + H * 0.019), sub, font=small,
            fill=INK + (235,))

    # ---------- fairy lights across the empty band between the words and the trio ----------
    garl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd2 = ImageDraw.Draw(garl)
    x0, x1 = W * 0.045, W * 0.955
    y_top, sag = H * 0.300, H * 0.062
    pts = []
    for i in range(81):
        u = i / 80
        x = x0 + (x1 - x0) * u
        y = y_top + sag * math.sin(math.pi * u)
        pts.append((x, y))
    gd2.line(pts, fill=(150, 132, 96, 150), width=max(1, int(H * 0.0016)), joint="curve")
    for i in range(13):
        u = (i + 0.5) / 13
        x = x0 + (x1 - x0) * u
        y = y_top + sag * math.sin(math.pi * u)
        r = H * 0.0075
        for k, a in ((3.4, 22), (2.4, 34), (1.7, 58)):
            gd2.ellipse([x - r * k, y + r * 0.35 - r * k, x + r * k, y + r * 0.35 + r * k], fill=(252, 226, 168, a))
        gd2.ellipse([x - r, y, x + r, y + 2 * r], fill=(255, 236, 186, 245))
        gd2.ellipse([x - r * 0.45, y + r * 0.35, x + r * 0.45, y + r * 1.15], fill=(255, 250, 226, 255))
    sky.alpha_composite(garl)

    # ---------- per frame ----------
    fl_back = flakes(62, (W, H), seed=7)
    fl_front = []
    for f in flakes(14, (W, H), seed=21, rmin=1.3, rmax=2.0):
        f = dict(f)
        f["y"] = H * 0.70 + (f["y"] % (H * 0.30))
        f["r"] *= 2.2
        fl_front.append(f)

    frames = []
    for i in range(n):
        t = i / n
        frame = sky.copy()
        draw_flakes(frame, fl_back, t, H)

        for name in ("woman", "man", "dog"):
            fig = figs[name]
            x = cx[name] * W
            ph = 2 * math.pi * t + ph0[name]
            dy = -bob[name] * (0.5 + 0.5 * math.sin(ph))
            ang = 1.1 * math.sin(ph) if name == "dog" else 0.0
            img = fig.rotate(ang, resample=Image.BICUBIC, expand=True) if ang else fig
            sw = int(img.width * 0.70)
            sh = soft_ellipse((sw, max(8, int(sw * 0.10))), (86, 104, 126), alpha=44)
            frame.alpha_composite(sh, (int(x - sw / 2 + W * 0.010), int(baseline - sh.size[1] * 0.45)))
            cw = int(img.width * 0.34)
            occl = soft_ellipse((cw, max(6, int(cw * 0.16))), (66, 84, 108), alpha=92, power=1.9)
            frame.alpha_composite(occl, (int(x - cw / 2 + W * 0.004), int(baseline - occl.size[1] * 0.52)))
            frame.alpha_composite(img, (int(x - img.width / 2), int(baseline - img.height + dy)))

        # a low snow bank drawn over their feet, so they read as standing in the drift
        bank = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        bd = ImageDraw.Draw(bank)
        bd.ellipse([-W * 0.40, baseline - H * 0.026, W * 1.40, baseline + H * 0.24], fill=(255, 255, 255, 255))
        frame.alpha_composite(bank.filter(ImageFilter.GaussianBlur(W * 0.0034)))

        draw_flakes(frame, fl_front, t, H, fade=0.75)
        frame.alpha_composite(text)

        rgb = frame.convert("RGB").resize((args.size, args.size), Image.LANCZOS)
        rgb.save(out / f"f{i:03d}.png")
        frames.append(rgb)

    # ---------- exports ----------
    step = max(1, args.fps // args.gif_fps)
    gif_frames = [f.resize((args.gif_size, args.gif_size), Image.LANCZOS)
                  .quantize(colors=args.gif_colors, method=Image.MEDIANCUT, dither=Image.NONE)
                  for f in frames[::step]]
    gif = out / "greeting.gif"
    gif_frames[0].save(gif, save_all=True, append_images=gif_frames[1:],
                       duration=int(1000 / args.gif_fps), loop=0, optimize=True, disposal=2)

    mp4 = out / "greeting.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(args.fps),
                    "-i", str(out / "f%03d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p",
                    "-crf", "18", "-movflags", "+faststart", str(mp4)], check=True)
    frames[int(n * 0.5)].save(out / "card_still.png")
    print(f"frames {n} @ {args.fps}fps  out {args.size}px  |  gif {gif.stat().st_size/1e6:.2f} MB "
          f"({len(gif_frames)}f {args.gif_size}px {args.gif_colors}c)  |  mp4 {mp4.stat().st_size/1e6:.2f} MB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--size", type=int, default=900)
    ap.add_argument("--seconds", type=float, default=3.0)
    ap.add_argument("--fps", type=int, default=12)
    ap.add_argument("--gif-size", type=int, default=760)
    ap.add_argument("--gif-fps", type=int, default=12)
    ap.add_argument("--gif-colors", type=int, default=128)
    build(ap.parse_args())


if __name__ == "__main__":
    main()
