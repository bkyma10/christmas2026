// src/entities/present.js
// Dropped presents fall straight down from the release point (clearance
// rules: no horizontal carry). They only integrate here; the game scene
// owns the dropZone / rooftop / ground collision tests and removals.

import { CONFIG } from '../config.js';
import * as Assets from '../assets.js';

const C = CONFIG.present;

export function Presents() {
  const list = [];
  let cooldown = 0;

  return {
    get list() { return list; },

    tryDrop(x, y) {
      if (cooldown > 0) return false;
      cooldown = C.cooldown;
      list.push({ x, y, prevY: y, vy: C.fallStart });
      return true;
    },

    removeAt(i) { list.splice(i, 1); },

    update(dt) {
      cooldown = Math.max(0, cooldown - dt);
      for (const p of list) {
        p.prevY = p.y;
        p.vy += C.fallAccel * dt;
        p.y += p.vy * dt;
      }
    },

    draw(ctx, t) {
      for (const p of list) Assets.draw(ctx, 'pickups.present', t, p.x, p.y, C.scale);
    },

    reset() { list.length = 0; cooldown = 0; },
  };
}
