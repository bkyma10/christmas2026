// src/fx/snow.js
// Screen-space snow in three depths. Far and near flakes are plain arcs; the
// sparse front layer draws one pre-rendered radial-gradient sprite scaled up,
// so no per-frame canvas filters are spent. Flakes live against the visible
// design rect and are rebuilt lazily when the window changes.

import { CONFIG } from '../config.js';

const S = CONFIG.snow;

function rand(a, b) { return a + Math.random() * (b - a); }

// One soft white dot, shared by every front flake.
let frontSprite = null;
function getFrontSprite() {
  if (frontSprite) return frontSprite;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  frontSprite = c;
  return c;
}

function makeLayer(spec, rect) {
  const flakes = [];
  for (let i = 0; i < spec.count; i++) {
    flakes.push({
      x: rand(rect.dx0, rect.dx0 + rect.dw),
      y: rand(rect.dy0, rect.dy0 + rect.dh),
      r: rand(spec.r[0], spec.r[1]),
      v: rand(spec.v[0], spec.v[1]),
      phase: rand(0, Math.PI * 2),
      drift: rand(6, 18),        // sway amplitude, px/s at full swing
      driftSpeed: rand(0.5, 1.3),
    });
  }
  return flakes;
}

export function Snow() {
  let layers = null;
  let rectKey = '';

  function ensure(rect) {
    const key = `${Math.round(rect.dx0)},${Math.round(rect.dy0)},${Math.round(rect.dw)},${Math.round(rect.dh)}`;
    if (layers && key === rectKey) return;
    rectKey = key;
    layers = { far: makeLayer(S.far, rect), near: makeLayer(S.near, rect), front: makeLayer(S.front, rect) };
  }

  function updateLayer(flakes, spec, rect, dt, scrollSpeed) {
    const vx = S.wind - scrollSpeed * spec.scrollFactor;
    const bottom = rect.dy0 + rect.dh;
    const right = rect.dx0 + rect.dw;
    for (const f of flakes) {
      f.phase += f.driftSpeed * dt;
      f.y += f.v * dt;
      f.x += (vx + Math.sin(f.phase) * f.drift) * dt;
      if (f.y - f.r > bottom) { f.y = rect.dy0 - f.r; f.x = rand(rect.dx0, right); }
      if (f.x + f.r < rect.dx0) f.x = right + f.r;
      else if (f.x - f.r > right) f.x = rect.dx0 - f.r;
    }
  }

  function drawArcLayer(ctx, flakes, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#FFFFFF';
    for (const f of flakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    update(dt, rect, scrollSpeed) {
      ensure(rect);
      updateLayer(layers.far, S.far, rect, dt, scrollSpeed);
      updateLayer(layers.near, S.near, rect, dt, scrollSpeed);
      updateLayer(layers.front, S.front, rect, dt, scrollSpeed);
    },

    drawFar(ctx) {
      if (layers) drawArcLayer(ctx, layers.far, S.far.alpha);
    },
    drawNear(ctx) {
      if (layers) drawArcLayer(ctx, layers.near, S.near.alpha);
    },
    drawFront(ctx) {
      if (!layers) return;
      const sprite = getFrontSprite();
      ctx.save();
      ctx.globalAlpha = S.front.alpha;
      for (const f of layers.front) {
        const s = f.r * 4; // sprite fades at the edges, so oversize it
        ctx.drawImage(sprite, f.x - s / 2, f.y - s / 2, s, s);
      }
      ctx.restore();
    },
  };
}
