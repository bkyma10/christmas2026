// src/fx/effects.js
// Short-lived bursts. The chimney delivery is the brief's three layers over
// 0.55s: a cream puff growing 14 to 60px, a gold ring growing 10 to 68px
// with a stroke thinning 6 to 1px, and a "+N" pop (N is scoring.perPresent,
// one delivered present) in display face rising 44px while it fades. The
// same ring alone reskins as the star pickup (gold) and later the drone hit
// (red).

import { CONFIG } from '../config.js';

const P = CONFIG.palette;
const LIFE = 0.55;

// Shared soft gold radial sprite: immunity glow around the sled and the halo
// behind the star.
let glow = null;
export function goldGlowSprite() {
  if (glow) return glow;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(232,193,90,0.55)');
  g.addColorStop(0.45, 'rgba(232,193,90,0.22)');
  g.addColorStop(1, 'rgba(232,193,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glow = c;
  return glow;
}

export function Effects() {
  const list = [];

  return {
    delivery(x, y) { list.push({ kind: 'delivery', x, y, t: 0, color: P.gold }); },
    ring(x, y, color) { list.push({ kind: 'ring', x, y, t: 0, color }); },
    // Snow knocked loose, without the ring or pop: the tumble's landing.
    puff(x, y) { list.push({ kind: 'puff', x, y, t: 0, color: P.paper }); },

    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].t += dt;
        if (list[i].t >= LIFE) list.splice(i, 1);
      }
    },

    draw(ctx) {
      for (const e of list) {
        const k = e.t / LIFE;
        ctx.save();
        if (e.kind === 'delivery' || e.kind === 'puff') {
          ctx.globalAlpha = (170 / 255) * (1 - k);
          ctx.fillStyle = P.paper;
          ctx.beginPath();
          ctx.ellipse(e.x, e.y - 10, 14 + 46 * k, (14 + 46 * k) * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (e.kind === 'puff') { ctx.restore(); continue; }
        ctx.globalAlpha = (220 / 255) * (1 - k);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 6 - 5 * k;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 10 + 58 * k, 0, Math.PI * 2);
        ctx.stroke();
        if (e.kind === 'delivery') {
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = P.gold;
          ctx.font = `700 34px ${CONFIG.fonts.display}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${CONFIG.scoring.perPresent}`, e.x, e.y - 20 - 44 * k);
        }
        ctx.restore();
      }
    },
  };
}
