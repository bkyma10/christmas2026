// src/ui/icons.js
// Avery's UI icons (assets/icons/svg, registered in manifest.json ui.icons).
// The glyphs are transparent SVGs whose fills are currentColor; a canvas
// cannot tint an SVG image with CSS, so each glyph is fetched once and
// rebuilt per colour as a blob image with currentColor replaced. No icon is
// redrawn in code.

import { CONFIG } from '../config.js';

let defs = {};                 // manifest ui.icons
const images = new Map();      // "name\0color" -> Image (loaded)
const pending = new Map();     // "name\0color" -> Promise (in flight)

function file(name) {
  const d = defs[name];
  return 'assets/' + (d && d.file ? d.file : `icons/svg/${name}.svg`);
}

function build(name, color) {
  const key = name + '\0' + color;
  if (images.has(key)) return Promise.resolve();
  if (pending.has(key)) return pending.get(key);
  const p = (async () => {
    try {
      const res = await fetch(file(name));
      if (!res.ok) throw new Error('http ' + res.status);
      const text = await res.text();
      const img = new Image();
      img.src = URL.createObjectURL(new Blob([text.split('currentColor').join(color)], { type: 'image/svg+xml' }));
      await img.decode();
      images.set(key, img);
    } catch (err) {
      console.warn('icon failed:', name, err);
    } finally {
      pending.delete(key);
    }
  })();
  pending.set(key, p);
  return p;
}

// Boot: read the manifest registry and prewarm every glyph in ink.
export async function load() {
  try {
    const res = await fetch('assets/manifest.json');
    const m = await res.json();
    defs = (m.ui && m.ui.icons) || {};
  } catch { defs = {}; }
  await Promise.all(Object.keys(defs).map((name) => build(name, CONFIG.palette.ink)));
}

// Draws the glyph centred at (cx, cy), width w px, aspect preserved.
// If the tinted image is not ready yet it is built now and this frame skips.
export function draw(ctx, name, color, cx, cy, w) {
  const key = name + '\0' + color;
  const img = images.get(key);
  if (!img) { build(name, color); return; }
  const h = w * ((img.naturalHeight / (img.naturalWidth || 1)) || 1);
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}
