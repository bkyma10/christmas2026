// src/assets.js
// Loads manifest.json and every sprite it names. All art is reached by key,
// never by filename. Missing files never block: they are logged and drawn as
// quiet placeholders.

const sprites = new Map(); // key "group.name" -> { img, fw, fh, frames, fps, loop, pivot, dropZone? }
const known = new Set();   // every key the manifest names, loaded or not
export const missing = [];

export async function load(onProgress) {
  const res = await fetch('assets/manifest.json');
  const manifest = await res.json();

  const entries = [];
  for (const [group, items] of Object.entries(manifest)) {
    if (!items || typeof items !== 'object') continue;
    for (const [name, def] of Object.entries(items)) {
      // Only sprite sheets load here; the ui icons (SVGs handled by
      // ui/icons.js) and the audio bed are registered but skipped.
      if (!def || typeof def !== 'object' || !def.file || !def.fw || !def.fh) continue;
      known.add(`${group}.${name}`);
      entries.push([`${group}.${name}`, def]);
    }
  }

  let done = 0;
  const tick = () => { done += 1; if (onProgress) onProgress(done / entries.length); };

  await Promise.all(entries.map(([key, def]) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { sprites.set(key, { img, clip: /\.webp$/i.test(def.file), ...def }); tick(); resolve(); };
    img.onerror = () => { missing.push(key); tick(); resolve(); };
    img.src = 'assets/' + def.file;
  })));

  // Animated WebP clips: Chrome freezes an <img>'s animation when it is
  // off-DOM or hidden, and canvas drawImage then samples frame one forever.
  // Decode every frame to an ImageBitmap up front so draw() picks frames by
  // time itself. Where WebCodecs is missing (Safari, Firefox), the hidden
  // on-DOM <img> fallback below animates there instead.
  await Promise.all([...sprites.values()].filter((s) => s.clip).map(decodeClip));
  keepClipsWarm();
}

async function decodeClip(s) {
  if (typeof ImageDecoder === 'undefined') return;
  try {
    const buf = await (await fetch('assets/' + s.file)).arrayBuffer();
    const decoder = new ImageDecoder({ data: buf, type: 'image/webp' });
    await decoder.tracks.ready;
    const count = decoder.tracks.selectedTrack.frameCount;
    const bitmaps = [];
    const ends = []; // cumulative end time of each frame, ms
    let acc = 0;
    const fallback = 1000 / (s.fps || 10);
    for (let i = 0; i < count; i++) {
      const { image } = await decoder.decode({ frameIndex: i });
      acc += image.duration != null ? image.duration / 1000 : fallback; // µs → ms
      ends.push(acc);
      bitmaps.push(await createImageBitmap(image));
      image.close();
    }
    decoder.close();
    if (bitmaps.length) s.decoded = { bitmaps, ends, total: acc };
  } catch (err) {
    console.warn('clip decode failed, DOM fallback:', s.file, err);
  }
}

// Fallback for browsers without ImageDecoder: an <img> only animates while it
// is attached to the document, so keep undecoded clips in a hidden container
// (not display:none or visibility:hidden — those pause the animation too).
function keepClipsWarm() {
  const cold = [...sprites.values()].filter((s) => s.clip && !s.decoded);
  if (!cold.length) return;
  const holder = document.createElement('div');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:0.01;pointer-events:none;z-index:-1';
  for (const s of cold) holder.appendChild(s.img);
  document.body.appendChild(holder);
}

export function sprite(key) {
  return sprites.get(key) || null;
}

// True when the manifest names the key, even if the file has not landed yet.
// Layout code uses this so an icon slot keeps its size while art catches up.
export function has(key) {
  return known.has(key);
}

// Draws the frame for time t, anchored at the sprite's pivot, centred on (x, y)
// before scale. opts: { rot, scaleX, scaleY, brightness }.
export function draw(ctx, key, t, x, y, scale = 1, opts = {}) {
  const s = sprites.get(key);
  if (!s) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34,48,63,0.4)';
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(x - 40 * scale, y - 40 * scale, 80 * scale, 80 * scale);
    ctx.restore();
    return;
  }
  const frame = s.frames > 1 && !s.clip ? Math.floor(t * s.fps) % s.frames : 0;
  const w = s.fw * scale;
  const h = s.fh * scale;
  const pivot = s.pivot || [0.5, 0.5]; // clips carry no pivot: centred
  const px = pivot[0] * w;
  const py = pivot[1] * h;

  ctx.save();
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);
  if (opts.scaleX !== undefined || opts.scaleY !== undefined) {
    ctx.scale(opts.scaleX === undefined ? 1 : opts.scaleX, opts.scaleY === undefined ? 1 : opts.scaleY);
  }
  if (opts.brightness !== undefined && typeof ctx.filter === 'string') {
    ctx.filter = `brightness(${opts.brightness})`;
  }
  if (s.clip) {
    // An animated WebP: pick the decoded frame for time t (the natural pixels
    // are the clip's cell size, usually not fw×fh, so scale into fw×fh).
    // Without decoded frames the warm <img> still advances itself.
    let src = s.img;
    if (s.decoded) {
      const d = s.decoded;
      const ms = ((t * 1000) % d.total + d.total) % d.total;
      let i = 0;
      while (i < d.ends.length - 1 && d.ends[i] <= ms) i++;
      src = d.bitmaps[i];
    }
    ctx.drawImage(src, -px, -py, w, h);
  } else {
    ctx.drawImage(s.img, frame * s.fw, 0, s.fw, s.fh, -px, -py, w, h);
  }
  ctx.restore();
}
